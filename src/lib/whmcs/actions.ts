import "server-only";
/**
 * Typed WHMCS action wrappers.
 * Each function calls whmcsPost with the correct params and returns a
 * narrowly-typed WhmcsResult. No business logic here — just API shape.
 */

import { bridgePost, whmcsPost, type WhmcsResult } from "./client";
import { cacheLife, cacheTag } from "next/cache";

// --------------------------------------------------------------------------
// Response shapes (manual — no Zod)
// --------------------------------------------------------------------------

export interface WhmcsProduct {
  pid: number;
  name: string;
  description: string;
  type: string;
  paytype: string;
  module: string;
  pricing: Record<string, { monthly?: string; annually?: string; biennially?: string; triennially?: string }>;
}

interface GetProductsResponse {
  result: "success";
  numresults: number;
  products: { product: WhmcsProduct[] };
  [key: string]: unknown;
}

export interface WhmcsPaymentMethod {
  module: string;
  displayname: string;
}

interface GetPaymentMethodsResponse {
  result: "success";
  paymentmethods: { paymentmethod: WhmcsPaymentMethod[] };
  [key: string]: unknown;
}

export interface WhmcsClientDetails {
  id: number;
  firstname: string;
  lastname: string;
  email: string;
  status: string;
  currency_code: string;
  [key: string]: unknown;
}

interface GetClientsDetailsResponse {
  result: "success";
  client: WhmcsClientDetails;
  [key: string]: unknown;
}

export interface WhmcsClientProduct {
  id: number;
  name: string;
  status: string;
  regdate: string;
  nextduedate: string;
  domain: string;
}

interface GetClientsProductsResponse {
  result: "success";
  numresults: number;
  products: { product: WhmcsClientProduct[] };
  [key: string]: unknown;
}

export interface WhmcsInvoice {
  id: number;
  userid: number;
  total: string;
  status: string;
  duedate: string;
  currencycode: string;
  currencyprefix?: string;
  currencysuffix?: string;
}

interface GetInvoicesResponse {
  result: "success";
  numresults: number;
  invoices: { invoice: WhmcsInvoice[] };
  [key: string]: unknown;
}

interface AddClientResponse {
  result: "success";
  clientid: number;
  [key: string]: unknown;
}

interface ValidateLoginResponse {
  result: "success";
  userid: number;
  passwordhash: string;
  [key: string]: unknown;
}

interface AddOrderResponse {
  result: "success";
  orderid: number;
  invoiceid: number;
  [key: string]: unknown;
}

interface CreateInvoiceResponse {
  result: "success";
  invoiceid: number;
  status: string;
  [key: string]: unknown;
}

interface CreateSsoTokenResponse {
  result: "success";
  access_token: string;
  redirect_url: string;
  [key: string]: unknown;
}

// --------------------------------------------------------------------------
// Catalogue (shared, cacheable — no user data)
// --------------------------------------------------------------------------

export async function getProducts(): Promise<WhmcsResult<GetProductsResponse>> {
  "use cache";
  cacheLife({ revalidate: 300, stale: 600, expire: 3600 }); // 5-min revalidate
  cacheTag("whmcs-products");
  return whmcsPost<GetProductsResponse>("GetProducts");
}

export async function getPaymentMethods(): Promise<WhmcsResult<GetPaymentMethodsResponse>> {
  "use cache";
  cacheLife({ revalidate: 300, stale: 600, expire: 3600 });
  cacheTag("whmcs-payment-methods");
  return whmcsPost<GetPaymentMethodsResponse>("GetPaymentMethods");
}

// --------------------------------------------------------------------------
// Client registration & auth (never cached)
// --------------------------------------------------------------------------

export interface AddClientInput {
  firstname: string;
  lastname: string;
  email: string;
  address1: string;
  city: string;
  state: string;
  postcode: string;
  country: string;   // ISO-2, e.g. "KE"
  phonenumber: string;
  currency: number;   // WHMCS tblcurrencies ID; explicit to avoid USD base-currency default
  password2: string;   // plain — transmitted over HTTPS to WHMCS; never stored here
}

export async function addClient(
  input: AddClientInput
): Promise<WhmcsResult<AddClientResponse>> {
  return whmcsPost<AddClientResponse>("AddClient", { ...input });
}

export async function validateLogin(
  email: string,
  password: string
): Promise<WhmcsResult<ValidateLoginResponse>> {
  return whmcsPost<ValidateLoginResponse>("ValidateLogin", {
    email,
    password2: password, // WHMCS field name
  });
}

