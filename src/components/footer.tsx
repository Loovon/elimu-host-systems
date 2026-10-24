import { siteConfig } from "@/lib/site-config";
import Link from "next/link";

function Wordmark() {
  return (
    <Link
      href="/"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.5rem",
        textDecoration: "none",
      }}
      aria-label="ElimuHost Systems — home"
    >
      <svg width="28" height="28" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect width="36" height="36" rx="8" fill="var(--color-primary)" />
        <text x="7" y="27" fontFamily="Georgia, serif" fontWeight="400" fontSize="22" fill="#FFFFFF">e</text>
        <circle cx="28" cy="27" r="2.5" fill="var(--color-gold)" />
      </svg>
      <span style={{ fontFamily: "var(--font-display)", fontSize: "1rem", lineHeight: 1 }}>
        <span style={{ fontWeight: 700, color: "var(--color-text)" }}>ElimuHost</span>
        <span style={{ fontWeight: 400, color: "var(--color-muted)", marginLeft: "0.2rem" }}>Systems</span>
      </span>
    </Link>
  );
}

export async function Footer() {
  "use cache";
  const year = new Date().getFullYear();

  return (
    <footer
      role="contentinfo"
      style={{
        backgroundColor: "var(--color-surface)",
        borderTop: "1px solid var(--color-border)",
        paddingBlock: "3rem",
      }}
    >
      <div className="container">
        {/* Top row: wordmark + link groups */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr",
            gap: "2.5rem",
            marginBottom: "2.5rem",
          }}
        >
          {/* Brand */}
          <div>
            <Wordmark />
            <p
              style={{
                marginTop: "0.75rem",
                fontSize: "var(--text-sm)",
                color: "var(--color-muted)",
                maxWidth: "30ch",
              }}
            >
              {siteConfig.tagline}
            </p>
          </div>

          {/* Services */}
          <div>
            <p
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                fontSize: "var(--text-sm)",
                color: "var(--color-text)",
                marginBottom: "0.75rem",
              }}
            >
              Services
            </p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {siteConfig.footer.services.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", textDecoration: "none" }}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div>
            <p
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                fontSize: "var(--text-sm)",
                color: "var(--color-text)",
                marginBottom: "0.75rem",
              }}
            >
              Company
            </p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {siteConfig.footer.company.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", textDecoration: "none" }}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Account */}
          <div>
            <p
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                fontSize: "var(--text-sm)",
                color: "var(--color-text)",
                marginBottom: "0.75rem",
              }}
            >
              Account
            </p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {siteConfig.footer.account.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", textDecoration: "none" }}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <p
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                fontSize: "var(--text-sm)",
                color: "var(--color-text)",
                marginBottom: "0.75rem",
              }}
            >
              Legal
            </p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {siteConfig.footer.legal.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", textDecoration: "none" }}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <hr className="divider" />

        {/* Bottom row */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
            paddingTop: "1.5rem",
          }}
        >
          <p
            style={{
              fontSize: "var(--text-sm)",
              color: "var(--color-muted)",
              margin: 0,
            }}
          >
            &copy; {year} ElimuHost Systems. All rights reserved.
          </p>
          <p
            style={{
              fontSize: "var(--text-sm)",
              color: "var(--color-muted)",
              margin: 0,
            }}
          >
            Part of {siteConfig.parentCompany}
          </p>
        </div>
      </div>

      {/* Responsive footer grid */}
      <style>{`
        @media (min-width: 640px) {
          footer > .container > div:first-of-type[style*="grid-template-columns"] {
            grid-template-columns: 2fr 1fr 1fr 1fr 1fr !important;
          }
        }
      `}</style>
    </footer>
  );
}
