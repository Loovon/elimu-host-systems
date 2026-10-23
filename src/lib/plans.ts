/**
 * Hosting plan data for ElimuHost Systems.
 *
 * - priceLabel is intentionally non-specific until pricing is confirmed.
 * - features use general wording with no concrete numbers or specifications.
 * - No "Recommended", "Popular", or "Best value" flags are present.
 * - CTAs link to #contact with a query parameter so the contact form
 *   can pre-select the relevant service.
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
  /**
   * WHMCS product ID for this plan.
   * Leave undefined until the product is created in WHMCS and its ID is confirmed.
   * When set and NEXT_PUBLIC_WHMCS_URL is valid, the CTA links to cart.php?a=add&pid=ID.
   */
  whmcsProductId?: number;
}

export const plans: Plan[] = [
  {
    id: "starter",
    name: "Starter Hosting",
    description: "A straightforward starting point for your first website.",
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
