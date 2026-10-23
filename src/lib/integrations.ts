/**
 * Integration configuration for ElimuHost Systems.
 *
 * WHMCS URL is read from NEXT_PUBLIC_WHMCS_URL at build time.
 * ALL other credentials (API keys, EPP passwords, payment secrets) must remain
 * in server-side environment variables and never appear in this file or any
 * client-side code. No browser code may call the WHMCS API directly.
 */

export type IntegrationStatus = "not_connected" | "connected" | "error";

export interface Integration {
  status: IntegrationStatus;
  description: string;
  credentialsNote: string;
}

export interface WhmcsIntegration extends Integration {
  /** Resolved from NEXT_PUBLIC_WHMCS_URL. Empty string when not configured. */
  portalUrl: string;
}

export interface Integrations {
  whmcs: WhmcsIntegration;
  domainRegistry: Integration;
  hostingProvisioning: Integration;
  businessEmail: Integration;
  payments: Integration;
}

/* ----------------------------------------------------------------
   Standard WHMCS client-facing routes (no admin paths)
   ---------------------------------------------------------------- */
export const whmcsRoutes = {
  clientArea: "/clientarea.php",
  register:   "/register.php",
  cart:       "/cart.php",
} as const;

/* ----------------------------------------------------------------
   whmcsUrl(path) — single source of truth for all WHMCS links.
   Reads process.env.NEXT_PUBLIC_WHMCS_URL with the literal expression
   so Next.js can inline it at build time.
   Returns null when the variable is missing or not a valid https:// URL.
   Never throws.
   ---------------------------------------------------------------- */
function resolveBase(): string | null {
  // Literal expression — required for Next.js NEXT_PUBLIC_ inlining.
  const raw = process.env.NEXT_PUBLIC_WHMCS_URL;
  if (!raw) {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[ElimuHost] NEXT_PUBLIC_WHMCS_URL is not set. " +
        "Customer Portal links will be disabled. " +
        "Add it to .env.local to enable them locally."
      );
    }
    return null;
  }
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed.startsWith("https://")) {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[ElimuHost] NEXT_PUBLIC_WHMCS_URL must start with https://. " +
        `Received: "${trimmed}". Links will be disabled.`
      );
    }
    return null;
  }
  return trimmed;
}

const _base = resolveBase();

/**
 * Returns a full WHMCS URL for the given path (e.g. whmcsRoutes.clientArea),
 * or null when the base URL is not configured or invalid.
 * Optionally append query params: whmcsUrl(whmcsRoutes.cart, "a=add&pid=1")
 */
export function whmcsUrl(path: string, query?: string): string | null {
  if (!_base) return null;
  const q = query ? `?${query}` : "";
  return `${_base}${path}${q}`;
}

/* ----------------------------------------------------------------
   Integrations object
   ---------------------------------------------------------------- */
export const integrations: Integrations = {
  whmcs: {
    status: _base ? "connected" : "not_connected",
    portalUrl: _base ? `${_base}${whmcsRoutes.clientArea}` : "",
    description:
      "WHMCS customer portal for billing, order management, and support tickets.",
    credentialsNote:
      "WHMCS API identifier and secret must remain in server-side environment variables.",
  },

  domainRegistry: {
    status: "not_connected",
    description:
      "KeNIC EPP for real-time .co.ke / .ke domain availability and registration. " +
      "Requires KeNIC registrar credentials.",
    credentialsNote:
      "KeNIC EPP username, password, and server host must be server-side environment variables.",
  },

  hostingProvisioning: {
    status: "not_connected",
    description:
      "Automated hosting account creation via cPanel / DirectAdmin API after order completion.",
    credentialsNote:
      "Control panel API tokens must be server-side environment variables.",
  },

  businessEmail: {
    status: "not_connected",
    description:
      "Business email mailbox provisioning and DNS record management. Provider to be decided.",
    credentialsNote:
      "Email provider API keys must be server-side environment variables.",
  },

  payments: {
    status: "not_connected",
    description:
      "Payment gateway (M-Pesa STK Push, card). Requires approved merchant accounts.",
    credentialsNote:
      "Payment API keys and consumer secrets must be server-side environment variables.",
  },
};
