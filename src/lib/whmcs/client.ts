
import "server-only";

/**
 * WHMCS API client — server-side only.
 * All WHMCS requests go through the secured DigitalOcean bridge.
 */

export type WhmcsResult<T> =
  | { success: true; data: T }
  | { success: false; userMessage: string; code?: string };

interface WhmcsEnvelope {
  result: "success" | "error";
  message?: string;
  [key: string]: unknown;
}

interface BridgeResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

function getBridgeConfig(): { url: string; token: string } | null {
  const url = process.env.WHMCS_BRIDGE_URL;
  const token = process.env.WHMCS_BRIDGE_TOKEN;

  if (!url || !token) return null;

  return {
    url: url.replace(/\/+$/, ""),
    token,
  };
}

function mapError(action: string, raw: string | undefined): string {
  const msg = (raw ?? "").toLowerCase();

  if (msg.includes("invalid ip")) {
    console.error(`[WHMCS] ${action}: IP not whitelisted`);
    return "Our payment system is temporarily unavailable. Please try again shortly.";
  }

  if (
    msg.includes("authentication failed") ||
    msg.includes("invalid credentials")
  ) {
    console.error(`[WHMCS] ${action}: API credential error`);
    return "Our payment system is temporarily unavailable. Please try again shortly.";
  }

  if (msg.includes("already exists") || msg.includes("email address already")) {
    return "An account with that email address already exists. Please log in instead.";
  }

  if (msg.includes("invalid email")) {
    return "Please enter a valid email address.";
  }

  if (msg.includes("invalid telephone") || msg.includes("phone number")) {
    return "The phone number could not be accepted. Leave it blank for now or check the number and try again.";
  }

  if (msg.includes("required custom field") || msg.includes("custom field value")) {
    return "One additional account detail is required by our billing system. Please contact ElimuHost support so we can help complete your registration.";
  }

  if (msg.includes("two factor") || msg.includes("2fa") || msg.includes("security code")) {
    return "TWO_FACTOR_REQUIRED";
  }

  if (msg.includes("invalid login") || msg.includes("incorrect password")) {
    return "The email address or password is incorrect.";
  }

  if (msg.includes("account locked") || msg.includes("locked out")) {
    return "This account has been temporarily locked. Please try again later or contact support.";
  }

  console.error(`[WHMCS] ${action}: WHMCS returned an error`, {
    message: (raw ?? "No error message returned").slice(0, 500),
  });
  return "We couldn’t complete your registration just now. Please try again in a few minutes. If it still fails, contact ElimuHost support and tell us when you tried to register.";
}

export type BridgeResult<T> =
  | { success: true; data: T }
  | { success: false; userMessage: string; code?: string };

export async function bridgePost<T>(
  action: string,
  params: Record<string, string | number>
): Promise<BridgeResult<T>> {
  const config = getBridgeConfig();

  if (!config) {
    console.error(`[Bridge] ${action}: bridge configuration missing`);

    return {
      success: false,
      userMessage: "Our services are temporarily unavailable. Please try again later.",
    };
  }

  let response: Response;

  try {
    response = await fetch(config.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ action, params }),
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch (err: unknown) {
    console.error(
      `[Bridge] ${action}: network error — ${
        err instanceof Error ? err.message : "unknown error"
      }`
    );
    return {
      success: false,
      userMessage: "Could not reach our services. Please try again shortly.",
    };
  }

  let body: BridgeResponse<T>;

  try {
    body = (await response.json()) as BridgeResponse<T>;
  } catch {
    console.error(`[Bridge] ${action}: invalid response, HTTP ${response.status}`);
    return {
      success: false,
      userMessage: "Our services returned an unexpected response. Please try again.",
    };
  }

  if (!response.ok || !body.success || body.data === undefined) {
    console.error(
      `[Bridge] ${action}: request failed, HTTP ${response.status} — ${body.message ?? "(no message)"}`
    );
    return {
      success: false,
      userMessage:
        body.message ?? "Our services are temporarily unavailable. Please try again later.",
      code: body.message,
    };
  }

  return { success: true, data: body.data };
}

export async function whmcsPost<T extends WhmcsEnvelope>(
  action: string,
  params: Record<string, string | number | string[]> = {}
): Promise<WhmcsResult<T>> {
  const config = getBridgeConfig();

  if (!config) {
    console.error(`[WHMCS] ${action}: bridge configuration missing`);

    return {
      success: false,
      userMessage: "Our services are temporarily unavailable. Please try again later.",
    };
  }

  let res: Response;

  try {
    res = await fetch(config.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        action,
        params,
      }),
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch (err: unknown) {
    console.error(
      `[WHMCS] ${action}: bridge network error — ${
        err instanceof Error ? err.message : "unknown error"
      }`
    );

    return {
      success: false,
      userMessage: "Could not reach our services. Please try again shortly.",
    };
  }

  let bridge: BridgeResponse<T>;

  try {
    bridge = await res.json() as BridgeResponse<T>;
  } catch {
    console.error(`[WHMCS] ${action}: invalid bridge response, HTTP ${res.status}`);

    return {
      success: false,
      userMessage: "Our services returned an unexpected response. Please try again.",
    };
  }

  if (!res.ok || !bridge.success || !bridge.data) {
    console.error(`[WHMCS] ${action}: bridge rejected request, HTTP ${res.status}`);

    return {
      success: false,
      userMessage: "Our services are temporarily unavailable. Please try again later.",
    };
  }

  const envelope = bridge.data;

  if (envelope.result !== "success") {
    return {
      success: false,
      userMessage: mapError(action, envelope.message),
      code: envelope.message,
    };
  }

  return {
    success: true,
    data: envelope,
  };
}
