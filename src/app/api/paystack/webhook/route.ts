import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import {
  claimPaystackWebhookEvent,
  updatePaystackWebhookEvent,
} from "@/lib/whmcs/actions";

import { settlePaystackPayment } from "@/lib/paystack-settlement";



const MAX_BODY_LENGTH = 1_000_000;

interface PaystackWebhookPayload {
  event?: unknown;
  data?: {
    reference?: unknown;
    id?: unknown;
  };
}

function getTransactionId(value: unknown): string | undefined {
  if (
    typeof value === "string" &&
    /^[0-9]{1,64}$/.test(value)
  ) {
    return value;
  }

  if (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0
  ) {
    return String(value);
  }

  return undefined;
}

function jsonResponse(
  status: number,
  body: Record<string, unknown>
) {
  return NextResponse.json(body, { status });
}

export async function POST(request: NextRequest) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  const signature = request.headers.get("x-paystack-signature");

  if (!secret) {
    console.error("Paystack webhook secret is not configured.");
    return jsonResponse(500, { received: false });
  }

  if (!signature || !/^[a-f0-9]{128}$/i.test(signature)) {
    return jsonResponse(401, { received: false });
  }

  let rawBody: Buffer;

  try {
    rawBody = Buffer.from(await request.arrayBuffer());
  } catch {
    return jsonResponse(400, { received: false });
  }

  if (rawBody.length === 0 || rawBody.length > MAX_BODY_LENGTH) {
    return jsonResponse(413, { received: false });
  }

  // Verify the signature against the original, unmodified request body.
  const expectedSignature = createHmac("sha512", secret)
    .update(rawBody)
    .digest();

  const suppliedSignature = Buffer.from(signature, "hex");

  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(expectedSignature, suppliedSignature)
  ) {
    return jsonResponse(401, { received: false });
  }

  // Only parse the payload after authenticating the request.
  let payload: PaystackWebhookPayload;

  try {
    payload = JSON.parse(rawBody.toString("utf8")) as PaystackWebhookPayload;
  } catch {
    return jsonResponse(400, { received: false });
  }

  if (
    typeof payload.event !== "string" ||
    payload.event.length === 0 ||
    payload.event.length > 64
  ) {
    return jsonResponse(400, { received: false });
  }

  const eventHash = createHash("sha256")
    .update(rawBody)
    .digest("hex");

  const reference =
    typeof payload.data?.reference === "string" &&
    payload.data.reference.length <= 100
      ? payload.data.reference
      : undefined;

  const transactionId = getTransactionId(payload.data?.id);

  // Claim this exact event before processing it.
  const claimResult = await claimPaystackWebhookEvent({
    event_hash: eventHash,
    event_type: payload.event,
    ...(reference ? { reference } : {}),
    ...(transactionId ? { transaction_id: transactionId } : {}),
  });

  if (!claimResult.success) {
    console.error(
      "Unable to claim Paystack webhook event:",
      claimResult.userMessage
    );
    return jsonResponse(500, { received: false });
  }

  const claim = claimResult.data;

  // Already completed or currently being processed.
  // Acknowledge it without running settlement twice.
  if (!claim.claimed) {
    // A duplicate successful TSO event is also a safe opportunity to retry
    // any per-recipient notification that previously failed or was partial.
    if (payload.event === "charge.success" && reference?.startsWith("EH-TSO-")) {
      try {
        const settlement = await settlePaystackPayment(reference);
        if (!settlement.success && settlement.status === "processing") {
          return jsonResponse(500, { received: false, retry: true });
        }
      } catch (error) {
        console.error("Duplicate TSO webhook notification retry failed:", error);
        return jsonResponse(500, { received: false, retry: true });
      }
    }
    return jsonResponse(200, {
      received: true,
      duplicate: claim.duplicate,
      inProgress: claim.in_progress === true,
    });
  }

  const claimToken = claim.claim_token;

  if (!claimToken) {
    console.error("Webhook claim did not return a claim token.");
    return jsonResponse(500, { received: false });
  }

  // All non-charge.success events are recorded and acknowledged.
  if (payload.event !== "charge.success") {
    const updateResult = await updatePaystackWebhookEvent({
      event_hash: eventHash,
      claim_token: claimToken,
      status: "ignored",
    });

    if (!updateResult.success || !updateResult.data.updated) {
      console.error("Unable to mark Paystack webhook event as ignored.");
      return jsonResponse(500, { received: false });
    }

    return jsonResponse(200, { received: true, ignored: true });
  }

  // A successful charge event must contain an ElimuHost payment reference.
  if (
    !reference ||
    !/^EH-(?:TSO-)?\d+-[0-9a-f-]{36}$/i.test(reference)
  ) {
    const updateResult = await updatePaystackWebhookEvent({
      event_hash: eventHash,
      claim_token: claimToken,
      status: "failed",
      error: "charge.success event has an invalid ElimuHost reference",
    });

    if (!updateResult.success || !updateResult.data.updated) {
      return jsonResponse(500, { received: false });
    }

    // The malformed event has been recorded; retries will not fix its payload.
    return jsonResponse(200, { received: true, processed: false });
  }

  try {
    // Reuse the same authoritative settlement processor as the browser callback.
    const settlement = await settlePaystackPayment(reference);

    if (settlement.success) {
      const updateResult = await updatePaystackWebhookEvent({
        event_hash: eventHash,
        claim_token: claimToken,
        status: "succeeded",
      });

      if (!updateResult.success || !updateResult.data.updated) {
        console.error(
          "Payment settled, but webhook event status could not be updated."
        );
        return jsonResponse(500, { received: false });
      }

      return jsonResponse(200, { received: true, settled: true });
    }

    const updateResult = await updatePaystackWebhookEvent({
      event_hash: eventHash,
      claim_token: claimToken,
      status: "failed",
      error: settlement.message,
    });

    if (!updateResult.success || !updateResult.data.updated) {
      console.error("Unable to record Paystack webhook settlement result.");
      return jsonResponse(500, { received: false });
    }

    // Temporary processing failures can be retried by Paystack.
    if (settlement.status === "processing") {
      return jsonResponse(500, { received: false });
    }

    // Reconciliation and rejected outcomes are recorded for investigation.
    // Repeated delivery cannot safely resolve these automatically.
    return jsonResponse(200, {
      received: true,
      settled: false,
      status: settlement.status,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message.slice(0, 500)
        : "Unexpected webhook settlement error";

    console.error("Paystack webhook settlement error:", message);

    const updateResult = await updatePaystackWebhookEvent({
      event_hash: eventHash,
      claim_token: claimToken,
      status: "failed",
      error: message,
    });

    if (!updateResult.success || !updateResult.data.updated) {
      console.error("Unable to record failed webhook attempt.");
    }

    // Ask Paystack to retry unexpected/transient failures.
    return jsonResponse(500, { received: false });
  }
}