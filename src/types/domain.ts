/**
 * Domain availability types for ElimuHost Systems.
 *
 * DomainAvailabilityProvider defines the interface that a future server-side
 * implementation must satisfy. No provider is implemented here. All registry
 * calls must happen server-side only (see integrations.ts).
 */

/** The input to a domain availability check. */
export interface DomainAvailabilityInput {
  /** Fully-qualified domain name, e.g. "mybusiness.co.ke" */
  domain: string;
}

/** Discriminated union for availability result states. */
export type DomainAvailabilityResult =
  | {
      status: "available";
      domain: string;
      /** Informational pricing note only — not a binding quote. */
      priceNote?: string;
    }
  | {
      status: "taken";
      domain: string;
      /** Optional: suggest alternatives. */
      alternatives?: string[];
    }
  | {
      status: "unknown";
      domain: string;
      /** Reason the status cannot be determined, e.g. "registry not connected". */
      reason: string;
    }
  | {
      status: "error";
      domain: string;
      /** Human-readable error message. */
      message: string;
    };

/**
 * Interface that a domain availability provider must implement.
 * Future server-side implementations (KeNIC EPP, WHMCS, etc.) will satisfy this.
 */
export interface DomainAvailabilityProvider {
  /**
   * Check whether a domain name is available for registration.
   * Must be called server-side only — never from browser code.
   */
  checkAvailability(
    input: DomainAvailabilityInput
  ): Promise<DomainAvailabilityResult>;
}