// --------------------------------------------------------------------------
// Orders (never cached)
// --------------------------------------------------------------------------

export interface AddOrderInput {
  clientid: number;
  paymentmethod: string;
  pids: number[];   // product IDs
  billingcycle?: string;
}



export async function addOrder(
  input: AddOrderInput
): Promise<WhmcsResult<AddOrderResponse>> {
  return whmcsPost<AddOrderResponse>("AddOrder", {
    clientid: input.clientid,
    paymentmethod: input.paymentmethod,
    pid: input.pids.map(String),
    ...(input.billingcycle
      ? {
        billingcycle: input.pids.map(() => input.billingcycle!),
      }
      : {}),
  });
}

// Standalone invoice creation (e.g. domain registration).
// This creates an invoice only; it does not create a hosting order.

export interface CreateInvoiceInput {
  userid: number;
  itemdescription: string;
  itemamount: number;
  paymentmethod: string;
  itemtaxed?: 0 | 1;
}

export async function createInvoice(
  input: CreateInvoiceInput
): Promise<WhmcsResult<CreateInvoiceResponse>> {
  return whmcsPost<CreateInvoiceResponse>("CreateInvoice", {
    userid: input.userid,
    status: "Unpaid",
    paymentmethod: input.paymentmethod,
    autoapplycredit: 0,
    itemdescription1: input.itemdescription,
    itemamount1: input.itemamount,
    itemtaxed1: input.itemtaxed ?? 0,
  });
}


// --------------------------------------------------------------------------
// Client-area reads (user-specific — never cached)
// --------------------------------------------------------------------------

export async function getClientsDetails(
  clientid: number
): Promise<WhmcsResult<GetClientsDetailsResponse>> {
  return whmcsPost<GetClientsDetailsResponse>("GetClientsDetails", { clientid });
}

/**
 * Resolve a WHMCS client record from the primary account email.
 * ValidateLogin returns a WHMCS user ID, not necessarily a client ID.
 * This lookup is used only after credentials have been successfully validated.
 */
export async function getClientsDetailsByEmail(
  email: string
): Promise<WhmcsResult<GetClientsDetailsResponse>> {
  return whmcsPost<GetClientsDetailsResponse>("GetClientsDetails", {
    email: email.trim().toLowerCase(),
  });
}

export async function getClientsProducts(
  clientid: number
): Promise<WhmcsResult<GetClientsProductsResponse>> {
  return whmcsPost<GetClientsProductsResponse>("GetClientsProducts", { clientid });
}


// --------------------------------------------------------------------------
// Single invoice lookup (user-specific — never cached)
// --------------------------------------------------------------------------

export interface WhmcsTransaction {
  id: string;
  userid: string;
  gateway: string;
  date: string;
  description: string;
  amountin: string;
  fees: string;
  transid: string;
  invoiceid: string;
  refundid: string;
  [key: string]: unknown;
}

export interface WhmcsInvoiceDetails {
  invoiceid: number;
  userid: number;
  total: string;
  balance: string;
  status: string;
  paymentmethod: string;
  transactions?:
  | ""
  | {
    transaction: WhmcsTransaction[] | WhmcsTransaction;
  };
  [key: string]: unknown;
}

interface GetInvoiceResponse extends WhmcsInvoiceDetails {
  result: "success";
}

export async function getInvoice(
  invoiceid: number
): Promise<WhmcsResult<GetInvoiceResponse>> {
  return whmcsPost<GetInvoiceResponse>("GetInvoice", {
    invoiceid,
  });
}

interface GetTransactionsResponse {
  result: "success";
  totalresults: number;
  startnumber: number;
  numreturned: number;
  transactions:
  | ""
  | {
    transaction: WhmcsTransaction[] | WhmcsTransaction;
  };
  [key: string]: unknown;
}

export interface GetTransactionsInput {
  transid?: string;
  invoiceid?: number;
  clientid?: number;
}

export async function getTransactions(
  input: GetTransactionsInput
): Promise<WhmcsResult<GetTransactionsResponse>> {
  const params: Record<string, string | number> = {};

  if (input.transid) params.transid = input.transid;
  if (input.invoiceid !== undefined) params.invoiceid = input.invoiceid;
  if (input.clientid !== undefined) params.clientid = input.clientid;

  if (Object.keys(params).length === 0) {
    return {
      success: false,
      userMessage: "A transaction search parameter is required.",
    };
  }

  return whmcsPost<GetTransactionsResponse>(
    "GetTransactions",
    params
  );
}

