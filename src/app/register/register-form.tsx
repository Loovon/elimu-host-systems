"use client";

import { useActionState, useId } from "react";
import { registerAction, type RegisterState } from "@/app/actions/auth";

const initial: RegisterState = { errors: [], general: null };

function field(errors: RegisterState["errors"], name: string) {
  return errors.find((e) => e.field === name)?.message;
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(registerAction, initial);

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
      {/* General server error */}
      {state.general && (
        <div role="alert" style={{ marginBottom: "1.25rem", padding: "0.875rem 1rem", borderRadius: "var(--radius-sm)", border: "1px solid #C0392B", backgroundColor: "rgba(192,57,43,0.06)", fontSize: "var(--text-sm)", color: "#C0392B" }}>
          {state.general}
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {/* Name row */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <Field id={ids.firstname} name="firstname" label="First name" required autoComplete="given-name" error={field(state.errors, "firstname")} />
          <Field id={ids.lastname}  name="lastname"  label="Last name"  required autoComplete="family-name" error={field(state.errors, "lastname")} />
        </div>

        <Field id={ids.email}       name="email"       label="Email address" required type="email" autoComplete="email"     error={field(state.errors, "email")} />
        <Field id={ids.phonenumber} name="phonenumber" label="Phone number"  required type="tel"   autoComplete="tel"       error={field(state.errors, "phonenumber")} />
        <Field id={ids.address1}    name="address1"    label="Street address" required             autoComplete="address-line1" error={field(state.errors, "address1")} />

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <Field id={ids.city}  name="city"  label="City / Town"      required autoComplete="address-level2" error={field(state.errors, "city")} />
          <Field id={ids.state} name="state" label="County / State"   required autoComplete="address-level1" error={field(state.errors, "state")} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <Field id={ids.postcode} name="postcode" label="Postcode (optional)" autoComplete="postal-code" error={field(state.errors, "postcode")} />
          <div>
            <label htmlFor={ids.country} className="form-label">
              Country <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <select id={ids.country} name="country" className="form-select" defaultValue="KE" autoComplete="country">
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
          Fields marked <span aria-hidden="true" style={{ color: "#C0392B", fontWeight: 700 }}>*</span> are required.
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
