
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
    useState<AllowedExtension>(".co.ke");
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
                <p style={{ fontWeight: 600, marginBottom: "0.375rem" }}>
                  {state.domain}
                </p>

                <p style={{ marginBottom: "1rem" }}>
                  This domain is available for registration!
                </p>

                {state.fee.kind === "loading" && (
                  <p role="status">
                    Retrieving the live KeNIC registration price...
                  </p>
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
                    <p style={{ marginBottom: "0.25rem" }}>
                      KeNIC registry fee · {state.fee.periodYears} year
                    </p>

                    <p
                      style={{
                        fontSize: "1.75rem",
                        fontWeight: 700,
                        marginBottom: "0.5rem",
                      }}
                    >
                      {state.fee.currency}{" "}
                      {Number(state.fee.registryFee).toLocaleString(
                        "en-KE",
                        {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }
                      )}
                    </p>

                    <p
                      style={{
                        color: "var(--color-muted)",
                        fontSize: "var(--text-sm)",
                        marginBottom: 0,
                      }}
                    >
                      Registry fee only. The final ElimuHost
                      customer price will be confirmed at checkout.
                    </p>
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
