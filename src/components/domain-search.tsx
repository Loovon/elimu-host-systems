"use client";

import { useId, useRef, useState } from "react";
import {
  ALLOWED_EXTENSIONS,
  validateDomain,
  type AllowedExtension,
} from "@/lib/domain-validation";
import { integrations } from "@/lib/integrations";

type SearchState =
  | { kind: "idle" }
  | { kind: "valid"; domain: string }
  | { kind: "error"; message: string };

export function DomainSearch() {
  const inputId = useId();
  const errorId = useId();
  const resultId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [raw, setRaw] = useState("");
  const [extension, setExtension] = useState<AllowedExtension>(".co.ke");
  const [state, setState] = useState<SearchState>({ kind: "idle" });

  const registryConnected =
    integrations.domainRegistry.status === "connected";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const result = validateDomain(raw, extension);
    if (!result.valid) {
      setState({ kind: "error", message: result.error! });
      inputRef.current?.focus();
      return;
    }
    // Format is valid — check registry status
    setState({ kind: "valid", domain: result.normalised });
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setRaw(e.target.value);
    if (state.kind === "error") setState({ kind: "idle" });
  }

  return (
    <section
      id="domains"
      className="section"
      aria-labelledby="domains-heading"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      <div className="container">
        <div style={{ maxWidth: 680, marginInline: "auto", textAlign: "center" }}>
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
            Your domain is your address on the internet. Choose one that reflects
            your business and pair it with professional hosting and email.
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
              {/* Domain input */}
              <div style={{ flex: "1 1 200px", minWidth: 0, position: "relative" }}>
                <label
                  htmlFor={inputId}
                  className="form-label"
                  style={{ textAlign: "left", marginBottom: "0.375rem" }}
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
                  spellCheck="false"
                  aria-describedby={
                    state.kind === "error"
                      ? errorId
                      : state.kind === "valid"
                      ? resultId
                      : undefined
                  }
                  aria-invalid={state.kind === "error" ? "true" : undefined}
                />
              </div>

              {/* Extension select */}
              <div style={{ flexShrink: 0, alignSelf: "flex-end" }}>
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
                  onChange={(e) => setExtension(e.target.value as AllowedExtension)}
                  style={{ width: "auto", minWidth: 110 }}
                >
                  {ALLOWED_EXTENSIONS.map((ext) => (
                    <option key={ext} value={ext}>
                      {ext}
                    </option>
                  ))}
                </select>
              </div>

              {/* Submit */}
              <div style={{ flexShrink: 0, alignSelf: "flex-end" }}>
                <button type="submit" className="btn btn-primary">
                  Search
                </button>
              </div>
            </div>

            {/* Inline error */}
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

            {/* Result */}
            {state.kind === "valid" && (
              <div
                id={resultId}
                role="status"
                aria-live="polite"
                style={{
                  padding: "1rem",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--color-border)",
                  backgroundColor: "var(--color-surface)",
                  textAlign: "left",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.375rem",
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
                  {state.domain}
                </p>
                <p
                  style={{
                    fontSize: "var(--text-sm)",
                    color: "var(--color-muted)",
                    marginBottom: 0,
                  }}
                >
                  {registryConnected
                    ? "Checking availability…"
                    : "Format looks valid. Live availability checking is not connected yet."}
                </p>
                {!registryConnected && (
                  <p
                    style={{
                      fontSize: "var(--text-sm)",
                      color: "var(--color-muted)",
                      marginBottom: 0,
                    }}
                  >
                    To enquire about this domain, use the{" "}
                    <a href="#contact">contact form</a>.
                  </p>
                )}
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
