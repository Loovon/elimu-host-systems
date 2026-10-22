import type { Metadata } from "next";
import { DM_Sans, Inter } from "next/font/google";
import "./globals.css";
import { siteConfig } from "@/lib/site-config";

/* ----------------------------------------------------------------
   Fonts — DM Sans for display/headings, Inter for body
   ---------------------------------------------------------------- */
const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

/* ----------------------------------------------------------------
   Metadata
   ---------------------------------------------------------------- */
export const metadata: Metadata = {
  title: "ElimuHost Systems | Domains, Web Hosting & Business Email",
  description:
    "Explore domain registration, web hosting, and professional email solutions for businesses and organisations in Kenya and East Africa.",
  openGraph: {
    title: "ElimuHost Systems | Domains, Web Hosting & Business Email",
    description:
      "Explore domain registration, web hosting, and professional email solutions for businesses and organisations in Kenya and East Africa.",
    siteName: siteConfig.name,
    locale: "en_KE",
    type: "website",
  },
  // metadataBase is intentionally omitted until a production URL is confirmed.
};

/* ----------------------------------------------------------------
   Theme initialisation script — runs before first paint.
   Reads localStorage, falls back to prefers-color-scheme.
   Prevents flash of wrong theme.
   ---------------------------------------------------------------- */
const themeScript = `
(function () {
  try {
    var stored = localStorage.getItem('theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (stored === 'dark' || (!stored && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (_) {}
})();
`.trim();

/* ----------------------------------------------------------------
   Root layout
   ---------------------------------------------------------------- */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${inter.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        {/* Theme init — must be first script, before any paint */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col" style={{ fontFamily: "var(--font-body)" }}>
        {/* Skip to content — accessibility */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] btn btn-primary btn-sm"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
