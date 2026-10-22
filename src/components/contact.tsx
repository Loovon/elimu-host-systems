"use client";

import { useId, useRef, useState } from "react";
import { siteConfig } from "@/lib/site-config";

interface FormValues {
  name: string;
  email: string;
  service: string;
  message: string;
}

interface FormErrors {
  name?: string;
  email?: string;
  message?: string;
}

const SERVICE_OPTIONS = [
  { value: "", label: "Select a service (optional)" },
  { value: "domain-registration", label: "Domain Registration" },
  { value: "starter-hosting", label: "Starter Hosting" },
  { value: "business-hosting", label: "Business Hosting" },
  { value: "wordpress-hosting", label: "WordPress Hosting" },
  { value: "business-email", label: "Business Email" },
  { value: "other", label: "General enquiry" },
];

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (!values.name.trim()) {
    errors.name = "Your name is required.";
  }
  if (!values.email.trim()) {
    errors.email = "Your email address is required.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = "Please enter a valid email address.";
  }
  if (!values.message.trim()) {
    errors.message = "A message is required.";
  } else if (values.message.trim().length < 10) {
    errors.message = "Please write a brief message of at least 10 characters.";
  }
  return errors;
}

/* ----------------------------------------------------------------
   Contact channels — rendered only if configured
   ---------------------------------------------------------------- */
function ContactChannels() {
  const { email, phone, whatsapp, address } = siteConfig.contact;
  const hasAny = email || phone || whatsapp || address;

  if (!hasAny) {
    return (
      <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)" }}>
        The form on the right is the current way to get in touch. We will
        respond as soon as contact channels are configured.
      </p>
    );
  }

  return (
    <ul
      style={{
        listStyle: "none",
        padding: 0,
        margin: 0,
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
      }}
    >
      {email && (
        <li style={{ fontSize: "var(--text-sm)", color: "var(--color-text)" }}>
          <span style={{ color: "var(--color-muted)", display: "block", fontWeight: 500 }}>Email</span>
          <a href={`mailto:${email}`}>{email}</a>
        </li>
      )}
      {phone && (
        <li style={{ fontSize: "var(--text-sm)", color: "var(--color-text)" }}>
          <span style={{ color: "var(--color-muted)", display: "block", fontWeight: 500 }}>Phone</span>
          <a href={`tel:${phone}`}>{phone}</a>
        </li>
      )}
      {whatsapp && (
        <li style={{ fontSize: "var(--text-sm)", color: "var(--color-text)" }}>
          <span style={{ color: "var(--color-muted)", display: "block", fontWeight: 500 }}>WhatsApp</span>
          <span>{whatsapp}</span>
        </li>
      )}
      {address && (
        <li style={{ fontSize: "var(--text-sm)", color: "var(--color-text)" }}>
          <span style={{ color: "var(--color-muted)", display: "block", fontWeight: 500 }}>Address</span>
          <span>{address}</span>
        </li>
      )}
    </ul>
  );
}

/* ----------------------------------------------------------------
   Contact form (client component)
   ---------------------------------------------------------------- */
