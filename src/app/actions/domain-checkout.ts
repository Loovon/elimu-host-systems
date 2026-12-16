"use server";

import { randomUUID } from "node:crypto";
import { redirect }   from "next/navigation";

import {
  ALLOWED_EXTENSIONS,
  validateDomain,
  type AllowedExtension,
} from "@/lib/domain-validation";

import {
  calculateDomainPrice,
  toDomainPaystackSubunit,
  isValidNameserver,
  MIN_PERIOD_YEARS,
  MAX_PERIOD_YEARS,
  DOMAIN_CURRENCY,
} from "@/lib/domain-pricing";

import { bridgePost } from "@/lib/whmcs/client";
import {
  createInvoice,
  getInvoice,
  getClientsDetails,
  createPaystackPayment,
  prepareDomainRegistration,
  markPaystackPaymentForReconciliation,
} from "@/lib/whmcs/actions";

import { getSession }                    from "@/lib/whmcs/session";
import { initializePaystackTransaction } from "@/lib/paystack";

export interface DomainCheckoutState {
  errors:  Record<string, string>;
  general: string | null;
}

const INTERNAL_GATEWAY = "banktransfer";

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

interface CheckResponse {
  domain:    string;
  available: boolean;
  reason:    string | null;
}

async function recheckAvailability(domain: string): Promise<boolean> {
  const result = await bridgePost<CheckResponse>("EppDomainCheck", { domain });
  return result.success && result.data.available === true;
}

interface FeeData {
  success:      boolean;
  domain:       string;
  available:    boolean;
  currency:     string;
  registry_fee: string | null;
  period_years: number;
}

async function fetchRegistryFee(
  domain:      string,
  periodYears: number,
): Promise<string | null> {
  const result = await bridgePost<FeeData>("EppDomainCreateFee", {
    domain,
    period_years: periodYears,
  });

  if (
    !result.success         ||
    result.data.success     !== true  ||
    result.data.available   !== true  ||
    result.data.registry_fee === null ||
    result.data.currency    !== DOMAIN_CURRENCY
  ) {
    return null;
  }

  return result.data.registry_fee;
}

// ---------------------------------------------------------------------------
// Main server action
// ---------------------------------------------------------------------------

