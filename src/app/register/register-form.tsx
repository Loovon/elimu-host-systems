"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { registerAction, type RegisterState } from "@/app/actions/auth";

const initial: RegisterState = { errors: [], general: null };

function field(errors: RegisterState["errors"], name: string) {
  return errors.find((e) => e.field === name)?.message;
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(registerAction, initial);
  const [showError, setShowError] = useState(false);
  useEffect(() => { if (state.general) setShowError(true); }, [state]);

  const ids = {
    firstname:   useId(),
    lastname:    useId(),
    email:       useId(),
    phonenumber: useId(),
    address1:    useId(),
    city:        useId(),
    state:       useId(),
    postcode:    useId(),
    country:     useId(),
    password:    useId(),
    confirm:     useId(),
  };

  return (
    <form action={action} noValidate>
      <input type="hidden" name="next" value={next || ""} />
      {state.general && showError && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="registration-error-title"
          style={{ position: "fixed", inset: 0, zIndex: 1000, display: "grid", placeItems: "center", padding: "1rem", background: "rgba(0,0,0,0.55)" }}>
          <div style={{ width: "100%", maxWidth: 440, padding: "1.5rem", borderRadius: "var(--radius-md)", background: "var(--color-bg)", boxShadow: "0 18px 60px rgba(0,0,0,0.25)" }}>
            <h2 id="registration-error-title" style={{ marginTop: 0 }}>We couldn't create your account</h2>
            <p role="alert" style={{ color: "var(--color-muted)" }}>{state.general}</p>
            <button type="button" className="btn btn-primary" onClick={() => setShowError(false)}>Close</button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {/* Name row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <Field id={ids.firstname} name="firstname" label="First name (optional)" autoComplete="given-name" error={field(state.errors, "firstname")} />
          <Field id={ids.lastname}  name="lastname"  label="Last name (optional)" autoComplete="family-name" error={field(state.errors, "lastname")} />
        </div>

        <Field id={ids.email}       name="email"       label="Email address" required type="email" autoComplete="email"     error={field(state.errors, "email")} />
        <Field id={ids.phonenumber} name="phonenumber" label="Phone number (optional)" type="tel"   autoComplete="tel"       error={field(state.errors, "phonenumber")} />
        <Field id={ids.address1}    name="address1"    label="Street address (optional)"             autoComplete="address-line1" error={field(state.errors, "address1")} />

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <Field id={ids.city}  name="city"  label="City / Town (optional)" autoComplete="address-level2" error={field(state.errors, "city")} />
          <Field id={ids.state} name="state" label="County / State (optional)" autoComplete="address-level1" error={field(state.errors, "state")} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <Field id={ids.postcode} name="postcode" label="Postcode (optional)" autoComplete="postal-code" error={field(state.errors, "postcode")} />
          <div>
            <label htmlFor={ids.country} className="form-label">
              Country (optional)
            </label>
            <select id={ids.country} name="country" className="form-select" defaultValue="" autoComplete="country">
              <option value="">Choose later</option>
              <option value="KE">Kenya</option>
              <option value="UG">Uganda</option>
              <option value="TZ">Tanzania</option>
              <option value="RW">Rwanda</option>
              <option value="ET">Ethiopia</option>
              <option value="ZA">South Africa</option>
              <option value="GB">United Kingdom</option>
              <option value="US">United States</option>
              <option value="other">Other</option>
            </select>
            {field(state.errors, "country") && (
              <p className="form-error">{field(state.errors, "country")}</p>
            )}
          </div>
        </div>

        <Field id={ids.password} name="password" label="Password" required type="password" autoComplete="new-password" error={field(state.errors, "password")}
          hint="At least 8 characters." />
        <Field id={ids.confirm}  name="confirm"  label="Confirm password" required type="password" autoComplete="new-password" error={field(state.errors, "confirm")} />

        {/* Honeypot — CSS-hidden, no label, no aria */}
        <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: "1px", height: "1px", overflow: "hidden" }}>
          <input name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>

        <p style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)", marginBottom: 0 }}>
          Only email address and password are required now. You can add your other details when you pay for a package or register a domain.
        </p>

        <button type="submit" className="btn btn-primary" disabled={pending} aria-disabled={pending} style={{ alignSelf: "flex-start" }}>
          {pending ? "Creating account…" : "Create account"}
        </button>
      </div>
    </form>
  );
}

// --------------------------------------------------------------------------
// Reusable field
// --------------------------------------------------------------------------

interface FieldProps {
  id:           string;
  name:         string;
  label:        string;
  required?:    boolean;
  type?:        string;
  autoComplete?: string;
  error?:       string;
  hint?:        string;
}

function Field({ id, name, label, required, type = "text", autoComplete, error, hint }: FieldProps) {
  const hintId  = `${id}-hint`;
  const errId   = `${id}-err`;
  const described = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      <label htmlFor={id} className="form-label">
        {label}
        {required && <span className="required-mark" aria-hidden="true"> *</span>}
      </label>
      {hint && <p id={hintId} style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)", marginBottom: "0.25rem" }}>{hint}</p>}
      <input
        id={id} name={name} type={type}
        className="form-input"
        autoComplete={autoComplete}
        aria-required={required ? "true" : undefined}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={described}
      />
      {error && <p id={errId} className="form-error">{error}</p>}
    </div>
  );
}