export function Contact() {
  const nameId    = useId();
  const emailId   = useId();
  const serviceId = useId();
  const messageId = useId();
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const [values, setValues] = useState<FormValues>({
    name: "",
    email: "",
    service: "",
    message: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    // Clear individual error on change
    if (errors[name as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate(values);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      // Move focus to error summary
      errorSummaryRef.current?.focus();
      return;
    }
    setErrors({});
    setSubmitted(true);
    // Data is intentionally not sent, stored, or logged.
  }

  function handleReset() {
    setValues({ name: "", email: "", service: "", message: "" });
    setErrors({});
    setSubmitted(false);
  }

  return (
    <section
      id="contact"
      className="section"
      aria-labelledby="contact-heading"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      <div className="container">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr",
            gap: "3rem",
            alignItems: "start",
          }}
        >
          {/* Left: invitation + channels */}
          <div>
            <p
              style={{
                fontSize: "var(--text-sm)",
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                letterSpacing: "0.08em",
                color: "var(--color-primary)",
                textTransform: "uppercase",
                marginBottom: "0.75rem",
                maxWidth: "none",
              }}
            >
              Get in touch
            </p>
            <h2 id="contact-heading" style={{ marginBottom: "1rem" }}>
              We are here to help
            </h2>
            <p style={{ color: "var(--color-muted)", marginBottom: "1.5rem" }}>
              Whether you have a question about a plan, need help choosing a
              domain, or just want to know how things work — send us a message
              and we will get back to you.
            </p>
            <ContactChannels />
          </div>

          {/* Right: form */}
          <div className="card">
            {submitted ? (
              <div
                role="status"
                aria-live="polite"
                style={{
                  padding: "1rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                <p
                  style={{
                    fontFamily: "var(--font-display)",
                    fontWeight: 600,
                    color: "var(--color-text)",
                    marginBottom: 0,
                  }}
                >
                  Message received
                </p>
                <p
                  style={{
                    fontSize: "var(--text-sm)",
                    color: "var(--color-muted)",
                    marginBottom: 0,
                  }}
                >
                  This form is a frontend demonstration. Your message has not
                  been sent. No data has been stored or transmitted.
                </p>
                <button
                  type="button"
                  onClick={handleReset}
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: "flex-start", marginTop: "0.5rem" }}
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                {/* Error summary */}
                {Object.keys(errors).length > 0 && (
                  <div
                    ref={errorSummaryRef}
                    role="alert"
                    tabIndex={-1}
                    style={{
                      marginBottom: "1.25rem",
                      padding: "0.875rem 1rem",
                      borderRadius: "var(--radius-sm)",
                      border: "1px solid #C0392B",
                      backgroundColor: "rgba(192, 57, 43, 0.06)",
                    }}
                  >
                    <p
                      style={{
                        fontFamily: "var(--font-display)",
                        fontWeight: 600,
                        fontSize: "var(--text-sm)",
                        color: "#C0392B",
                        marginBottom: "0.5rem",
                      }}
                    >
                      Please fix the following:
                    </p>
                    <ul
                      style={{
                        margin: 0,
                        paddingLeft: "1.25rem",
                        fontSize: "var(--text-sm)",
                        color: "#C0392B",
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.25rem",
                      }}
                    >
                      {errors.name && <li>{errors.name}</li>}
                      {errors.email && <li>{errors.email}</li>}
                      {errors.message && <li>{errors.message}</li>}
                    </ul>
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "1rem",
                  }}
                >
                  {/* Name */}
                  <div>
                    <label htmlFor={nameId} className="form-label">
                      Full name
                      <span className="required-mark" aria-hidden="true"> *</span>
                    </label>
                    <input
                      id={nameId}
                      name="name"
                      type="text"
                      autoComplete="name"
                      className="form-input"
                      value={values.name}
                      onChange={handleChange}
                      aria-required="true"
                      aria-invalid={errors.name ? "true" : undefined}
                      aria-describedby={errors.name ? `${nameId}-err` : undefined}
                    />
                    {errors.name && (
                      <p id={`${nameId}-err`} className="form-error">{errors.name}</p>
                    )}
                  </div>

                  {/* Email */}
                  <div>
                    <label htmlFor={emailId} className="form-label">
                      Email address
                      <span className="required-mark" aria-hidden="true"> *</span>
                    </label>
                    <input
                      id={emailId}
                      name="email"
                      type="email"
                      autoComplete="email"
                      className="form-input"
                      value={values.email}
                      onChange={handleChange}
                      aria-required="true"
                      aria-invalid={errors.email ? "true" : undefined}
                      aria-describedby={errors.email ? `${emailId}-err` : undefined}
                    />
                    {errors.email && (
                      <p id={`${emailId}-err`} className="form-error">{errors.email}</p>
                    )}
                  </div>

                  {/* Service */}
                  <div>
                    <label htmlFor={serviceId} className="form-label">
                      Service
                    </label>
                    <select
                      id={serviceId}
                      name="service"
                      className="form-select"
                      value={values.service}
                      onChange={handleChange}
                    >
                      {SERVICE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Message */}
                  <div>
                    <label htmlFor={messageId} className="form-label">
                      Message
                      <span className="required-mark" aria-hidden="true"> *</span>
                    </label>
                    <textarea
                      id={messageId}
                      name="message"
                      className="form-textarea"
                      value={values.message}
                      onChange={handleChange}
                      rows={5}
                      aria-required="true"
                      aria-invalid={errors.message ? "true" : undefined}
                      aria-describedby={errors.message ? `${messageId}-err` : undefined}
                    />
                    {errors.message && (
                      <p id={`${messageId}-err`} className="form-error">{errors.message}</p>
                    )}
                  </div>

                  <p
                    style={{
                      fontSize: "var(--text-xs)",
                      color: "var(--color-muted)",
                      marginTop: 0,
                      marginBottom: 0,
                    }}
                  >
                    Fields marked <span aria-hidden="true" style={{ color: "#C0392B", fontWeight: 700 }}>*</span> are required.
                  </p>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ alignSelf: "flex-start" }}
                  >
                    Send message
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Responsive 2-col */}
      <style>{`
        @media (min-width: 768px) {
          #contact .container > div[style*="grid-template-columns"] {
            grid-template-columns: 5fr 7fr !important;
          }
        }
      `}</style>
    </section>
  );
}
