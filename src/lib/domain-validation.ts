/**
 * Client-side domain input validation for ElimuHost Systems.
 *
 * This validates the FORMAT of a domain name only.
 * It never checks live availability — that requires a server-side
 * connection to the domain registry (see integrations.ts).
 */

export const ALLOWED_EXTENSIONS = [".sc.ke", ".co.ke", ".com", ".africa", ".org", ".net"] as const;
export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number];

export interface ValidationResult {
  valid: boolean;
  normalised: string;
  extension: AllowedExtension | "";
  error: string | null;
}

/**
 * Normalise a raw domain input.
 * - Trims whitespace
 * - Lowercases
 * - Strips protocol (http://, https://)
 * - Strips leading www.
 * - Strips paths, query strings, and hashes
 */
export function normaliseDomainInput(raw: string): string {
  let value = raw.trim().toLowerCase();
  // Strip protocol
  value = value.replace(/^https?:\/\//, "");
  // Strip www.
  value = value.replace(/^www\./, "");
  // Strip path, query, fragment
  const slashIdx = value.indexOf("/");
  if (slashIdx !== -1) value = value.slice(0, slashIdx);
  const queryIdx = value.indexOf("?");
  if (queryIdx !== -1) value = value.slice(0, queryIdx);
  const hashIdx = value.indexOf("#");
  if (hashIdx !== -1) value = value.slice(0, hashIdx);
  return value;
}

/**
 * Validate a normalised domain string against an explicitly selected extension.
 *
 * Rules (per RFC 5321 / ICANN):
 * - The label (part before the extension) must be 1–63 characters.
 * - Allowed characters: letters (a-z), digits (0-9), hyphens.
 * - No leading or trailing hyphen.
 * - No hyphens in positions 3 and 4 simultaneously (reserved for punycode ACE prefix).
 * - Extension must be in ALLOWED_EXTENSIONS.
 */
export function validateDomain(
  input: string,
  selectedExtension: AllowedExtension
): ValidationResult {
  const normalised = normaliseDomainInput(input);

  if (!normalised) {
    return {
      valid: false,
      normalised: "",
      extension: "",
      error: "Please enter a domain name.",
    };
  }

  // If user typed the full domain with an extension, strip it for label extraction
  let label = normalised;
  // Check if the input already ends with the selected extension and strip it
  if (label.endsWith(selectedExtension)) {
    label = label.slice(0, label.length - selectedExtension.length);
  } else {
    // Check if it ends with any allowed extension and strip that
    const matched = ALLOWED_EXTENSIONS.find((ext) => label.endsWith(ext));
    if (matched) {
      label = label.slice(0, label.length - matched.length);
    }
  }

  // Remove any remaining dots from the label for validation
  // (we only validate the first label; multi-label domains like sub.domain aren't supported here)
  if (label.includes(".")) {
    return {
      valid: false,
      normalised,
      extension: selectedExtension,
      error:
        "Enter just the domain name without subdomains — for example, mybusiness.",
    };
  }

  if (label.length === 0) {
    return {
      valid: false,
      normalised,
      extension: selectedExtension,
      error: "Please enter a domain name.",
    };
  }

  if (label.length > 63) {
    return {
      valid: false,
      normalised,
      extension: selectedExtension,
      error: "The domain name must be 63 characters or fewer.",
    };
  }

  if (!/^[a-z0-9-]+$/.test(label)) {
    return {
      valid: false,
      normalised,
      extension: selectedExtension,
      error:
        "Domain names may only contain letters, numbers, and hyphens.",
    };
  }

  if (label.startsWith("-") || label.endsWith("-")) {
    return {
      valid: false,
      normalised,
      extension: selectedExtension,
      error: "Domain names cannot start or end with a hyphen.",
    };
  }

  // Positions 3 and 4 (0-indexed: 2 and 3) both being hyphens is reserved for punycode
  if (label.length >= 4 && label[2] === "-" && label[3] === "-") {
    return {
      valid: false,
      normalised,
      extension: selectedExtension,
      error:
        "Hyphens in positions 3 and 4 are reserved. Please choose a different name.",
    };
  }

  return {
    valid: true,
    normalised: `${label}${selectedExtension}`,
    extension: selectedExtension,
    error: null,
  };
}