export async function getInvoices(
  userid: number
): Promise<WhmcsResult<GetInvoicesResponse>> {
  return whmcsPost<GetInvoicesResponse>("GetInvoices", { userid });
}

// --------------------------------------------------------------------------
// SSO token (user-specific — never cached)
// --------------------------------------------------------------------------

export type SsoDestination =
  | "clientarea:home"
  | "clientarea:invoices"
  | `clientarea:invoice&invoiceid=${number}`
  | "clientarea:services";

export async function createSsoToken(
  clientId: number,
  destination: SsoDestination
): Promise<WhmcsResult<CreateSsoTokenResponse>> {
  return whmcsPost<CreateSsoTokenResponse>("CreateSsoToken", {
    client_id: clientId,
    destination,
  });
}




// ── Paystack payment recording ──────────────────────────────────

export interface AddInvoicePaymentInput {
  invoiceid: number;
  transid: string;
  gateway: string;
  date: string;
  amount?: number;
  fees?: number;
  noemail?: boolean;
}

interface AddInvoicePaymentResponse {
  result: "success";
  [key: string]: unknown;
}

export async function addInvoicePayment(
  input: AddInvoicePaymentInput
): Promise<WhmcsResult<AddInvoicePaymentResponse>> {
  return whmcsPost<AddInvoicePaymentResponse>("AddInvoicePayment", {
    invoiceid: input.invoiceid,
    transid: input.transid,
    gateway: input.gateway,
    date: input.date,
    ...(input.amount !== undefined ? { amount: input.amount } : {}),
    ...(input.fees !== undefined ? { fees: input.fees } : {}),
    noemail: (input.noemail ?? true) ? 1 : 0,
  });
}


// ── Order lookup for safe payment settlement recovery ──────────

export interface WhmcsOrder {
  id: number;
  userid: number;
  status: string;
  [key: string]: unknown;
}

interface GetOrdersResponse {
  result: "success";
  totalresults?: number;
  startnumber?: number;
  numreturned?: number;
  orders:
  | ""
  | {
    order: WhmcsOrder[] | WhmcsOrder;
  };
  [key: string]: unknown;
}

export async function getOrders(
  orderId: number
): Promise<WhmcsResult<GetOrdersResponse>> {
  if (!Number.isSafeInteger(orderId) || orderId <= 0) {
    return {
      success: false,
      userMessage: "A valid order ID is required.",
    };
  }

  return whmcsPost<GetOrdersResponse>("GetOrders", {
    id: orderId,
  });
}

// ── Order acceptance after verified payment ─────────────────────

export interface AcceptOrderInput {
  orderid: number;
  autosetup?: boolean;
  sendemail?: boolean;
}

interface AcceptOrderResponse {
  result: "success";
  [key: string]: unknown;
}

export async function acceptOrder(
  input: AcceptOrderInput
): Promise<WhmcsResult<AcceptOrderResponse>> {
  return whmcsPost<AcceptOrderResponse>("AcceptOrder", {
    orderid: input.orderid,
    autosetup: (input.autosetup ?? false) ? 1 : 0,
    sendemail: (input.sendemail ?? false) ? 1 : 0,
  });
}

// ── Paystack payment initialisation (bridge-backed) ─────────────

export interface CreatePaystackPaymentInput {
  reference: string;
  invoice_id: number;
  order_id: number | null;
  payment_type?: "hosting" | "domain_registration" | "tso";
  client_id: number;
  amount_subunit: number;
  currency: "KES" | "USD";
  authorization_url: string;
}

interface CreatePaystackPaymentResponse {
  created: boolean;
  reference: string;
  status: "initialized";
}

export async function createPaystackPayment(
  input: CreatePaystackPaymentInput
): Promise<WhmcsResult<CreatePaystackPaymentResponse>> {
  const result = await bridgePost<CreatePaystackPaymentResponse>(
    "CreatePaystackPayment",
    {
      reference:         input.reference,
      invoice_id:        input.invoice_id,
      ...(input.order_id !== null ? { order_id: input.order_id } : {}),
      payment_type:      input.payment_type ?? "hosting",
      client_id:         input.client_id,
      amount_subunit:    input.amount_subunit,
      currency:          input.currency,
      authorization_url: input.authorization_url,
    }
  );

  if (!result.success) {
    return result;
  }

  return {
    success: true,
    data: result.data as CreatePaystackPaymentResponse,
  };
}

