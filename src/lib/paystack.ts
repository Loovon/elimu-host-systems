
import "server-only";

interface PaystackInitializeResponse {
  status: boolean;
  message: string;
  data?: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

interface InitializePaystackInput {
  email: string;
  amount: number;
  currency: "KES" | "USD";
  reference: string;
  channel?: "card" | "mobile_money";
  metadata: {
    invoiceId?: number;
    orderId?: number | null;
    clientId: number;
    applicationReference?: string;
    paymentType?: "tso";
    package?: "core" | "growth" | "excellence";
    paymentPlan?: "annual" | "termly" | "monthly";
    paymentReference?: string;
  };
}

export interface PaystackVerifiedTransaction {
  id: number;
  status: string;
  reference: string;
  amount: number;
  currency: string;
  paid_at: string | null;
  channel: string;
  metadata?: {
    invoiceId?: number;
    orderId?: number;
    clientId?: number;
    [key: string]: unknown;
  } | string;
}

interface PaystackVerifyResponse {
  status: boolean;
  message: string;
  data?: PaystackVerifiedTransaction;
}

function getPaystackSecret(): string {
  const secret = process.env.PAYSTACK_SECRET_KEY;

  if (!secret) {
    throw new Error("Paystack secret key is not configured.");
  }

  return secret;
}

export async function initializePaystackTransaction(
  input: InitializePaystackInput
): Promise<{
  authorizationUrl: string;
  reference: string;
}> {
  const secretKey = getPaystackSecret();
  const appBaseUrl = process.env.APP_BASE_URL;

  if (!appBaseUrl) {
    throw new Error("Application base URL is not configured.");
  }

  if (
    !Number.isSafeInteger(input.amount) ||
    input.amount <= 0
  ) {
    throw new Error("Invalid Paystack payment amount.");
  }

  if (!/^[a-zA-Z0-9.= -]+$/.test(input.reference)) {
    throw new Error("Invalid Paystack transaction reference.");
  }

  // TSO supplies an explicit channel. Existing hosting/domain checkouts
  // omit it, so preserve their KES Card + Mobile Money options and USD Card-only behaviour.
  const channels: Array<"card" | "mobile_money"> =
    input.currency === "KES"
      ? input.channel
        ? [input.channel]
        : ["card", "mobile_money"]
      : ["card"];

  const response = await fetch(
    "https://api.paystack.co/transaction/initialize",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: input.email,
        amount: input.amount,
        currency: input.currency,
        reference: input.reference,
        callback_url:
          `${appBaseUrl.replace(/\/$/, "")}/api/paystack/callback`,
        channels,
        metadata: input.metadata,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    }
  );

  const result =
    (await response.json()) as PaystackInitializeResponse;

  if (
    !response.ok ||
    !result.status ||
    !result.data?.authorization_url ||
    !result.data.reference
  ) {
    throw new Error(
      result.message || "Unable to initialize Paystack payment."
    );
  }

  return {
    authorizationUrl: result.data.authorization_url,
    reference: result.data.reference,
  };
}

export async function verifyPaystackTransaction(
  reference: string
): Promise<PaystackVerifiedTransaction> {
  const secretKey = getPaystackSecret();

  if (!reference || reference.length > 100) {
    throw new Error("Invalid Paystack transaction reference.");
  }

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    }
  );

  const result =
    (await response.json()) as PaystackVerifyResponse;

  if (
    !response.ok ||
    !result.status ||
    !result.data
  ) {
    throw new Error(
      result.message || "Unable to verify Paystack transaction."
    );
  }

  return result.data;
}
