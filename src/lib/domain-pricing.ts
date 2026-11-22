/**
 * ElimuHost domain registration pricing configuration.
 *
 * BUSINESS CONFIGURATION REQUIRED
 * ─────────────────────────────────────────────────────────────────────────
 * MARKUP_PERCENT and the per-extension overrides below are placeholder values.
 * They must be reviewed and approved by ElimuHost before ordering opens.
 *
 * To set approved values without changing frontend code, the values can
 * alternatively be driven by the environment variables listed here.
 * When an env var is set it overrides the hardcoded default.
 *
 * Environment variables (server-side only, never NEXT_PUBLIC_):
 *   DOMAIN_MARKUP_PERCENT       — global markup, e.g. "10" for 10 %
 *   DOMAIN_MARKUP_FLAT_KES      — global flat charge in KES, e.g. "50"
 *   DOMAIN_NS1                  — first nameserver FQDN
 *   DOMAIN_NS2                  — second nameserver FQDN
 *   DOMAIN_NS3                  — third nameserver FQDN (optional)
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Pricing formula (server-side, applied at checkout):
 *   customer_price = registry_fee × (1 + markup_percent / 100) + flat_charge
 *   Rounded up to the nearest whole KES.
 *
 * The fee returned by /api/domains/fee (registry_fee) is the KeNIC/registry
 * cost. The customer is charged customer_price, not registry_fee.
 */

/** Markup as a percentage of the registry fee. 0 = pass-through pricing. */
const DEFAULT_MARKUP_PERCENT = 0;

/** Flat charge added after the percentage markup, in KES. */
const DEFAULT_MARKUP_FLAT_KES = 0;

/** Supported currency. Only KES is currently live. */
export const DOMAIN_CURRENCY = "KES" as const;

/** Default registration period in years. */
export const DEFAULT_PERIOD_YEARS = 1;

/** Minimum and maximum supported registration periods. */
export const MIN_PERIOD_YEARS = 1;
export const MAX_PERIOD_YEARS = 10;

// ---------------------------------------------------------------------------
// Nameservers
// ---------------------------------------------------------------------------

function ns(envVar: string, fallback: string): string {
  const val = process.env[envVar];
  return val && val.trim() ? val.trim() : fallback;
}

export function getDefaultNameservers(): [string, string, string] {
  return [
    ns("DOMAIN_NS1", "ns1.cloudoon.com"),
    ns("DOMAIN_NS2", "ns2.cloudoon.net"),
    ns("DOMAIN_NS3", "ns3.cloudoon.org"),
  ];
}

/** Validate a nameserver hostname: simple FQDN check. */
export function isValidNameserver(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (trimmed.length === 0 || trimmed.length > 253) return false;
  // Must have at least one dot, only labels with letters/digits/hyphens
  return /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(trimmed);
}

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

function readEnvNumber(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const n = parseFloat(raw);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function getMarkupPercent(): number {
  return readEnvNumber("DOMAIN_MARKUP_PERCENT", DEFAULT_MARKUP_PERCENT);
}

function getFlatChargeKES(): number {
  return readEnvNumber("DOMAIN_MARKUP_FLAT_KES", DEFAULT_MARKUP_FLAT_KES);
}

export interface DomainPriceQuote {
  domain:         string;
  periodYears:    number;
  currency:       "KES";
  registryFee:    number;   // raw registry fee in KES
  markupAmount:   number;   // markup portion in KES (0 when pass-through)
  flatCharge:     number;   // flat charge in KES (0 when none)
  customerPrice:  number;   // total payable in KES (whole number, rounded up)
  /** True when markup/flat charge are both zero (direct pass-through). */
  isPassThrough:  boolean;
}

/**
 * Calculate the ElimuHost customer price from a registry fee string.
 * Always runs server-side. Never accepts a price from the browser.
 *
 * @param registryFeeStr  String returned by /api/domains/fee (e.g. "1000.00")
 * @param periodYears     Registration period (validated integer 1–10)
 * @param domain          Normalised domain name (for the returned quote object)
 */
export function calculateDomainPrice(
  registryFeeStr: string,
  periodYears: number,
  domain: string
): DomainPriceQuote {
  if (!/^\d+(\.\d{1,2})?$/.test(registryFeeStr.trim())) {
    throw new Error("Invalid registry fee format.");
  }

  const registryFee = parseFloat(registryFeeStr);

  if (!Number.isFinite(registryFee) || registryFee <= 0) {
    throw new Error("Registry fee must be a positive number.");
  }

  const markupPercent = getMarkupPercent();
  const flatCharge    = getFlatChargeKES();

  const markupAmount    = registryFee * (markupPercent / 100);
  const rawTotal        = registryFee + markupAmount + flatCharge;
  const customerPrice   = Math.ceil(rawTotal); // round up to whole KES

  return {
    domain,
    periodYears,
    currency:      DOMAIN_CURRENCY,
    registryFee:   Math.round(registryFee * 100) / 100,
    markupAmount:  Math.round(markupAmount * 100) / 100,
    flatCharge,
    customerPrice,
    isPassThrough: markupPercent === 0 && flatCharge === 0,
  };
}

/**
 * Convert a whole-KES customer price into Paystack subunits (kobo/cents).
 * KES uses 2 decimal places. Paystack expects the amount * 100.
 */
export function toDomainPaystackSubunit(customerPriceKES: number): number {
  if (
    !Number.isFinite(customerPriceKES) ||
    customerPriceKES <= 0 ||
    !Number.isInteger(customerPriceKES)
  ) {
    throw new Error("Customer price must be a positive whole number.");
  }
  const subunit = customerPriceKES * 100;
  if (!Number.isSafeInteger(subunit)) {
    throw new Error("Customer price is too large to convert safely.");
  }
  return subunit;
}

/**
 * Format a customer price for display.
 * Returns e.g. "KES 1,000.00"
 */
export function formatDomainPrice(priceKES: number): string {
  return new Intl.NumberFormat("en-KE", {
    style:                 "currency",
    currency:              "KES",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(priceKES);
}
