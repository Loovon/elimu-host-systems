
import "server-only";

import {
  acceptOrder,
  addInvoicePayment,
  claimPaystackPayment,
  completePaystackPayment,
  getClientsDetails,
  getInvoice,
  getPaystackPayment,
  getTransactions,
  getOrders,
  recordDomainPaymentForRegistration,
  eppDomainRegister,
  type WhmcsOrder,
  markPaystackPaymentForReconciliation,
  type PaystackPaymentRecord,
  type WhmcsTransaction,
} from "@/lib/whmcs/actions";

import { verifyPaystackTransaction } from "@/lib/paystack";
import { bridgePost } from "@/lib/whmcs/client";

export type PaystackSettlementResult =
  | {
    success: true;
    status: "succeeded" | "already_succeeded";
    reference: string;
  }
  | {
    success: false;
    status:
    | "processing"
    | "reconciliation_required"
    | "reconciliation_flag_failed"
    | "rejected";
    reference: string;
    message: string;
  };

function amountInSubunits(value: unknown): number {
  const amount = Number(
    String(value ?? "").replace(/,/g, "")
  );

  if (!Number.isFinite(amount)) return -1;

  return Math.round(amount * 100);
}

function paymentAmountInSubunits(
  value: unknown
): number {
  const amount = Number(value);

  return Number.isSafeInteger(amount) && amount > 0
    ? amount
    : -1;
}

function normalizeTransactions(value: unknown): WhmcsTransaction[] {
  if (!value || typeof value !== "object") return [];

  const transaction = (
    value as { transaction?: unknown }
  ).transaction;

  if (Array.isArray(transaction)) {
    return transaction.filter(
      (item): item is WhmcsTransaction =>
        !!item && typeof item === "object"
    );
  }

  if (transaction && typeof transaction === "object") {
    return [transaction as WhmcsTransaction];
  }

  return [];
}

function normalizeOrders(value: unknown): WhmcsOrder[] {
  if (!value || typeof value !== "object") return [];

  const order = (
    value as { order?: unknown }
  ).order;

  if (Array.isArray(order)) {
    return order.filter(
      (item): item is WhmcsOrder =>
        !!item && typeof item === "object"
    );
  }

  if (order && typeof order === "object") {
    return [order as WhmcsOrder];
  }

  return [];
}

function parsePaystackMetadata(
  value: unknown
): Record<string, unknown> | null {
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);

      if (parsed && typeof parsed === "object") {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }

    return null;
  }

  if (value && typeof value === "object") {
    return value as Record<string, unknown>;
  }

  return null;
}

function transactionMatches(
  transaction: WhmcsTransaction,
  payment: PaystackPaymentRecord,
  transactionId: string
): boolean {
  return (
    String(transaction.transid) === transactionId &&
    Number(transaction.invoiceid) === Number(payment.invoice_id) &&
    Number(transaction.userid) === Number(payment.client_id) &&
    amountInSubunits(transaction.amountin) ===
    paymentAmountInSubunits(payment.amount_subunit)
  );
}

async function findRecordedTransaction(
  transactionId: string,
  payment: PaystackPaymentRecord
): Promise<
  | { success: true; transaction: WhmcsTransaction | null }
  | { success: false }
> {
  const result = await getTransactions({
    transid: transactionId,
  });

  if (!result.success) {
    return { success: false };
  }

  const transactions = normalizeTransactions(
    result.data.transactions
  );

  const matching = transactions.filter(
    (transaction) =>
      String(transaction.transid) === transactionId
  );

  if (matching.length > 1) {
    return { success: false };
  }

  if (matching.length === 0) {
    return {
      success: true,
      transaction: null,
    };
  }

  if (
    !transactionMatches(
      matching[0],
      payment,
      transactionId
    )
  ) {
    return { success: false };
  }

  return {
    success: true,
    transaction: matching[0],
  };
}

async function flagForReconciliation(
  reference: string,
  reason: string
): Promise<PaystackSettlementResult> {
  const result = await markPaystackPaymentForReconciliation({
    reference,
    error: reason.slice(0, 500),
  });

  if (!result.success) {
    console.error(
      "[Paystack settlement] Could not flag payment for reconciliation:",
      reference
    );

    return {
      success: false,
      status: "reconciliation_flag_failed",
      reference,
      message: "Payment requires manual reconciliation.",
    };
  }

  return {
    success: false,
    status: "reconciliation_required",
    reference,
    message: "Payment requires reconciliation before it can be completed.",
  };
}

