/**
 * Site-wide configuration for ElimuHost Systems.
 * All contact channels default to empty strings — the UI degrades gracefully.
 * Never add live credentials, phone numbers, or email addresses here.
 */

export const siteConfig = {
  name: "ElimuHost Systems",
  tagline: "A digital home for every school.",
  description:
    "Explore domain registration, web hosting, and professional email solutions for businesses and organisations in Kenya and East Africa.",
  url: "https://hosting.elimutso.ke",

  announcement: {
    // Leave message empty to hide the bar entirely.
    message: "Your online presence starts here.",
    link: "",
    linkLabel: "",
  },

  nav: [
    { label: "For schools", href: "https://hosting.elimutso.ke/#packages" },
    { label: "How it works", href: "https://hosting.elimutso.ke/#how-it-works" },
    { label: "Packages", href: "https://hosting.elimutso.ke/packages" },
    { label: "Other services", href: "https://hosting.elimutso.ke/hosting" },
    { label: "Contact", href: "https://hosting.elimutso.ke/#contact" },
  ],

  /** Contact channels — all empty by default. Populate as services are enabled. */
  contact: {
    email: "",      // e.g. "hello@elimuhost.co.ke"
    phone: "",      // e.g. "+254 700 000 000"
    whatsapp: "",   // e.g. "+254 700 000 000"
    address: "",    // e.g. "Nairobi, Kenya"
  },

  footer: {
    services: [
      { label: "Domain Registration", href: "https://hosting.elimutso.ke/#domains" },
      { label: "Web Hosting", href: "/hosting" },
      { label: "Business Email", href: "https://hosting.elimutso.ke/#email" },
    ],
    company: [
      { label: "About", href: "https://hosting.elimutso.ke/#about" },
      { label: "How It Works", href: "/#how-it-works" },
      { label: "Contact", href: "https://hosting.elimutso.ke/#contact" },
      { label: "Client Area", href: "/client-area" },
    ],
    account: [
      { label: "Sign in", href: "/login" },
      { label: "Create account", href: "/register" },
    ],
    legal: [
      { label: "Privacy Policy (Draft)", href: "/privacy" },
      { label: "Terms of Service (Draft)", href: "/terms" },
    ],
  },

  parentCompany: "Elimu Holdings",
} as const;