export interface PaystackPaymentRecord {
  reference: string;
  invoice_id: number;
  order_id: number | null;
  payment_type: "hosting" | "domain_registration" | "tso";
  client_id: number;
  amount_subunit: number;
  currency: "KES" | "USD";
  status: string;
  paystack_transaction_id: string | null;
  paystack_status: string | null;
  verified_at: string | null;
  whmcs_recorded_at: string | null;
}

export async function getPaystackPayment(
  reference: string
): Promise<WhmcsResult<PaystackPaymentRecord>> {
  const result = await bridgePost<PaystackPaymentRecord>(
    "GetPaystackPayment",
    { reference }
  );

  if (!result.success) {
    return result;
  }

  return {
    success: true,
    data: result.data as PaystackPaymentRecord,
  };
}
export interface ClaimPaystackPaymentResult {
  claimed: boolean;
  status: string;
}

export async function claimPaystackPayment(reference: string) {
  return bridgePost<ClaimPaystackPaymentResult>(
    "ClaimPaystackPayment",
    { reference }
  );
}
export interface PaystackWebhookClaimData {
  claimed: boolean;
  duplicate: boolean;
  status?: string;
  in_progress?: boolean;
  claim_token?: string;
}

export type PaystackWebhookFinalStatus =
  | "succeeded"
  | "ignored"
  | "failed";

export interface PaystackWebhookUpdateData {
  updated: boolean;
  status: PaystackWebhookFinalStatus;
}

export async function claimPaystackWebhookEvent(input: {
  event_hash: string;
  event_type: string;
  reference?: string;
  transaction_id?: string;
}) {
  return bridgePost<PaystackWebhookClaimData>(
    "ClaimPaystackWebhookEvent",
    {
      event_hash: input.event_hash,
      event_type: input.event_type,
      ...(input.reference ? { reference: input.reference } : {}),
      ...(input.transaction_id
        ? { transaction_id: input.transaction_id }
        : {}),
    }
  );
}

export async function updatePaystackWebhookEvent(input: {
  event_hash: string;
  claim_token: string;
  status: PaystackWebhookFinalStatus;
  error?: string;
}) {
  return bridgePost<PaystackWebhookUpdateData>(
    "UpdatePaystackWebhookEvent",
    {
      event_hash: input.event_hash,
      claim_token: input.claim_token,
      status: input.status,
      ...(input.error ? { error: input.error.slice(0, 500) } : {}),
    }
  );
}

export interface CompletePaystackPaymentResult {
  completed: boolean;
  status: string;
  already_completed?: boolean;
}

export async function completePaystackPayment(input: {
  reference: string;
  transactionId: string;
  paystackStatus: "success";
}) {
  return bridgePost<CompletePaystackPaymentResult>(
    "CompletePaystackPayment",
    {
      reference: input.reference,
      transaction_id: input.transactionId,
      paystack_status: input.paystackStatus,
    }
  );
}
export interface MarkPaystackPaymentForReconciliationResult {
  flagged: boolean;
  status: "reconciliation_required";
}

export async function markPaystackPaymentForReconciliation(input: {
  reference: string;
  error: string;
}) {
  return bridgePost<MarkPaystackPaymentForReconciliationResult>(
    "MarkPaystackPaymentForReconciliation",
    {
      reference: input.reference,
      error: input.error.slice(0, 500),
    }
  );
}

