/**
 * Integration placeholders for ElimuHost Systems.
 *
 * Every status is "not_connected". These entries document what will be wired
 * up in the future. ALL credentials, tokens, API keys, and live URLs must
 * live server-side (environment variables, never committed). No browser code
 * may call KeNIC EPP, WHMCS, or any payment provider directly.
 */

export type IntegrationStatus = "not_connected" | "connected" | "error";

export interface Integration {
  status: IntegrationStatus;
  /** Human-readable description of what this integration does. */
  description: string;
  /** Reminder: credentials must be stored as server-side environment variables only. */
  credentialsNote: string;
}

export interface WhmcsIntegration extends Integration {
  /**
   * URL of the WHMCS customer portal.
   * Leave empty until the portal is configured and tested.
   * The UI renders a disabled button when this is empty.
   */
  portalUrl: string;
}

export interface Integrations {
  /** WHMCS — customer portal, billing, and order management. */
  whmcs: WhmcsIntegration;
  /** KeNIC EPP — .co.ke and .ke domain availability and registration. */
  domainRegistry: Integration;
  /** Hosting provisioning — account creation after a hosting order is placed. */
  hostingProvisioning: Integration;
  /** Business email — mailbox provisioning and DNS configuration. */
  businessEmail: Integration;
  /** Payment gateway — M-Pesa, card, or other methods. */
  payments: Integration;
}

export const integrations: Integrations = {
  whmcs: {
    status: "not_connected",
    portalUrl: "", // Will be set to the live WHMCS URL, e.g. "https://portal.elimuhost.co.ke"
    description:
      "WHMCS customer portal for billing, order management, and support tickets. Will be connected once the WHMCS instance is provisioned.",
    credentialsNote:
      "WHMCS API identifier and secret must be stored in server-side environment variables.",
  },

  domainRegistry: {
    status: "not_connected",
    description:
      "KeNIC EPP connection for real-time .co.ke / .ke domain availability checks and registration. Will be connected once KeNIC registrar credentials are issued.",
    credentialsNote:
      "KeNIC EPP username, password, and server host must be stored in server-side environment variables.",
  },

  hostingProvisioning: {
    status: "not_connected",
    description:
      "Automated hosting account creation via cPanel / DirectAdmin API after order completion. Will be connected once the hosting environment is configured.",
    credentialsNote:
      "Control panel API tokens must be stored in server-side environment variables.",
  },

  businessEmail: {
    status: "not_connected",
    description:
      "Business email mailbox provisioning and DNS record management. Provider and API to be decided.",
    credentialsNote:
      "Email provider API keys must be stored in server-side environment variables.",
  },

  payments: {
    status: "not_connected",
    description:
      "Payment gateway integration (M-Pesa STK Push, card payments). Will be connected once merchant accounts and API access are approved.",
    credentialsNote:
      "Payment API keys and consumer secrets must be stored in server-side environment variables.",
  },
};
