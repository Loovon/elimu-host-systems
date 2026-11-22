"use client";

import { useActionState, useId, useState } from "react";
import {
  domainCheckoutAction,
  type DomainCheckoutState,
} from "@/app/actions/domain-checkout";
import type { AllowedExtension } from "@/lib/domain-validation";

interface ContactInfo {
  name:    string;
  email:   string;
  street:  string;
  city:    string;
  country: string;
}

interface Props {
  domain:             string;
  extension:          AllowedExtension;
  periodYears:        number;
  formattedPrice:     string;
  registryFee:        number;
  isPassThrough:      boolean;
  isAuthenticated:    boolean;
  contact:            ContactInfo | null;
  defaultNameservers: [string, string, string];
}

const initial: DomainCheckoutState = { errors: {}, general: null };

type Step = "domain" | "customer" | "nameservers" | "review";

export function DomainCheckoutForm({
  domain,
  extension,
  periodYears,
  formattedPrice,
  registryFee,
  isPassThrough,
  isAuthenticated,
  contact,
  defaultNameservers,
}: Props) {
  const [state, action, pending] = useActionState(
    domainCheckoutAction,
    initial
  );

  const [step, setStep] = useState<Step>(
    isAuthenticated ? "domain" : "customer"
  );

  // Contact state — editable, pre-filled from WHMCS account
  const [contactName,    setContactName]    = useState(contact?.name    ?? "");
  const [contactEmail,   setContactEmail]   = useState(contact?.email   ?? "");
  const [contactStreet,  setContactStreet]  = useState(contact?.street  ?? "");
  const [contactCity,    setContactCity]    = useState(contact?.city    ?? "");
  const [contactCountry, setContactCountry] = useState(contact?.country ?? "KE");

  const [ns1, setNs1] = useState(defaultNameservers[0]);
  const [ns2, setNs2] = useState(defaultNameservers[1]);
  const [ns3, setNs3] = useState(defaultNameservers[2]);

  const ns1Id = useId();
  const ns2Id = useId();
  const ns3Id = useId();

  const steps: Step[] = ["domain", "customer", "nameservers", "review"];
  const stepIndex = steps.indexOf(step);

  function goTo(s: Step) {
    // Only allow navigating back or to already-reachable steps
    if (steps.indexOf(s) <= stepIndex) setStep(s);
  }

  function next() {
    const nextIdx = stepIndex + 1;
    if (nextIdx < steps.length) setStep(steps[nextIdx]);
  }

  const hasError = (field: string) => !!state.errors[field];
  const errorMsg = (field: string) => state.errors[field];

  return (
    <form action={action} noValidate>
      {/* Hidden fields — always submitted; server re-validates all */}
      <input type="hidden" name="domain"          value={domain}         />
      <input type="hidden" name="extension"       value={extension}      />
      <input type="hidden" name="period"          value={periodYears}    />
      <input type="hidden" name="ns1"             value={ns1}            />
      <input type="hidden" name="ns2"             value={ns2}            />
      <input type="hidden" name="ns3"             value={ns3}            />
      {/* Contact fields — synced from state, validated server-side */}
      <input type="hidden" name="contact_name"    value={contactName}    />
      <input type="hidden" name="contact_email"   value={contactEmail}   />
      <input type="hidden" name="contact_street"  value={contactStreet}  />
      <input type="hidden" name="contact_city"    value={contactCity}    />
      <input type="hidden" name="contact_country" value={contactCountry} />

      {/* General server error */}
      {state.general && (
        <div
          role="alert"
          style={{
            marginBottom: "1.25rem",
            padding: "0.875rem 1rem",
            borderRadius: "var(--radius-sm)",
            border: "1px solid #C0392B",
            backgroundColor: "rgba(192,57,43,0.06)",
            fontSize: "var(--text-sm)",
            color: "#C0392B",
          }}
        >
          {state.general}
        </div>
      )}

      {/* ── STEP 1: Domain ───────────────────────────────────────────── */}
      {step === "domain" && (
        <StepCard
          title="Your domain"
          subtitle="Confirm the domain and registration period."
        >
          <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "0.5rem 1.5rem", fontSize: "var(--text-sm)" }}>
            <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Domain</dt>
            <dd style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 700 }}>{domain}</dd>

            <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Period</dt>
            <dd style={{ margin: 0 }}>{periodYears} {periodYears === 1 ? "year" : "years"}</dd>

            <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Price</dt>
            <dd style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "var(--text-xl)", color: "var(--color-text)" }}>
              {formattedPrice}
            </dd>
          </dl>

          {hasError("domain") && (
            <p className="form-error" role="alert">{errorMsg("domain")}</p>
          )}

          <div style={{ marginTop: "1.5rem", display: "flex", gap: "0.75rem" }}>
            <a href={`/#domains`} className="btn btn-ghost btn-sm">
              ← Change domain
            </a>
            <button
              type="button"
              className="btn btn-primary"
              onClick={next}
              disabled={!isAuthenticated}
            >
              {isAuthenticated ? "Continue" : "Sign in to continue"}
            </button>
          </div>
        </StepCard>
      )}

      {/* ── STEP 2: Customer details ─────────────────────────────────── */}
      {step === "customer" && (
        <StepCard
          title="Your details"
          subtitle={
            isAuthenticated
              ? "These details will be used for your domain registration. Edit if needed."
              : "You need an account to register a domain."
          }
          onBack={() => goTo("domain")}
        >
          {isAuthenticated ? (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
                <ContactField
                  label="Full name"
                  name="contact_name_edit"
                  value={contactName}
                  onChange={setContactName}
                  error={errorMsg("contact_name")}
                  required
                  autoComplete="name"
                />
                <ContactField
                  label="Email address"
                  name="contact_email_edit"
                  type="email"
                  value={contactEmail}
                  onChange={setContactEmail}
                  error={errorMsg("contact_email")}
                  required
                  autoComplete="email"
                />
                <ContactField
                  label="Street address"
                  name="contact_street_edit"
                  value={contactStreet}
                  onChange={setContactStreet}
                  error={errorMsg("contact_street")}
                  required
                  autoComplete="street-address"
                />
                <ContactField
                  label="City / Town"
                  name="contact_city_edit"
                  value={contactCity}
                  onChange={setContactCity}
                  error={errorMsg("contact_city")}
                  required
                  autoComplete="address-level2"
                />
                <div>
                  <label className="form-label">
                    Country <span className="required-mark" aria-hidden="true">*</span>
                  </label>
                  <select
                    className="form-select"
                    value={contactCountry}
                    onChange={(e) => setContactCountry(e.target.value)}
                    autoComplete="country"
                  >
                    <option value="KE">Kenya</option>
                    <option value="UG">Uganda</option>
                    <option value="TZ">Tanzania</option>
                    <option value="RW">Rwanda</option>
                    <option value="ET">Ethiopia</option>
                    <option value="ZA">South Africa</option>
                    <option value="GB">United Kingdom</option>
                    <option value="US">United States</option>
                    <option value="OTHER">Other</option>
                  </select>
                  {errorMsg("contact_country") && (
                    <p className="form-error">{errorMsg("contact_country")}</p>
                  )}
                </div>
              </div>

              <p
                style={{
                  fontSize: "var(--text-xs)",
                  color: "var(--color-muted)",
                  marginTop: "0.75rem",
                  marginBottom: 0,
                }}
              >
                These details are used for the domain registration record only.
                To update your billing account, visit the{" "}
                <a href="/client-area">Client Area</a>.
              </p>

              <div style={{ marginTop: "1.5rem" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={next}
                  disabled={
                    !contactName.trim() ||
                    !contactEmail.trim() ||
                    !contactStreet.trim() ||
                    !contactCity.trim() ||
                    !contactCountry.trim()
                  }
                >
                  Continue
                </button>
              </div>
            </>
          ) : (
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <a
                href={`/login?next=${encodeURIComponent(
                  `/domain-checkout?domain=${encodeURIComponent(domain)}&period=${periodYears}`
                )}`}
                className="btn btn-primary"
              >
                Sign in
              </a>
              <a
                href={`/register?next=${encodeURIComponent(
                  `/domain-checkout?domain=${encodeURIComponent(domain)}&period=${periodYears}`
                )}`}
                className="btn btn-secondary"
              >
                Create account
              </a>
            </div>
          )}
        </StepCard>
      )}

      {/* ── STEP 3: Nameservers ──────────────────────────────────────── */}
      {step === "nameservers" && (
        <StepCard
          title="Nameservers"
          subtitle="These nameservers will be set when your domain is registered."
          onBack={() => goTo("customer")}
        >
          <p
            style={{
              fontSize: "var(--text-sm)",
              color: "var(--color-muted)",
              marginBottom: "1.25rem",
            }}
          >
            The default ElimuHost nameservers are pre-filled. You can update nameservers
            at any time through the client area after registration.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
            <NsField
              id={ns1Id}
              label="Nameserver 1"
              value={ns1}
              onChange={setNs1}
              error={errorMsg("ns1")}
              required
            />
            <NsField
              id={ns2Id}
              label="Nameserver 2"
              value={ns2}
              onChange={setNs2}
              error={errorMsg("ns2")}
              required
            />
            <NsField
              id={ns3Id}
              label="Nameserver 3 (optional)"
              value={ns3}
              onChange={setNs3}
              error={errorMsg("ns3")}
            />
          </div>

          <div style={{ marginTop: "1.5rem" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={next}
            >
              Continue
            </button>
          </div>
        </StepCard>
      )}

      {/* ── STEP 4: Review + payment ─────────────────────────────────── */}
      {step === "review" && (
        <StepCard
          title="Review your order"
          subtitle="Please review the details before proceeding to payment."
          onBack={() => goTo("nameservers")}
        >
          <div className="card" style={{ marginBottom: "1.5rem", padding: "1rem 1.25rem" }}>
            <p style={{ fontFamily: "var(--font-display)", fontWeight: 700, marginBottom: "0.75rem" }}>
              Order summary
            </p>
            <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "0.5rem 1.5rem", fontSize: "var(--text-sm)" }}>
              <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Domain</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{domain}</dd>

              <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Period</dt>
              <dd style={{ margin: 0 }}>{periodYears} {periodYears === 1 ? "year" : "years"}</dd>

              {!isPassThrough && (
                <>
                  <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Registry fee</dt>
                  <dd style={{ margin: 0 }}>
                    KES {registryFee.toFixed(2)}
                  </dd>
                </>
              )}

              <dt style={{ color: "var(--color-muted)", fontWeight: 600, borderTop: "1px solid var(--color-border)", paddingTop: "0.5rem" }}>Total</dt>
              <dd style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "var(--text-xl)", borderTop: "1px solid var(--color-border)", paddingTop: "0.5rem" }}>
                {formattedPrice}
              </dd>
            </dl>
          </div>

          <div className="card" style={{ marginBottom: "1.5rem", padding: "1rem 1.25rem" }}>
            <p style={{ fontFamily: "var(--font-display)", fontWeight: 700, marginBottom: "0.5rem" }}>Registration contact</p>
            <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "0.375rem 1.25rem", fontSize: "var(--text-sm)" }}>
              <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Name</dt>
              <dd style={{ margin: 0 }}>{contactName || <em style={{ color: "var(--color-muted)" }}>Not set</em>}</dd>
              <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Email</dt>
              <dd style={{ margin: 0 }}>{contactEmail || <em style={{ color: "var(--color-muted)" }}>Not set</em>}</dd>
              <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Address</dt>
              <dd style={{ margin: 0 }}>{[contactStreet, contactCity, contactCountry].filter(Boolean).join(", ") || <em style={{ color: "var(--color-muted)" }}>Not set</em>}</dd>
            </dl>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ marginTop: "0.75rem" }}
              onClick={() => goTo("customer")}
            >
              Edit contact details
            </button>
          </div>

          <div className="card" style={{ marginBottom: "1.5rem", padding: "1rem 1.25rem" }}>
            <p style={{ fontFamily: "var(--font-display)", fontWeight: 700, marginBottom: "0.5rem" }}>Nameservers</p>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "var(--text-sm)" }}>
              {[ns1, ns2, ns3].filter(Boolean).map((ns) => (
                <li key={ns} style={{ color: "var(--color-muted)" }}>{ns}</li>
              ))}
            </ul>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ marginTop: "0.75rem" }}
              onClick={() => goTo("nameservers")}
            >
              Edit nameservers
            </button>
          </div>

          <div className="card" style={{ marginBottom: "1.5rem", padding: "1rem 1.25rem" }}>
            <p style={{ fontFamily: "var(--font-display)", fontWeight: 700, marginBottom: "0.5rem" }}>
              Secure payment with Paystack
            </p>
            <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: "0.75rem" }}>
              M-PESA and card payments are accepted.
              You will be redirected to Paystack to complete your payment.
            </p>
            <p style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)", marginBottom: 0 }}>
              Your domain registration will only proceed after your payment has been
              independently verified. We do not mark a domain as registered
              until the registry confirms it.
            </p>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={pending || !isAuthenticated}
            aria-disabled={pending || !isAuthenticated}
            style={{ width: "100%" }}
          >
            {pending
              ? "Preparing your payment…"
              : `Continue to payment — ${formattedPrice}`}
          </button>

          {!isAuthenticated && (
            <p
              role="alert"
              style={{ marginTop: "0.75rem", fontSize: "var(--text-sm)", color: "#C0392B" }}
            >
              You must be signed in to complete registration.
            </p>
          )}
        </StepCard>
      )}
    </form>
  );
}

