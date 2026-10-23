import { siteConfig } from "@/lib/site-config";
import { whmcsUrl, whmcsRoutes } from "@/lib/integrations";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { MobileNav } from "@/components/mobile-nav";

/* ----------------------------------------------------------------
   Wordmark — "ElimuHost" bold + "Systems" lighter, with geometric SVG mark
   ---------------------------------------------------------------- */
function Wordmark() {
  return (
    <Link
      href="/"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.625rem",
        textDecoration: "none",
        flexShrink: 0,
      }}
      aria-label="ElimuHost Systems — home"
    >
      {/* Geometric mark — green square with rounded corners, white "e." */}
      <svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        role="img"
      >
        <rect width="36" height="36" rx="8" fill="var(--color-primary)" />
        {/* lowercase e */}
        <text
          x="7"
          y="27"
          fontFamily="Georgia, serif"
          fontWeight="400"
          fontSize="22"
          fill="#FFFFFF"
        >
          e
        </text>
        {/* dot */}
        <circle cx="28" cy="27" r="2.5" fill="var(--color-gold)" />
      </svg>

      <span
        style={{
          fontFamily: "var(--font-display)",
          fontSize: "1.125rem",
          lineHeight: 1,
          letterSpacing: "-0.02em",
        }}
      >
        <span style={{ fontWeight: 700, color: "var(--color-text)" }}>ElimuHost</span>
        <span
          style={{
            fontWeight: 400,
            color: "var(--color-muted)",
            marginLeft: "0.25rem",
          }}
        >
          Systems
        </span>
      </span>
    </Link>
  );
}

/* ----------------------------------------------------------------
   Announcement bar — renders nothing when message is empty
   ---------------------------------------------------------------- */
function AnnouncementBar() {
  const { message, link, linkLabel } = siteConfig.announcement;
  if (!message) return null;
  return (
    <div className="announcement-bar" role="banner">
      {message}
      {link && linkLabel && (
        <>
          {" "}
          <a
            href={link}
            style={{ color: "var(--color-gold)", fontWeight: 600 }}
          >
            {linkLabel}
          </a>
        </>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------
   Portal / account buttons — driven by whmcsUrl()
   ---------------------------------------------------------------- */
function PortalButton() {
  const portalUrl  = whmcsUrl(whmcsRoutes.clientArea);
  const registerUrl = whmcsUrl(whmcsRoutes.register);

  if (portalUrl) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        {registerUrl && (
          <a
            href={registerUrl}
            className="btn btn-ghost btn-sm"
            style={{ whiteSpace: "nowrap" }}
          >
            Create account
          </a>
        )}
        <a href={portalUrl} className="btn btn-primary btn-sm" style={{ whiteSpace: "nowrap" }}>
          Customer Portal
        </a>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.25rem" }}>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        aria-disabled="true"
        disabled
        title="Portal opening soon"
      >
        Customer Portal
      </button>
      <span
        style={{
          fontSize: "0.6875rem",
          color: "var(--color-muted)",
          whiteSpace: "nowrap",
          lineHeight: 1,
        }}
      >
        Portal opening soon
      </span>
    </div>
  );
}

/* ----------------------------------------------------------------
   Main header
   ---------------------------------------------------------------- */
export function Header() {
  return (
    <>
      <AnnouncementBar />
      <header className="site-header" role="banner">
        <div className="container">
          <Wordmark />

          {/* Desktop navigation */}
          <nav
            aria-label="Main navigation"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.25rem",
              flex: 1,
              justifyContent: "center",
            }}
            className="hidden-mobile"
          >
            {siteConfig.nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="site-nav-link"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right cluster */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexShrink: 0 }}>
            <ThemeToggle />
            <span className="hidden-mobile">
              <PortalButton />
            </span>
            <span className="visible-mobile">
              <MobileNav />
            </span>
          </div>
        </div>
      </header>

      {/* Responsive visibility helpers and nav hover styles */}
      <style>{`
        .hidden-mobile { display: none !important; }
        .visible-mobile { display: flex !important; }
        @media (min-width: 768px) {
          .hidden-mobile { display: flex !important; }
          .visible-mobile { display: none !important; }
        }
        .site-nav-link {
          padding: 0.375rem 0.625rem;
          font-size: var(--text-sm);
          font-family: var(--font-display);
          font-weight: 500;
          color: var(--color-text);
          text-decoration: none;
          border-radius: var(--radius-sm);
          transition: color 150ms ease-out, background-color 150ms ease-out;
          white-space: nowrap;
        }
        .site-nav-link:hover {
          color: var(--color-primary);
          background-color: var(--color-border);
        }
      `}</style>
    </>
  );
}