function paymentMetadataMatches(
  metadata: unknown,
  payment: PaystackPaymentRecord
): boolean {
  const parsed = parsePaystackMetadata(metadata);

  if (!parsed) return false;

  const invoiceMatches =
    Number(parsed.invoiceId) === payment.invoice_id;

  const clientMatches =
    Number(parsed.clientId) === payment.client_id;

  if (!invoiceMatches || !clientMatches) return false;

  if (payment.payment_type === "domain_registration") {
    return (
      payment.order_id === null &&
      (parsed.orderId === null ||
        parsed.orderId === undefined ||
        parsed.orderId === "")
    );
  }

  if (payment.payment_type === "tso") {
    return (
      payment.order_id === null &&
      (parsed.orderId === null ||
        parsed.orderId === undefined ||
        parsed.orderId === "") &&
      typeof parsed.applicationReference === "string" &&
      /^ELU-[A-F0-9]{16}$/.test(parsed.applicationReference)
    );
  }

  return (
    payment.payment_type === "hosting" &&
    payment.order_id !== null &&
    Number(parsed.orderId) === payment.order_id
  );
}

async function settleTsoPayment(
  reference: string,
  payment: PaystackPaymentRecord,
  transaction: Awaited<ReturnType<typeof verifyPaystackTransaction>>
): Promise<PaystackSettlementResult> {
  const metadata = parsePaystackMetadata(transaction.metadata);
  const applicationReference =
    metadata && typeof metadata.applicationReference === "string"
      ? metadata.applicationReference
      : "";
  if (
    payment.invoice_id !== null ||
    payment.order_id !== null ||
    payment.currency !== "KES" ||
    transaction.status !== "success" ||
    transaction.reference !== reference ||
    !Number.isSafeInteger(transaction.amount) ||
    transaction.amount !== paymentAmountInSubunits(payment.amount_subunit) ||
    String(transaction.currency).toUpperCase() !== "KES" ||
    !metadata ||
    Number(metadata.clientId) !== payment.client_id ||
    metadata.applicationReference !== applicationReference ||
    metadata.paymentType !== "tso" ||
    metadata.paymentReference !== reference ||
    !/^ELU-[A-F0-9]{16}$/.test(applicationReference)
  ) {
    return flagForReconciliation(
      reference,
      "Paystack transaction reference, amount, KES currency, or TSO application metadata does not match the existing payment ledger."
    );
  }

  const transactionId = String(transaction.id);
  if (!/^[0-9]{1,64}$/.test(transactionId)) {
    return flagForReconciliation(reference, "Paystack returned an invalid transaction ID.");
  }

  if (payment.status === "succeeded") {
    if (payment.paystack_transaction_id !== transactionId) {
      return {
        success: false,
        status: "rejected",
        reference,
        message: "This payment reference is already associated with another transaction.",
      };
    }
    const notice = await bridgePost<{ sent: boolean; status: string }>(
      "NotifySchoolEligibilityApplication",
      { client_id: payment.client_id, application_reference: applicationReference }
    );
    if (!notice.success || notice.data.sent !== true) {
      console.error("[TSO payment] Verified payment notification needs retry", reference);
    }
    return { success: true, status: "already_succeeded", reference };
  }

  if (payment.status === "reconciliation_required") {
    return {
      success: false,
      status: "reconciliation_required",
      reference,
      message: "This payment is awaiting manual reconciliation.",
    };
  }

  if (payment.status !== "initialized" && payment.status !== "processing") {
    return {
      success: false,
      status: "rejected",
      reference,
      message: "TSO payment is not in a settleable state.",
    };
  }

  if (payment.status === "initialized") {
    const claim = await claimPaystackPayment(reference);
    if (!claim.success) {
      return {
        success: false,
        status: "processing",
        reference,
        message: "Payment processing could not be claimed.",
      };
    }
    if (!claim.data.claimed) {
      const refreshed = await getPaystackPayment(reference);
      if (
        refreshed.success &&
        refreshed.data.status === "succeeded" &&
        refreshed.data.paystack_transaction_id === transactionId
      ) {
        return { success: true, status: "already_succeeded", reference };
      }
      if (!refreshed.success || refreshed.data.status !== "processing") {
        return {
          success: false,
          status: "processing",
          reference,
          message: "Another request is processing this payment.",
        };
      }
    }
  }

  // TSO has no WHMCS invoice, no WHMCS client-currency lookup, no
  // AddInvoicePayment, no order acceptance/provisioning and no EPP action.
  // The established Paystack ledger and TSO payment plan are completed
  // atomically by the private bridge handler.
  const completed = await completePaystackPayment({
    reference,
    transactionId,
    paystackStatus: "success",
  });
  if (!completed.success || completed.data.completed !== true) {
    return flagForReconciliation(
      reference,
      "Paystack verified the TSO payment, but the shared payment ledger and TSO instalment could not be completed."
    );
  }

  // Reuse the existing TSO application notification and per-recipient retry
  // tracking. This sends only after the ledger and instalment are paid.
  const notice = await bridgePost<{ sent: boolean; status: string }>(
    "NotifySchoolEligibilityApplication",
    { client_id: payment.client_id, application_reference: applicationReference }
  );
  if (!notice.success || notice.data.sent !== true) {
    console.error("[TSO payment] Payment verified; application notification needs retry", reference);
  }

  return { success: true, status: "succeeded", reference };
}