export interface ExternalTsoPaystackPayment {
  reference: string; application_reference: string; client_id: number;
  amount_subunit: number; currency: "KES"; payment_method: "card"|"mobile_money";
  authorization_url: string; status: string; paystack_transaction_id: string|null;
}
export async function createExternalTsoPaystackPayment(input: {
  reference:string; applicationReference:string; clientId:number; amountSubunit:number;
  paymentMethod:"card"|"mobile_money"; authorizationUrl:string;
}) {
  return bridgePost<{created:boolean;reference:string;status:string}>("CreateExternalTsoPaystackPayment",{
    reference:input.reference, application_reference:input.applicationReference, client_id:input.clientId,
    amount_subunit:input.amountSubunit, currency:"KES", payment_method:input.paymentMethod,
    authorization_url:input.authorizationUrl
  });
}
export async function getExternalTsoPaystackPayment(reference:string) {
  return bridgePost<ExternalTsoPaystackPayment>("GetExternalTsoPaystackPayment",{reference});
}
export async function claimExternalTsoPaystackPayment(reference:string) {
  return bridgePost<{claimed:boolean;status:string}>("ClaimExternalTsoPaystackPayment",{reference});
}
export async function completeExternalTsoPaystackPayment(reference:string,transactionId:string) {
  return bridgePost<{completed:boolean;status:string;application_reference:string;client_id:number}>(
    "CompleteExternalTsoPaystackPayment",{reference,transaction_id:transactionId}
  );
}
export async function reconcileExternalTsoPaystackPayment(reference:string,error:string) {
  return bridgePost<{flagged:boolean;status:string}>("ReconcileExternalTsoPaystackPayment",{reference,error:error.slice(0,500)});
}
export async function notifyVerifiedTsoPaystackPayment(reference:string) {
  return bridgePost<{sent:boolean;status:string}>("NotifyVerifiedTsoPaystackPayment",{reference});
}

export async function completeVerifiedTsoPaystackPayment(input: {
  clientId: number;
  applicationReference: string;
  paymentReference: string;
  transactionId: string;
}) {
  return bridgePost<{ completed: boolean; status: string }>(
    "CompleteVerifiedTsoPaystackPayment",
    {
      client_id: input.clientId,
      application_reference: input.applicationReference,
      payment_reference: input.paymentReference,
      transaction_id: input.transactionId,
    }
  );
}

// ── Domain registration payment recording (bridge-backed) ───────

export interface RecordDomainPaymentResult {
  reference:           string;
  transaction_id:      string;
  payment_status:      "processing";
  registration_status: string;
  recorded:            boolean;
}

export async function recordDomainPaymentForRegistration(input: {
  reference:     string;
  transactionId: string;
}) {
  return bridgePost<RecordDomainPaymentResult>(
    "RecordDomainPaymentForRegistration",
    {
      reference:      input.reference,
      transaction_id: input.transactionId,
    }
  );
}

// ── EPP domain registration trigger (bridge-backed) ─────────────

export interface EppDomainRegisterResult {
  reference:          string;
  domain:             string;
  status:             string;        // "registered" on success
  epp_code:           string;        // "1000" on success
  already_registered: boolean;
  message:            string;
}

export async function eppDomainRegister(reference: string) {
  return bridgePost<EppDomainRegisterResult>(
    "EppDomainRegister",
    { reference }
  );
}

// ── Domain registration preparation (bridge-backed) ─────────────
// Called before Paystack initialization.
// Creates the domain registration record and encrypted payload on the
// DigitalOcean bridge, keyed by the unique payment reference.
// The settlement path (RecordDomainPaymentForRegistration + EppDomainRegister)
// uses this record after the payment is verified.

export interface PrepareDomainRegistrationInput {
  reference:    string;
  domain:       string;
  period_years: number;
  invoice_id:   number;
  client_id:    number;
  currency:     string;
  nameservers:  string[];  // validated FQDNs, sent as ns1/ns2/ns3
  contact: {
    name:    string;
    email:   string;
    street:  string;
    city:    string;
    country: string; // ISO-2, e.g. "KE"
  };
}

export interface PrepareDomainRegistrationResult {
  prepared:     boolean;
  reference:    string;
  domain:       string;
}

export async function prepareDomainRegistration(
  input: PrepareDomainRegistrationInput
): Promise<WhmcsResult<PrepareDomainRegistrationResult>> {
  const result = await bridgePost<PrepareDomainRegistrationResult>(
    "CreateDomainRegistrationRequest",
    {
      reference:    input.reference,
      domain:       input.domain,
      period_years: input.period_years,
      invoice_id:   input.invoice_id,
      client_id:    input.client_id,
      currency:     input.currency,
      // Nameservers sent as ns1, ns2, ns3 (PHP reads these keys)
      ...Object.fromEntries(
        input.nameservers.map((ns, i) => [`ns${i + 1}`, ns])
      ),
      // Contact details sent flat; PHP handler reads contact_* keys
      contact_name:    input.contact.name,
      contact_email:   input.contact.email,
      contact_street:  input.contact.street,
      contact_city:    input.contact.city,
      contact_country: input.contact.country,
    }
  );

  if (!result.success) return result;

  return { success: true, data: result.data as PrepareDomainRegistrationResult };
}
