
"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";

import {
  addOrder,
  getInvoice,
  getClientsDetails,
  createPaystackPayment,
} from "@/lib/whmcs/actions";

import { getSession } from "@/lib/whmcs/session";
import { getLivePlans } from "@/lib/whmcs/catalogue";

import { initializePaystackTransaction } from "@/lib/paystack";

import type { FieldError } from "@/lib/whmcs/validate";

export interface CheckoutState {
  errors: FieldError[];
  general: string | null;
}

const INTERNAL_WHMCS_GATEWAY = "banktransfer";

/**
 * Convert a WHMCS invoice balance into Paystack's
 * smallest currency unit (KES/USD cents).
 */
function toPaystackSubunit(balance: string): number {
  const normalized = balance.trim();

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new Error("Invalid invoice balance.");
  }

  const [whole, fraction = ""] = normalized.split(".");

  const amount =
    Number(whole) * 100 +
    Number(fraction.padEnd(2, "0"));

  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error("Invoice balance must be greater than zero.");
  }

  return amount;
}

export async function checkoutAction(
  _prev: CheckoutState,
  formData: FormData
): Promise<CheckoutState> {
  // 1. Authenticate the customer.
  const session = await getSession();

  if (!session) {
    redirect("/login?next=/checkout");
  }

  // 2. Validate the submitted product.
  const pid = Number(formData.get("pid"));

  const billingcycle = String(
    formData.get("billingcycle") ?? "monthly"
  );

  if (!Number.isSafeInteger(pid) || pid <= 0) {
    return {
      errors: [],
      general: "Invalid product selection. Please return to the hosting page.",
    };
  }

  // 3. Confirm that the product is currently available.
  const plans = await getLivePlans();

  const plan = plans.find(
    (item) =>
      item.whmcsProductId === pid &&
      item.whmcsLive
  );

  if (!plan) {
    return {
      errors: [],
      general: "This hosting package is currently unavailable. Please refresh and try again.",
    };
  }

  if (!plan.billingCycles.includes(billingcycle)) {
    return {
      errors: [],
      general: "The selected billing period is not available for this package.",
    };
  }

  // 4. Create the WHMCS order and invoice.
  // Bank Transfer is currently an internal WHMCS placeholder,
  // not the payment method presented to the customer.
  const orderResult = await addOrder({
    clientid: session.clientId,
    paymentmethod: INTERNAL_WHMCS_GATEWAY,
    pids: [pid],
    billingcycle,
  });

  if (!orderResult.success) {
    return {
      errors: [],
      general: orderResult.userMessage,
    };
  }

  const orderId = Number(orderResult.data.orderid);
  const invoiceId = Number(orderResult.data.invoiceid);

  if (
    !Number.isSafeInteger(orderId) ||
    orderId <= 0 ||
    !Number.isSafeInteger(invoiceId) ||
    invoiceId <= 0
  ) {
    return {
      errors: [],
      general: "WHMCS did not return a valid order and invoice reference. Please contact support.",
    };
  }

  // 5. Retrieve and validate the invoice.
  const invoiceResult = await getInvoice(invoiceId);

  if (!invoiceResult.success) {
    return {
      errors: [],
      general: `Order #${orderId} was created, but its invoice could not be retrieved. Please contact support.`,
    };
  }

  const invoice = invoiceResult.data;

  if (
    Number(invoice.userid) !== session.clientId ||
    Number(invoice.invoiceid) !== invoiceId
  ) {
    return {
      errors: [],
      general: "Invoice ownership verification failed. Please contact support.",
    };
  }

  if (
    invoice.status !== "Unpaid" &&
    invoice.status !== "Overdue"
  ) {
    return {
      errors: [],
      general: "This invoice is not awaiting payment. Please contact support.",
    };
  }

  let amount: number;

  try {
    amount = toPaystackSubunit(invoice.balance);
  } catch {
    return {
      errors: [],
      general: "The invoice balance could not be validated. Please contact support.",
    };
  }

  // 6. Retrieve the customer's verified WHMCS account details.
  const clientResult = await getClientsDetails(session.clientId);

  if (!clientResult.success) {
    return {
      errors: [],
      general: "Your account billing details could not be retrieved. Please contact support.",
    };
  }

  const client = clientResult.data.client;
  const currency = client.currency_code;

  if (
    !client.email ||
    (currency !== "KES" && currency !== "USD")
  ) {
    return {
      errors: [],
      general: "Your account email or billing currency is not supported for online payment. Please contact support.",
    };
  }

  // 7. Initialize a unique Paystack transaction.
  const reference = `EH-${invoiceId}-${randomUUID()}`;

  let authorizationUrl: string;

  try {
    const payment = await initializePaystackTransaction({
      email: client.email,
      amount,
      currency,
      reference,
      metadata: {
        invoiceId,
        orderId,
        clientId: session.clientId,
      },
    });


    if (payment.reference !== reference) {
      throw new Error("Paystack returned an unexpected payment reference.");
    }

    const ledgerResult = await createPaystackPayment({
      reference: payment.reference,
      invoice_id: invoiceId,
      order_id: orderId,
      client_id: session.clientId,
      amount_subunit: amount,
      currency,
      authorization_url: payment.authorizationUrl,
    });


    if (!ledgerResult.success || !ledgerResult.data.created) {
      console.error(
        "[Checkout] Payment initialized but ledger recording failed."
      );

      return {
        errors: [],
        general:
          "We couldn't safely prepare your payment. Please contact support before trying again.",
      };
    }

    authorizationUrl = payment.authorizationUrl;
  } catch (error) {
    console.error("Paystack initialization failed:", {
      orderId,
      invoiceId,
      reference,
      error,
    });

    return {
      errors: [],
      general: `Your order #${orderId} and invoice #${invoiceId} were created, but payment could not be initialized. Please contact support with these references.`,
    };
  }

  // 8. Redirect the customer to Paystack-hosted checkout.
  redirect(authorizationUrl);
}
