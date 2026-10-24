"use client";

import { useEffect, useRef, useState } from "react";
import { siteConfig } from "@/lib/site-config";
import { whmcsUrl, whmcsRoutes } from "@/lib/integrations";

export function MobileNav({ isSignedIn = false }: { isSignedIn?: boolean }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuId = "mobile-nav-menu";

  // Close on Escape
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && open) {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Close on hash change (link click)
  useEffect(() => {
    function onHashChange() {
      if (open) setOpen(false);
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [open]);

  // Move focus into menu on open
  useEffect(() => {
    if (open) {
      const first = menuRef.current?.querySelector<HTMLElement>("a, button");
      first?.focus();
    }
  }, [open]);

  // Prevent body scroll when open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  function close() {
    setOpen(false);
    toggleRef.current?.focus();
  }

  const portalUrl = whmcsUrl(whmcsRoutes.clientArea);

  return (
    <>
      {/* Hamburger toggle */}
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        onClick={() => setOpen((v) => !v)}
        className="btn btn-ghost btn-sm"
        style={{
          width: 44,
          height: 44,
          padding: 0,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <line x1="4" y1="4" x2="18" y2="18" />
            <line x1="18" y1="4" x2="4" y2="18" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <line x1="3" y1="6" x2="19" y2="6" />
            <line x1="3" y1="11" x2="19" y2="11" />
            <line x1="3" y1="16" x2="19" y2="16" />
          </svg>
        )}
      </button>

      {/* Backdrop */}
      {open && (
        <div
          onClick={close}
          aria-hidden="true"
          style={{
            position: "fixed",
            inset: 0,
            top: 68,
            backgroundColor: "rgba(0,0,0,0.4)",
            zIndex: 40,
          }}
        />
      )}

      {/* Menu panel */}
      <div
        id={menuId}
        ref={menuRef}
        role="dialog"
        aria-label="Navigation menu"
        aria-modal="true"
        hidden={!open}
        style={{
          position: "fixed",
          top: 68,
          left: 0,
          right: 0,
          zIndex: 50,
          backgroundColor: "var(--color-surface)",
          borderBottom: "1px solid var(--color-border)",
          padding: "1rem 1.5rem 1.5rem",
          display: open ? "flex" : "none",
          flexDirection: "column",
          gap: "0.25rem",
        }}
      >
        <nav aria-label="Mobile navigation">
          {siteConfig.nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={close}
              style={{
                display: "block",
                padding: "0.75rem 0.5rem",
                fontSize: "1.125rem",
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                color: "var(--color-text)",
                textDecoration: "none",
                borderBottom: "1px solid var(--color-border)",
                minHeight: 44,
              }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div style={{ marginTop: "1rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {isSignedIn ? (
            <a
              href="/client-area"
              className="btn btn-primary"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={close}
            >
              Client Area
            </a>
          ) : portalUrl ? (
            <>
              <a
                href="/register"
                className="btn btn-primary"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={close}
              >
                Create account
              </a>
              <a
                href="/login"
                className="btn btn-ghost"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={close}
              >
                Sign in
              </a>
            </>
          ) : (
            <div>
              <button
                type="button"
                className="btn btn-primary"
                aria-disabled="true"
                disabled
                style={{ width: "100%", justifyContent: "center" }}
              >
                Customer Portal
              </button>
              <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginTop: "0.375rem", textAlign: "center" }}>
                Portal opening soon
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
