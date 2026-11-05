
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
  metadata: {
    invoiceId: number;
    orderId: number;
    clientId: number;
  };
}

export async function initializePaystackTransaction(
  input: InitializePaystackInput
): Promise<{
  authorizationUrl: string;
  reference: string;
}> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  const appBaseUrl = process.env.APP_BASE_URL;

  if (!secretKey) {
    throw new Error("Paystack secret key is not configured.");
  }

  if (!appBaseUrl) {
    throw new Error("Application base URL is not configured.");
  }

  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error("Invalid payment amount.");
  }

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
        callback_url: `${appBaseUrl.replace(/\/$/, "")}/api/paystack/callback`,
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
