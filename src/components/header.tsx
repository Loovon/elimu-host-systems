import { Suspense }    from "react";
import { siteConfig } from "@/lib/site-config";
import { whmcsUrl, whmcsRoutes } from "@/lib/integrations";
import { getSession }  from "@/lib/whmcs/session";
import Link            from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { MobileNav }   from "@/components/mobile-nav";

/* ----------------------------------------------------------------
   Wordmark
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
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true" role="img">
        <rect width="36" height="36" rx="8" fill="var(--color-primary)" />
        <text x="7" y="27" fontFamily="Georgia, serif" fontWeight="400" fontSize="22" fill="#FFFFFF">e</text>
        <circle cx="28" cy="27" r="2.5" fill="var(--color-gold)" />
      </svg>
      <span style={{ fontFamily: "var(--font-display)", fontSize: "1.125rem", lineHeight: 1, letterSpacing: "-0.02em" }}>
        <span style={{ fontWeight: 700, color: "var(--color-text)" }}>ElimuHost</span>
        <span style={{ fontWeight: 400, color: "var(--color-muted)", marginLeft: "0.25rem" }}>Systems</span>
      </span>
    </Link>
  );
}

/* ----------------------------------------------------------------
   Announcement bar
   ---------------------------------------------------------------- */
function AnnouncementBar() {
  const { message, link, linkLabel } = siteConfig.announcement;
  if (!message) return null;
  return (
    <div className="announcement-bar" role="banner">
      {message}
      {link && linkLabel && (
        <> <a href={link} style={{ color: "var(--color-gold)", fontWeight: 600 }}>{linkLabel}</a></>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------
   Auth buttons — async server component, reads cookies.
   Must be wrapped in <Suspense> by its parent so it streams
   rather than blocking prerender.
   ---------------------------------------------------------------- */
async function AuthButtons() {
  const session   = await getSession();
  const portalUrl = whmcsUrl(whmcsRoutes.clientArea);

  if (session) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <Link href="/client-area" className="btn btn-ghost btn-sm" style={{ whiteSpace: "nowrap" }}>
          Client Area
        </Link>
      </div>
    );
  }

  if (portalUrl) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <Link href="/login"    className="btn btn-ghost btn-sm"   style={{ whiteSpace: "nowrap" }}>Sign in</Link>
        <Link href="/register" className="btn btn-primary btn-sm" style={{ whiteSpace: "nowrap" }}>Create account</Link>
      </div>
    );
  }

  // WHMCS URL not yet configured — show disabled state
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.25rem" }}>
      <Link href="/register" className="btn btn-primary btn-sm" style={{ whiteSpace: "nowrap" }}>
        Create account
      </Link>
    </div>
  );
}

/* ----------------------------------------------------------------
   Mobile auth buttons — async, reads cookies, wrapped in Suspense
   ---------------------------------------------------------------- */
async function MobileAuthState() {
  const session = await getSession();
  return <MobileNav isSignedIn={session !== null} />;
}

/* ----------------------------------------------------------------
   Auth button fallback — same dimensions, no layout shift
   ---------------------------------------------------------------- */
function AuthFallback() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 140, height: 36 }} aria-hidden="true" />
  );
}

/* ----------------------------------------------------------------
   Main header — sync, static shell; auth bits stream inside Suspense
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
            style={{ display: "flex", alignItems: "center", gap: "0.25rem", flex: 1, justifyContent: "center" }}
            className="hidden-mobile"
          >
            {siteConfig.nav.map((item) => (
              <a key={item.href} href={item.href} className="site-nav-link">
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right cluster */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexShrink: 0 }}>
            <ThemeToggle />
            {/* Desktop: auth buttons stream in; placeholder avoids layout shift */}
            <span className="hidden-mobile">
              <Suspense fallback={<AuthFallback />}>
                <AuthButtons />
              </Suspense>
            </span>
            {/* Mobile: hamburger menu, auth state streams in */}
            <span className="visible-mobile">
              <Suspense fallback={<MobileNav isSignedIn={false} />}>
                <MobileAuthState />
              </Suspense>
            </span>
          </div>
        </div>
      </header>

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