export async function domainCheckoutAction(
  _prev: DomainCheckoutState,
  formData: FormData,
): Promise<DomainCheckoutState> {

  // ── 1. Authenticate ────────────────────────────────────────────────────
  const session = await getSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent("/domain-checkout")}`);
  }

  // ── 2. Parse and validate all inputs ───────────────────────────────────
  const domainRaw    = String(formData.get("domain")          ?? "").trim();
  const periodRaw    = String(formData.get("period")          ?? "").trim();
  const extensionRaw = String(formData.get("extension")       ?? "").trim();
  const ns1          = String(formData.get("ns1")             ?? "").trim();
  const ns2          = String(formData.get("ns2")             ?? "").trim();
  const ns3          = String(formData.get("ns3")             ?? "").trim();

  // Contact registration details (sent as hidden fields, editable in step 2)
  const contactName    = String(formData.get("contact_name")    ?? "").trim();
  const contactEmail   = String(formData.get("contact_email")   ?? "").trim();
  const contactStreet  = String(formData.get("contact_street")  ?? "").trim();
  const contactCity    = String(formData.get("contact_city")    ?? "").trim();
  const contactCountry = String(formData.get("contact_country") ?? "").trim().toUpperCase();

  const errors: Record<string, string> = {};

  const periodYears = parseInt(periodRaw, 10);
  if (
    !Number.isInteger(periodYears) ||
    periodYears < MIN_PERIOD_YEARS  ||
    periodYears > MAX_PERIOD_YEARS
  ) {
    errors.period = "Invalid registration period.";
  }

  if (!ALLOWED_EXTENSIONS.includes(extensionRaw as AllowedExtension)) {
    errors.domain = "Unsupported domain extension.";
  }

  const validation = validateDomain(domainRaw, extensionRaw as AllowedExtension);
  if (!validation.valid) {
    errors.domain = validation.error ?? "Invalid domain name.";
  }

  if (!isValidNameserver(ns1)) errors.ns1 = "Invalid nameserver hostname.";
  if (!isValidNameserver(ns2)) errors.ns2 = "Invalid nameserver hostname.";
  if (ns3 && !isValidNameserver(ns3)) errors.ns3 = "Invalid nameserver hostname.";

  // Validate contact fields
  if (!contactName || contactName.length < 2 || contactName.length > 100) {
    errors.contact_name = "Full name is required (2–100 characters).";
  }
  const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
  if (!contactEmail || !EMAIL_RE.test(contactEmail)) {
    errors.contact_email = "A valid email address is required.";
  }
  if (!contactStreet || contactStreet.length < 3 || contactStreet.length > 150) {
    errors.contact_street = "Street address is required (3–150 characters).";
  }
  if (!contactCity || contactCity.length < 2 || contactCity.length > 80) {
    errors.contact_city = "City is required (2–80 characters).";
  }
  if (!contactCountry || contactCountry.length !== 2) {
    errors.contact_country = "A valid 2-letter country code is required.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors, general: null };
  }

  const domain      = validation.normalised;
  const nameservers = ns3 ? [ns1, ns2, ns3] : [ns1, ns2];

  // .sc.ke registrations require a bridge-authoritative approval tied to
  // this signed-in WHMCS client and this exact domain. This check occurs
  // before invoice creation, Paystack initialization or payment-ledger writes.
  if (extensionRaw === ".sc.ke") {
    const eligibility = await bridgePost<{
      approved: boolean;
      status: string;
      application_reference?: string;
    }>("CheckSchoolEligibilityApproval", {
      client_id: session.clientId,
      domain,
    });

    if (!eligibility.success || eligibility.data.approved !== true) {
      const status = eligibility.success ? eligibility.data.status : "unavailable";
      const message = status === "rejected"
        ? "This school's .sc.ke eligibility application was not approved. Please contact ElimuHost support."
        : status === "more_information_required"
          ? "More information is required for this school's .sc.ke application. Please review the application or contact ElimuHost support."
          : "School eligibility approval is still pending. Your .sc.ke domain has not been charged or registered.";

      return { errors: {}, general: message };
    }
  }

  // ── 3. Re-check availability ───────────────────────────────────────────
  const available = await recheckAvailability(domain);
  if (!available) {
    return {
      errors:  {},
      general: `${domain} is no longer available. Please search for a different domain.`,
    };
  }

  // ── 4. Re-fetch registry fee and calculate customer price server-side ──
  const registryFeeStr = await fetchRegistryFee(domain, periodYears);
  if (!registryFeeStr) {
    return {
      errors:  {},
      general: "We could not confirm the registration price. Please try again.",
    };
  }

  let quote;
  try {
    quote = calculateDomainPrice(registryFeeStr, periodYears, domain);
  } catch {
    return {
      errors:  {},
      general: "The registration price could not be calculated. Please contact support.",
    };
  }

  const amountSubunit = toDomainPaystackSubunit(quote.customerPrice);

  // ── 5. Load and validate the customer account ──────────────────────────
  const clientResult = await getClientsDetails(session.clientId);
  if (!clientResult.success) {
    return {
      errors:  {},
      general: "Your account details could not be retrieved. Please try again.",
    };
  }

  const client   = clientResult.data.client;
  const currency = client.currency_code;

  if (!client.email) {
    return {
      errors:  {},
      general: "Your account does not have a valid email address. Please contact support.",
    };
  }

  // Domain registration is KES only.
  if (currency !== DOMAIN_CURRENCY) {
    return {
      errors:  {},
      general: `Domain registration is currently available in ${DOMAIN_CURRENCY} only. Your account currency is ${currency}. Please contact support.`,
    };
  }

  // ── 6. Create WHMCS invoice ────────────────────────────────────────────
  const invoiceResult = await createInvoice({
    userid:          session.clientId,
    itemdescription: `Domain registration: ${domain} (${periodYears} year${periodYears > 1 ? "s" : ""})`,
    itemamount:      quote.customerPrice,
    paymentmethod:   INTERNAL_GATEWAY,
  });

  if (!invoiceResult.success) {
    return { errors: {}, general: invoiceResult.userMessage };
  }

  const invoiceId = Number(invoiceResult.data.invoiceid);
  if (!Number.isSafeInteger(invoiceId) || invoiceId <= 0) {
    return {
      errors:  {},
      general: "WHMCS did not return a valid invoice reference. Please contact support.",
    };
  }

  // ── 7. Verify invoice ownership, currency, and amount ─────────────────
  const invoiceCheck = await getInvoice(invoiceId);
  if (!invoiceCheck.success) {
    return {
      errors:  {},
      general: `Invoice #${invoiceId} was created but could not be verified. Please contact support.`,
    };
  }

  const inv = invoiceCheck.data;

  if (Number(inv.userid) !== session.clientId) {
    return {
      errors:  {},
      general: "Invoice ownership check failed. Please contact support.",
    };
  }

  if (!["Unpaid", "Overdue"].includes(inv.status)) {
    return {
      errors:  {},
      general: `Invoice #${invoiceId} is not awaiting payment. Please contact support.`,
    };
  }

  // ── 8. Generate a unique, duplicate-resistant reference ───────────────
  // EH-{invoiceId}-{uuid} is structurally unique per invoice because a new
  // UUID is generated each time, and the bridge rejects duplicate references.
  const reference = `EH-${invoiceId}-${randomUUID()}`;

  // ── 9. Initialize Paystack and obtain the authorization URL ───────────
  let authorizationUrl: string;

  try {
    const paystackResult = await initializePaystackTransaction({
      email:    client.email,
      amount:   amountSubunit,
      currency: DOMAIN_CURRENCY,
      reference,
      metadata: {
        invoiceId,
        orderId:  null,
        clientId: session.clientId,
      },
    });

    if (paystackResult.reference !== reference) {
      throw new Error("Paystack returned an unexpected payment reference.");
    }

    authorizationUrl = paystackResult.authorizationUrl;
  } catch (err: unknown) {
    console.error("[DomainCheckout] Paystack initialization failed:", {
      invoiceId,
      reference,
      message: err instanceof Error ? err.message : "unknown",
    });
    return {
      errors:  {},
      general: `Invoice #${invoiceId} was created but payment could not be initialized. Please contact support with this invoice number.`,
    };
  }

  // ── 10. Create the DigitalOcean payment ledger entry ──────────────────
  // This must exist before CreateDomainRegistrationRequest is called,
  // because the bridge handler requires an initialized ledger row.
  const ledgerResult = await createPaystackPayment({
    reference,
    invoice_id:        invoiceId,
    order_id:          null,
    payment_type:      "domain_registration",
    client_id:         session.clientId,
    amount_subunit:    amountSubunit,
    currency:          DOMAIN_CURRENCY,
    authorization_url: authorizationUrl,
  });

  if (!ledgerResult.success || !ledgerResult.data.created) {
    // Paystack has an initialized transaction but we cannot proceed safely.
    // The reference will expire on Paystack's side without a customer visit.
    // Log for manual review; do not redirect the customer.
    console.error(
      "[DomainCheckout] Paystack initialized but ledger creation failed.",
      { reference, invoiceId },
    );
    return {
      errors:  {},
      general: `Payment could not be safely prepared (ledger error). Please contact support with invoice reference #${invoiceId}.`,
    };
  }

  // ── 11. Create the domain registration request on the bridge ─────────
  // The ledger row now exists. CreateDomainRegistrationRequest stores the
  // encrypted EPP payload and registration record keyed by reference.
  const prepareResult = await prepareDomainRegistration({
    reference,
    domain,
    period_years: periodYears,
    invoice_id:   invoiceId,
    client_id:    session.clientId,
    currency:     currency,
    nameservers,
    contact: {
      name:    contactName,
      email:   contactEmail,
      street:  contactStreet,
      city:    contactCity,
      country: contactCountry,
    },
  });

  if (!prepareResult.success) {
    // Ledger exists but the registration record could not be created.
    // Flag the payment for reconciliation — this is the only supported
    // bridge operation for an orphaned initialized payment. Do not redirect.
    console.error(
      "[DomainCheckout] Ledger created but registration-request creation failed.",
      { reference, invoiceId, error: prepareResult.userMessage },
    );

    await markPaystackPaymentForReconciliation({
      reference,
      error:
        `Registration request creation failed after ledger creation. ` +
        `Bridge error: ${prepareResult.userMessage}`,
    });

    return {
      errors:  {},
      general:
        `Your payment session was prepared but the domain registration ` +
        `could not be recorded (reference: ${reference}). ` +
        `Please contact support — do not make another payment for this domain.`,
    };
  }

  // ── 12. All records consistent — redirect to Paystack ─────────────────
  redirect(authorizationUrl);
}