export async function settlePaystackPayment(
  reference: string
): Promise<PaystackSettlementResult> {
  if (
    !reference ||
    !/^[A-Za-z0-9._=-]{1,100}$/.test(reference)
  ) {
    return {
      success: false,
      status: "rejected",
      reference: "",
      message: "Invalid payment reference.",
    };
  }

  // 1. Retrieve the original payment record.
  const ledgerResult = await getPaystackPayment(reference);

  if (!ledgerResult.success) {
    return {
      success: false,
      status: "rejected",
      reference,
      message: "Payment record could not be found.",
    };
  }

  const payment = ledgerResult.data;

  // 2. Verify directly with Paystack. Never trust callback parameters.
  let transaction;

  try {
    transaction = await verifyPaystackTransaction(reference);
  } catch (error) {
    console.error(
      "[Paystack settlement] Verification failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return {
      success: false,
      status: "rejected",
      reference,
      message: "Payment verification is temporarily unavailable.",
    };
  }

  if (payment.payment_type === "tso") {
    return settleTsoPayment(reference, payment, transaction);
  }

  if (payment.invoice_id === null) {
    return flagForReconciliation(
      reference,
      "A non-TSO Paystack payment is missing its required WHMCS invoice ID."
    );
  }

  if (
    transaction.status !== "success" ||
    transaction.reference !== reference
  ) {
    return {
      success: false,
      status: "rejected",
      reference,
      message: "Paystack has not confirmed this payment.",
    };
  }

  const transactionId = String(transaction.id);

  if (!/^[0-9]{1,64}$/.test(transactionId)) {
    return flagForReconciliation(
      reference,
      "Paystack returned an invalid transaction ID."
    );
  }

  // 3. Validate the transaction against the original ledger.
      if (
    !Number.isSafeInteger(transaction.amount) ||
    transaction.amount !==
      paymentAmountInSubunits(payment.amount_subunit) ||
    typeof transaction.currency !== "string" ||
    transaction.currency.toUpperCase() !==
      String(payment.currency).toUpperCase() ||
    !paymentMetadataMatches(transaction.metadata, payment)
  ) {
    return flagForReconciliation(
      reference,
      "Paystack transaction amount, currency, or metadata does not match the payment ledger."
    );
  }

  if (payment.status === "succeeded") {
    if (payment.paystack_transaction_id === transactionId) {
      return {
        success: true,
        status: "already_succeeded",
        reference,
      };
    }

    return {
      success: false,
      status: "rejected",
      reference,
      message: "This payment reference is already associated with another transaction.",
    };
  }

  if (payment.status === "reconciliation_required") {
    return {
      success: false,
      status: "reconciliation_required",
      reference,
      message: "This payment is awaiting manual reconciliation.",
    };
  }

  if (
    payment.status !== "initialized" &&
    payment.status !== "processing"
  ) {
    return {
      success: false,
      status: "rejected",
      reference,
      message: "Payment is not in a settleable state.",
    };
  }

  // 4. Claim initialized payments atomically.
  let claimedHere = false;

  if (payment.status === "initialized") {
    const claim = await claimPaystackPayment(reference);

    if (!claim.success) {
      return {
        success: false,
        status: "processing",
        reference,
        message: "Payment processing could not be claimed.",
      };
    }

    if (claim.data.claimed) {
      claimedHere = true;
    } else {
      const refreshed = await getPaystackPayment(reference);

      if (
        refreshed.success &&
        refreshed.data.status === "succeeded" &&
        refreshed.data.paystack_transaction_id === transactionId
      ) {
        return {
          success: true,
          status: "already_succeeded",
          reference,
        };
      }

      if (
        !refreshed.success ||
        refreshed.data.status !== "processing"
      ) {
        return {
          success: false,
          status: "processing",
          reference,
          message: "Another payment process is handling this reference.",
        };
      }
    }
  }

  // 5. Verify WHMCS client ownership and currency.
  const clientResult = await getClientsDetails(payment.client_id);

  if (!clientResult.success) {
    return flagForReconciliation(
      reference,
      "Unable to retrieve the WHMCS client."
    );
  }

  const client = clientResult.data.client;

  if (
    Number(client.id) !== payment.client_id ||
    client.currency_code.toUpperCase() !== payment.currency
  ) {
    return flagForReconciliation(
      reference,
      "WHMCS client identity or currency does not match the payment ledger."
    );
  }

  // 6. Verify invoice ownership and identity.
  const invoiceResult = await getInvoice(payment.invoice_id);

  if (!invoiceResult.success) {
    return flagForReconciliation(
      reference,
      "Unable to retrieve the WHMCS invoice."
    );
  }

  const invoice = invoiceResult.data;

  if (
    Number(invoice.invoiceid) !== payment.invoice_id ||
    Number(invoice.userid) !== payment.client_id
  ) {
    return flagForReconciliation(
      reference,
      "WHMCS invoice ownership does not match the payment ledger."
    );
  }

  // 7. Look for an existing WHMCS transaction before recording payment.
  const existing = await findRecordedTransaction(
    transactionId,
    payment
  );

  if (!existing.success) {
    return flagForReconciliation(
      reference,
      "Could not safely establish whether WHMCS already recorded this transaction."
    );
  }

  if (!existing.transaction) {
    // A payment already being processed by another request must not
    // trigger a second AddInvoicePayment call.
    if (!claimedHere) {
      return {
        success: false,
        status: "processing",
        reference,
        message: "Payment is already being processed. No duplicate payment was submitted.",
      };
    }

    const expectedAmount = payment.amount_subunit;
    const invoiceBalance = amountInSubunits(invoice.balance);
    const invoiceStatus = invoice.status.toLowerCase();

    if (
      invoiceBalance !== expectedAmount ||
      !["unpaid", "overdue"].includes(invoiceStatus)
    ) {
      return flagForReconciliation(
        reference,
        "Invoice balance or status does not match the expected payment."
      );
    }

    const paidAt = transaction.paid_at
      ? new Date(transaction.paid_at)
      : new Date();

    if (Number.isNaN(paidAt.getTime())) {
      return flagForReconciliation(
        reference,
        "Paystack returned an invalid payment date."
      );
    }

    const whmcsDate = paidAt
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");

    // 8. Record the payment in WHMCS.
    const recorded = await addInvoicePayment({
      invoiceid: payment.invoice_id,
      transid: transactionId,
      gateway: "banktransfer",
      date: whmcsDate,
      amount: Number(
        (payment.amount_subunit / 100).toFixed(2)
      ),
      noemail: true,
    });

    if (!recorded.success) {
      // The API may have recorded the payment even if the response failed.
      // Search again before deciding what happened.
      const recovery = await findRecordedTransaction(
        transactionId,
        payment
      );

      if (
        !recovery.success ||
        !recovery.transaction
      ) {
        return flagForReconciliation(
          reference,
          "WHMCS payment recording returned an ambiguous result."
        );
      }
    }
  }

  // 9. Confirm the transaction is actually present in WHMCS.
  const confirmation = await findRecordedTransaction(
    transactionId,
    payment
  );

  if (
    !confirmation.success ||
    !confirmation.transaction
  ) {
    return flagForReconciliation(
      reference,
      "WHMCS did not confirm the expected invoice transaction."
    );
  }

  // 10. Branch by payment type.

  // Domain registration settlement:
  // WHMCS transaction is confirmed, but the domain is not yet registered.
  if (payment.payment_type === "domain_registration") {
    if (payment.order_id !== null) {
      return flagForReconciliation(
        reference,
        "Domain registration payment unexpectedly contains a WHMCS order ID."
      );
    }

    const recorded = await recordDomainPaymentForRegistration({
      reference,
      transactionId,
    });

    if (!recorded.success) {
      return flagForReconciliation(
        reference,
        "WHMCS recorded the invoice transaction, but the domain payment ledger could not be updated."
      );
    }

    let registration;

    try {
      registration = await eppDomainRegister(reference);
    } catch {
      return flagForReconciliation(
        reference,
        "The EPP registration request returned an uncertain result. Manual registry reconciliation is required."
      );
    }

    if (!registration.success) {
      return flagForReconciliation(
        reference,
        "The EPP bridge did not confirm registration. Manual reconciliation is required."
      );
    }

    const result = registration.data;

    if (
      result.status !== "registered" ||
      (
        result.epp_code !== "1000" &&
        result.already_registered !== true
      )
    ) {
      return flagForReconciliation(
        reference,
        result.message ||
          "Domain registration is pending or requires registry reconciliation."
      );
    }


    const completed = await completePaystackPayment({
      reference,
      transactionId,
      paystackStatus: "success",
    });

    if (!completed.success) {
      return flagForReconciliation(
        reference,
        "The domain was registered, but its payment ledger could not be completed."
      );
    }
    return {
      success: true,
      status: "succeeded",
      reference,
    };
  }

  // TSO settlement: WHMCS invoice payment is the end of the payment
  // workflow. Never accept a WHMCS order, provision hosting, or invoke EPP.
  if (payment.payment_type === "tso") {
    if (payment.order_id !== null) {
      return flagForReconciliation(reference, "TSO payment unexpectedly contains a WHMCS order ID.");
    }

    const metadata = parsePaystackMetadata(transaction.metadata);
    const applicationReference = metadata && typeof metadata.applicationReference === "string"
      ? metadata.applicationReference : "";
    if (!/^ELU-[A-F0-9]{16}$/.test(applicationReference)) {
      return flagForReconciliation(reference, "The verified TSO payment did not contain a valid school application reference.");
    }

    const completed = await completeVerifiedTsoPaystackPayment({
      clientId: payment.client_id,
      applicationReference,
      paymentReference: reference,
      transactionId,
    });
    if (!completed.success || completed.data.completed !== true) {
      return flagForReconciliation(reference, "The verified WHMCS payment could not be atomically reconciled with its TSO application.");
    }

    return { success: true, status: "succeeded", reference };
  }

  // Hosting settlement: inspect and accept the WHMCS order.
  if (payment.order_id === null) {
    return flagForReconciliation(
      reference,
      "Payment ledger has no associated order ID; cannot accept order."
    );
  }

  const orderResult = await getOrders(payment.order_id);

  if (!orderResult.success) {
    return flagForReconciliation(
      reference,
      "Unable to retrieve the WHMCS order before acceptance."
    );
  }

  const orders = normalizeOrders(orderResult.data.orders);

  const matchingOrders = orders.filter(
    (order) => Number(order.id) === payment.order_id
  );

  if (
    matchingOrders.length !== 1 ||
    Number(matchingOrders[0].userid) !== payment.client_id
  ) {
    return flagForReconciliation(
      reference,
      "WHMCS order identity or ownership does not match the payment ledger."
    );
  }

  let orderStatus = matchingOrders[0].status.toLowerCase();

  if (orderStatus === "pending") {
    const accepted = await acceptOrder({
      orderid: payment.order_id,
      autosetup: false,
      sendemail: false,
    });

    // Even if AcceptOrder reports failure, check the actual order
    // state before deciding whether acceptance succeeded.
    const refreshedOrderResult = await getOrders(payment.order_id);

    if (!refreshedOrderResult.success) {
      return flagForReconciliation(
        reference,
        "Unable to verify the order status after acceptance."
      );
    }

    const refreshedOrders = normalizeOrders(
      refreshedOrderResult.data.orders
    );

    const refreshedMatching = refreshedOrders.filter(
      (order) => Number(order.id) === payment.order_id
    );

    if (
      refreshedMatching.length !== 1 ||
      Number(refreshedMatching[0].userid) !== payment.client_id
    ) {
      return flagForReconciliation(
        reference,
        "WHMCS order could not be verified after acceptance."
      );
    }

    orderStatus = refreshedMatching[0].status.toLowerCase();

    if (!accepted.success && orderStatus !== "active") {
      return flagForReconciliation(
        reference,
        "WHMCS order acceptance failed or returned an ambiguous result."
      );
    }
  }

  if (orderStatus !== "active") {
    return flagForReconciliation(
      reference,
      `Unexpected WHMCS order status: ${orderStatus}.`
    );
  }

  // 11. Mark the ledger successful only after WHMCS confirms payment
  // and accepts the order.
  const completed = await completePaystackPayment({
    reference,
    transactionId,
    paystackStatus: "success",
  });

  if (!completed.success) {
    return flagForReconciliation(
      reference,
      "WHMCS accepted the order, but the payment ledger could not be completed."
    );
  }

  return {
    success: true,
    status: "succeeded",
    reference,
  };
}
