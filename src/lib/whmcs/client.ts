"server only";
/**
 * WHMCS API client — server-side only.
 *
 * Reads credentials exclusively from server-side env vars.
 * Never logs payloads, passwords, or secrets.
 * All outbound calls go to WHMCS_URL/includes/api.php via POST.
 */

// --------------------------------------------------------------------------
// Types
// --------------------------------------------------------------------------

export type WhmcsResult<T> =
  | { success: true; data: T }
  | { success: false; userMessage: string; code?: string };

/** Raw envelope that WHMCS always returns */
interface WhmcsEnvelope {
  result: "success" | "error";
  message?: string;
  [key: string]: unknown;
}

// --------------------------------------------------------------------------
// Internal fetch helper
// --------------------------------------------------------------------------

function getCredentials(): { base: string; identifier: string; secret: string } | null {
  const base       = process.env.WHMCS_URL;
  const identifier = process.env.WHMCS_API_IDENTIFIER;
  const secret     = process.env.WHMCS_API_SECRET;
  if (!base || !identifier || !secret) return null;
  return { base: base.replace(/\/+$/, ""), identifier, secret };
}

/**
 * Maps WHMCS error messages to safe, user-facing strings.
 * The raw WHMCS message is logged server-side (action name + code only).
 */
function mapError(action: string, raw: string | undefined): string {
  const msg = (raw ?? "").toLowerCase();

  if (msg.includes("invalid ip")) {
    console.error(`[WHMCS] ${action}: IP not whitelisted in WHMCS API settings`);
    return "Our payment system is temporarily unavailable. Please try again shortly.";
  }
  if (msg.includes("authentication failed") || msg.includes("invalid credentials")) {
    console.error(`[WHMCS] ${action}: API credential error`);
    return "Our payment system is temporarily unavailable. Please try again shortly.";
  }
  if (msg.includes("already exists") || msg.includes("email address already")) {
    return "An account with that email address already exists. Please log in instead.";
  }
  if (msg.includes("invalid email")) {
    return "Please enter a valid email address.";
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
  // Generic fallback — never reveal internal detail
  console.error(`[WHMCS] ${action}: error — ${raw ?? "(no message)"}`);
  return "Something went wrong. Please try again or contact support.";
}

/**
 * Core POST call to the WHMCS JSON API.
 * Returns typed WhmcsResult<T>.
 */
export async function whmcsPost<T extends WhmcsEnvelope>(
  action: string,
  params: Record<string, string | number | string[]> = {}
): Promise<WhmcsResult<T>> {
  const creds = getCredentials();
  if (!creds) {
    console.error(`[WHMCS] ${action}: WHMCS credentials not configured`);
    return {
      success: false,
      userMessage: "Our services are temporarily unavailable. Please try again later.",
    };
  }

  const body = new URLSearchParams({
    identifier:   creds.identifier,
    secret:       creds.secret,
    action,
    responsetype: "json",
  });

  // Flatten array params (e.g. pid[] = [1, 2])
  for (const [k, v] of Object.entries(params)) {
    if (Array.isArray(v)) {
      v.forEach((item) => body.append(k, String(item)));
    } else {
      body.set(k, String(v));
    }
  }

  let res: Response;
  try {
    res = await fetch(`${creds.base}/includes/api.php`, {
      method:  "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body:    body.toString(),
      signal:  AbortSignal.timeout(12_000),
      // Prevent Next.js from caching this at fetch level — catalogue caching
      // is handled explicitly with `use cache` at the wrapper level.
      cache:   "no-store",
    });
  } catch (err: unknown) {
    console.error(`[WHMCS] ${action}: network error — ${err instanceof Error ? err.message : String(err)}`);
    return {
      success: false,
      userMessage: "Could not reach our services. Please check your connection and try again.",
    };
  }

  let envelope: unknown;
  try {
    envelope = await res.json();
  } catch {
    console.error(`[WHMCS] ${action}: non-JSON response, HTTP ${res.status}`);
    return {
      success: false,
      userMessage: "Our services returned an unexpected response. Please try again.",
    };
  }

  const env = envelope as WhmcsEnvelope;
  if (env.result !== "success") {
    return {
      success: false,
      userMessage: mapError(action, env.message),
      code: env.message,
    };
  }

  return { success: true, data: env as T };
}