// ---------------------------------------------------------------------------
// Step card wrapper
// ---------------------------------------------------------------------------

function StepCard({
  title,
  subtitle,
  children,
  onBack,
}: {
  title:    string;
  subtitle: string;
  children: React.ReactNode;
  onBack?:  () => void;
}) {
  return (
    <div className="card">
      {onBack && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ marginBottom: "1rem" }}
          onClick={onBack}
        >
          ← Back
        </button>
      )}
      <h2 style={{ marginBottom: "0.25rem", fontSize: "var(--text-xl)" }}>
        {title}
      </h2>
      <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)", marginBottom: "1.5rem" }}>
        {subtitle}
      </p>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Contact field (editable, syncs to hidden input via state)
// ---------------------------------------------------------------------------

function ContactField({
  label,
  name,
  type = "text",
  value,
  onChange,
  error,
  required,
  autoComplete,
}: {
  label:         string;
  name:          string;
  type?:         string;
  value:         string;
  onChange:      (v: string) => void;
  error?:        string;
  required?:     boolean;
  autoComplete?: string;
}) {
  const id = `cf-${name}`;
  return (
    <div>
      <label htmlFor={id} className="form-label">
        {label}
        {required && <span className="required-mark" aria-hidden="true"> *</span>}
      </label>
      <input
        id={id}
        type={type}
        className="form-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        aria-required={required ? "true" : undefined}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
      />
      {error && <p id={`${id}-err`} className="form-error">{error}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Nameserver field
// ---------------------------------------------------------------------------

function NsField({
  id,
  label,
  value,
  onChange,
  error,
  required,
}: {
  id:       string;
  label:    string;
  value:    string;
  onChange: (v: string) => void;
  error?:   string;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="form-label">
        {label}
        {required && <span className="required-mark" aria-hidden="true"> *</span>}
      </label>
      <input
        id={id}
        type="text"
        className="form-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoCapitalize="none"
        spellCheck={false}
        autoComplete="off"
        aria-required={required ? "true" : undefined}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-err` : undefined}
      />
      {error && (
        <p id={`${id}-err`} className="form-error">{error}</p>
      )}
    </div>
  );
}
