
"use client";

import {
  useId,
  useRef,
  useState,
  type FormEvent,
  type ChangeEvent,
} from "react";

import {
  ALLOWED_EXTENSIONS,
  validateDomain,
  type AllowedExtension,
} from "@/lib/domain-validation";

type FeeQuote =
  | { kind: "loading" }
  | {
      kind: "quoted";
      registryFee: string;
      customerPrice: number;
      currency: "KES";
      periodYears: number;
    }
  | { kind: "error"; message: string };

type SearchState =
  | { kind: "idle" }
  | { kind: "checking"; domain: string }
  | {
      kind: "available";
      domain: string;
      fee: FeeQuote;
    }
  | { kind: "unavailable"; domain: string }
  | { kind: "error"; message: string };

interface CheckResponse {
  success: boolean;
  data?: {
    domain: string;
    available: boolean;
    reason: string | null;
  };
  error?: string;
}

interface FeeResponse {
  success: boolean;
  data?: {
    domain: string;
    registry_fee: string;
    customer_price: number;
    currency: string;
    period_years: number;
  };
  error?: string;
}

export function DomainSearch() {
  const inputId = useId();
  const errorId = useId();
  const resultId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [raw, setRaw] = useState("");
  const [extension, setExtension] =
    useState<AllowedExtension>(".sc.ke");
  const [state, setState] = useState<SearchState>({
    kind: "idle",
  });

  async function getRegistrationFee(domain: string) {
    try {
      const response = await fetch("/api/domains/fee", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          domain,
          period_years: 1,
        }),
        cache: "no-store",
      });

      const result = (await response.json()) as FeeResponse;

      if (
        !response.ok ||
        !result.success ||
        !result.data ||
        result.data.currency !== "KES" ||
        !/^\d+(\.\d{1,2})?$/.test(result.data.registry_fee)
      ) {
        throw new Error(
          result.error ?? "Unable to retrieve the registration price."
        );
      }

      setState((current) => {
        if (
          current.kind !== "available" ||
          current.domain !== domain
        ) {
          return current;
        }

        return {
          ...current,
          fee: {
            kind: "quoted",
            registryFee: result.data!.registry_fee,
            customerPrice: result.data!.customer_price,
            currency: "KES",
            periodYears: result.data!.period_years,
          },
        };
      });
    } catch {
      setState((current) => {
        if (
          current.kind !== "available" ||
          current.domain !== domain
        ) {
          return current;
        }

        return {
          ...current,
          fee: {
            kind: "error",
            message: "We couldn't retrieve the live price. Please try again.",
          },
        };
      });
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const validation = validateDomain(raw, extension);

    if (!validation.valid) {
      setState({
        kind: "error",
        message: validation.error ?? "Please enter a valid domain.",
      });
      inputRef.current?.focus();
      return;
    }

    const domain = validation.normalised;

    setState({ kind: "checking", domain });

    try {
      const response = await fetch("/api/domains/check", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          domain: raw,
          extension,
        }),
        cache: "no-store",
      });

      const result = (await response.json()) as CheckResponse;

      if (!response.ok || !result.success || !result.data) {
        setState({
          kind: "error",
          message:
            result.error ??
            "We couldn't check this domain. Please try again.",
        });
        return;
      }

      if (!result.data.available) {
        setState({
          kind: "unavailable",
          domain: result.data.domain,
        });
        return;
      }

      setState({
        kind: "available",
        domain: result.data.domain,
        fee: { kind: "loading" },
      });

      await getRegistrationFee(result.data.domain);
    } catch {
      setState({
        kind: "error",
        message:
          "Unable to connect to the domain service. Please try again shortly.",
      });
    }
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    setRaw(e.target.value);
    setState({ kind: "idle" });
  }

  function handleExtensionChange(
    e: ChangeEvent<HTMLSelectElement>
  ) {
    setExtension(e.target.value as AllowedExtension);
    setState({ kind: "idle" });
  }

  const isChecking = state.kind === "checking";

  return (
    <section
      id="domains"
      className="section"
      aria-labelledby="domains-heading"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      <div className="container">
        <div
          style={{
            maxWidth: 680,
            marginInline: "auto",
            textAlign: "center",
          }}
        >
          <h2
            id="domains-heading"
            style={{ marginBottom: "0.5rem" }}
          >
            Find your domain
          </h2>

          <p
            style={{
              color: "var(--color-muted)",
              marginBottom: "2rem",
              marginInline: "auto",
            }}
          >
            Your domain is your address on the internet.
            Choose one that reflects your business and pair
            it with professional hosting and email.
          </p>

          <form
            onSubmit={handleSubmit}
            noValidate
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
            }}
          >
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                flexWrap: "wrap",
              }}
            >
              <div
                style={{
                  flex: "1 1 200px",
                  minWidth: 0,
                  position: "relative",
                }}
              >
                <label
                  htmlFor={inputId}
                  className="form-label"
                  style={{
                    textAlign: "left",
                    marginBottom: "0.375rem",
                  }}
                >
                  Domain name
                </label>

                <input
                  ref={inputRef}
                  id={inputId}
                  type="text"
                  className="form-input"
                  placeholder="mybusiness"
                  value={raw}
                  onChange={handleChange}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-describedby={
                    state.kind === "error"
                      ? errorId
                      : state.kind !== "idle"
                        ? resultId
                        : undefined
                  }
                  aria-invalid={
                    state.kind === "error" ? "true" : undefined
                  }
                />
              </div>

              <div
                style={{
                  flexShrink: 0,
                  alignSelf: "flex-end",
                }}
              >
                <label
                  htmlFor={`${inputId}-ext`}
                  className="form-label"
                >
                  Extension
                </label>

                <select
                  id={`${inputId}-ext`}
                  className="form-select"
                  value={extension}
                  onChange={handleExtensionChange}
                  style={{ width: "auto", minWidth: 110 }}
                  disabled={isChecking}
                >
                  {ALLOWED_EXTENSIONS.map((ext) => (
                    <option key={ext} value={ext}>
                      {ext}
                    </option>
                  ))}
                </select>
              </div>

              <div
                style={{
                  flexShrink: 0,
                  alignSelf: "flex-end",
                }}
              >
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isChecking}
                  aria-disabled={isChecking}
                >
                  {isChecking ? "Checking..." : "Search"}
                </button>
              </div>
            </div>

            {extension === ".sc.ke" && (
              <div
                role="note"
                style={{
                  padding: "1rem",
                  border: "1px solid var(--color-border)",
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--color-surface, rgba(8,122,67,0.04))",
                  textAlign: "left",
                }}
              >
                <p style={{ fontWeight: 700, marginBottom: "0.375rem" }}>
                  School eligibility documents required
                </p>
                <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: "0.5rem" }}>
                  The .sc.ke category is intended for eligible schools. Proof of
                  school registration or recognition is an expected supporting
                  document; KeNIC is still confirming the final document checklist.
                </p>
                <p style={{ fontSize: "var(--text-sm)", marginBottom: 0 }}>
                  Secure document upload and Elimu review are being connected.
                  Domain availability and pricing can be checked now, but checkout
                  and registration will remain blocked until the documents have
                  been submitted and approved.
                </p>
              </div>
            )}

            {state.kind === "error" && (
              <p
                id={errorId}
                role="alert"
                aria-live="polite"
                className="form-error"
                style={{ textAlign: "left" }}
              >
                {state.message}
              </p>
            )}

            {state.kind === "checking" && (
              <div
                id={resultId}
                role="status"
                aria-live="polite"
                style={{
                  padding: "1rem",
                  border: "1px solid var(--color-border)",
                  borderRadius: "var(--radius-sm)",
                  textAlign: "left",
                }}
              >
                Checking <strong>{state.domain}</strong> with
                the domain registry...
              </div>
            )}

            {state.kind === "available" && (
              <div
                id={resultId}
                role="status"
                aria-live="polite"
                style={{
                  padding: "1rem",
                  border: "1px solid #228B55",
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "rgba(34,139,85,0.06)",
                  textAlign: "left",
                }}
              >
                {state.fee.kind === "loading" && (
                  <div>
                    <p style={{ fontWeight: 600, marginBottom: "0.375rem" }}>
                      {state.domain}
                    </p>
                    <p role="status" style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)" }}>
                      Getting the registration price…
                    </p>
                  </div>
                )}

                {state.fee.kind === "error" && (
                  <div>
                    <p role="alert">{state.fee.message}</p>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => getRegistrationFee(state.domain)}
                    >
                      Retry price lookup
                    </button>
                  </div>
                )}

                {state.fee.kind === "quoted" && (
                  <div
                    style={{
                      borderTop: "1px solid var(--color-border)",
                      paddingTop: "1rem",
                    }}
                  >
                    {/* Status badge */}
                    <p
                      style={{
                        display: "inline-block",
                        fontSize: "var(--text-xs)",
                        fontWeight: 700,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "var(--color-primary)",
                        backgroundColor: "rgba(8,122,67,0.1)",
                        borderRadius: "var(--radius-sm)",
                        padding: "0.2em 0.6em",
                        marginBottom: "0.75rem",
                      }}
                    >
                      Available
                    </p>

                    <p
                      style={{
                        fontFamily: "var(--font-display)",
                        fontWeight: 700,
                        fontSize: "var(--text-xl)",
                        marginBottom: "0.25rem",
                        color: "var(--color-text)",
                      }}
                    >
                      {state.domain}
                    </p>

                    <p
                      style={{
                        fontSize: "var(--text-sm)",
                        color: "var(--color-muted)",
                        marginBottom: "1rem",
                      }}
                    >
                      This domain is available!
                    </p>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "0.75rem",
                        marginBottom: "1.25rem",
                        fontSize: "var(--text-sm)",
                      }}
                    >
                      <div>
                        <p
                          style={{
                            color: "var(--color-muted)",
                            marginBottom: "0.2rem",
                          }}
                        >
                          Registration period
                        </p>
                        <p
                          style={{
                            fontWeight: 600,
                            marginBottom: 0,
                          }}
                        >
                          {state.fee.periodYears}{" "}
                          {state.fee.periodYears === 1
                            ? "year"
                            : "years"}
                        </p>
                      </div>

                      <div>
                        <p
                          style={{
                            color: "var(--color-muted)",
                            marginBottom: "0.2rem",
                          }}
                        >
                          Registration price
                        </p>
                        <p
                          style={{
                            fontFamily: "var(--font-display)",
                            fontWeight: 700,
                            fontSize: "var(--text-xl)",
                            color: "var(--color-text)",
                            marginBottom: 0,
                          }}
                        >
                          {new Intl.NumberFormat("en-KE", {
                            style: "currency",
                            currency: "KES",
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }).format(state.fee.customerPrice)}
                        </p>
                      </div>
                    </div>

                    <a
                      href={extension === ".sc.ke"
                        ? `/school-eligibility?domain=${encodeURIComponent(state.domain)}`
                        : `/domain-checkout?domain=${encodeURIComponent(state.domain)}&period=${state.fee.periodYears}`}
                      className="btn btn-primary"
                      style={{ width: "100%", justifyContent: "center" }}
                    >
                      {extension === ".sc.ke" ? "Submit school eligibility documents" : "Continue to registration"}
                    </a>
                  </div>
                )}
              </div>
            )}

            {state.kind === "unavailable" && (
              <div
                id={resultId}
                role="status"
                aria-live="polite"
                style={{
                  padding: "1rem",
                  border: "1px solid var(--color-border)",
                  borderRadius: "var(--radius-sm)",
                  textAlign: "left",
                }}
              >
                <p style={{ fontWeight: 600, marginBottom: "0.375rem" }}>
                  {state.domain}
                </p>
                <p style={{ marginBottom: 0 }}>
                  This domain is not available for registration.
                  Try another name or extension.
                </p>
              </div>
            )}
          </form>

          <p
            style={{
              marginTop: "1rem",
              fontSize: "var(--text-sm)",
              color: "var(--color-muted)",
              marginInline: "auto",
            }}
          >
            Supported extensions: {ALLOWED_EXTENSIONS.join(", ")}
          </p>
        </div>
      </div>
    </section>
  );
}
