
/**
 * Hosting plan data for ElimuHost Systems.
 *
 * WHMCS product IDs have been confirmed:
 * Starter Hosting: 1
 * Business Hosting: 2
 * WordPress Hosting: 3
 *
 * Prices are retrieved from WHMCS.
 * Static descriptions and features remain as fallbacks.
 */

export interface Plan {
  id: string;
  name: string;
  description: string;
  features: string[];
  priceLabel: string;
  cta: {
    label: string;
    href: string;
  };
  /** Confirmed WHMCS product ID */
  whmcsProductId?: number;
}

export const plans: Plan[] = [
  {
    id: "starter",
    name: "Starter Hosting",
    description: "A straightforward starting point for your first website.",
    whmcsProductId: 1,
    features: [
      "Suitable for a first business website",
      "Connect your own domain",
      "Standard bandwidth and storage",
      "One-click application installer",
      "Control panel access",
      "Email accounts for your domain",
    ],
    priceLabel: "Pricing to be confirmed",
    cta: {
      label: "Ask About Starter Hosting",
      href: "#contact?service=starter-hosting",
    },
  },
  {
    id: "business",
    name: "Business Hosting",
    description: "More room to grow, for established sites with regular traffic.",
    whmcsProductId: 2,
    features: [
      "Suited to a growing business website",
      "Greater bandwidth and storage allowance",
      "Multiple domains on one account",
      "Priority support queue",
      "Daily automated backups",
      "Email accounts for your domain",
    ],
    priceLabel: "Pricing to be confirmed",
    cta: {
      label: "Ask About Business Hosting",
      href: "#contact?service=business-hosting",
    },
  },
  {
    id: "wordpress",
    name: "WordPress Hosting",
    description: "Configured for WordPress from the start.",
    whmcsProductId: 3,
    features: [
      "Optimised server environment for WordPress",
      "Pre-installed WordPress",
      "Automatic WordPress core updates",
      "Staging environment for testing changes",
      "Daily automated backups",
      "Email accounts for your domain",
    ],
    priceLabel: "Pricing to be confirmed",
    cta: {
      label: "Ask About WordPress Hosting",
      href: "#contact?service=wordpress-hosting",
    },
  },
];
