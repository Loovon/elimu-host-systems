"use client";

import { useActionState, useId } from "react";
import { loginAction, type LoginState } from "@/app/actions/auth";

const initial: LoginState = { errors: [], general: null, twoFactorNeeded: false };

function field(errors: LoginState["errors"], name: string) {
  return errors.find((e) => e.field === name)?.message;
}

export function LoginForm({ whmcsLoginUrl, next }: { whmcsLoginUrl: string | null; next?: string }) {
  const [state, action, pending] = useActionState(loginAction, initial);

  const emailId    = useId();
  const passwordId = useId();

  // 2FA — show redirect message and a direct WHMCS link
  if (state.twoFactorNeeded) {
    return (
      <div role="status" aria-live="polite" className="card" style={{ padding: "1.5rem" }}>
        <p style={{ fontFamily: "var(--font-display)", fontWeight: 600, marginBottom: "0.5rem" }}>
          Two-factor authentication required
        </p>
        <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)", marginBottom: "1rem" }}>
          Your account has two-factor authentication enabled. Please sign in directly through the secure customer portal to complete verification.
        </p>
        {whmcsLoginUrl ? (
          <a href={whmcsLoginUrl} className="btn btn-primary btn-sm">
            Go to Customer Portal
          </a>
        ) : (
          <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
            Please contact support for help signing in.
          </p>
        )}
      </div>
    );
  }

  return (
    <form action={action} noValidate>
      <input type="hidden" name="next" value={next || ""} />
      {state.general && (
        <div role="alert" style={{ marginBottom: "1.25rem", padding: "0.875rem 1rem", borderRadius: "var(--radius-sm)", border: "1px solid #C0392B", backgroundColor: "rgba(192,57,43,0.06)", fontSize: "var(--text-sm)", color: "#C0392B" }}>
          {state.general}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div>
          <label htmlFor={emailId} className="form-label">
            Email address <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id={emailId} name="email" type="email"
            className="form-input" autoComplete="email"
            aria-required="true"
            aria-invalid={field(state.errors, "email") ? "true" : undefined}
            aria-describedby={field(state.errors, "email") ? `${emailId}-err` : undefined}
          />
          {field(state.errors, "email") && (
            <p id={`${emailId}-err`} className="form-error">{field(state.errors, "email")}</p>
          )}
        </div>

        <div>
          <label htmlFor={passwordId} className="form-label">
            Password <span className="required-mark" aria-hidden="true">*</span>
          </label>
          <input
            id={passwordId} name="password" type="password"
            className="form-input" autoComplete="current-password"
            aria-required="true"
            aria-invalid={field(state.errors, "password") ? "true" : undefined}
            aria-describedby={field(state.errors, "password") ? `${passwordId}-err` : undefined}
          />
          {field(state.errors, "password") && (
            <p id={`${passwordId}-err`} className="form-error">{field(state.errors, "password")}</p>
          )}
        </div>

        <button type="submit" className="btn btn-primary" disabled={pending} aria-disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>

        {whmcsLoginUrl && (
          <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: 0, marginTop: "0.25rem" }}>
            Prefer to sign in via the customer portal?{" "}
            <a href={whmcsLoginUrl}>Sign in at Customer Portal</a>
          </p>
        )}
      </div>
    </form>
  );
}
