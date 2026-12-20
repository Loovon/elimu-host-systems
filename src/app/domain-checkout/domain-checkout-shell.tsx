import { Suspense }      from "react";
import { getSession }   from "@/lib/whmcs/session";
import { getClientsDetails } from "@/lib/whmcs/actions";
import { bridgePost }   from "@/lib/whmcs/client";
import {
  calculateDomainPrice,
  formatDomainPrice,
  getDefaultNameservers,
  DOMAIN_CURRENCY,
} from "@/lib/domain-pricing";
import type { AllowedExtension } from "@/lib/domain-validation";
import { DomainCheckoutForm } from "./domain-checkout-form";

interface Props {
  domain:      string;
  extension:   AllowedExtension;
  periodYears: number;
}

interface CheckResponse {
  domain:    string;
  available: boolean;
  reason:    string | null;
}

interface FeeData {
  success:      boolean;
  domain:       string;
  available:    boolean;
  currency:     string;
  registry_fee: string | null;
  period_years: number;
}

export async function DomainCheckoutShell({
  domain,
  extension,
  periodYears,
}: Props) {
  // Run availability re-check and fee fetch in parallel
  const [checkResult, feeResult] = await Promise.all([
    bridgePost<CheckResponse>("EppDomainCheck", { domain }),
    bridgePost<FeeData>("EppDomainCreateFee", {
      domain,
      period_years: periodYears,
    }),
  ]);

  // If availability check failed, show error
  if (!checkResult.success) {
    return (
      <ErrorSection
        title="Domain check unavailable"
        message="We could not verify this domain right now. Please try again shortly."
        backHref="/#domains"
        backLabel="Back to domain search"
      />
    );
  }

  if (!checkResult.data.available) {
    return (
      <ErrorSection
        title={`${domain} is no longer available`}
        message="This domain has been taken since you searched. Please search for a different name or extension."
        backHref="/#domains"
        backLabel="Search again"
      />
    );
  }

  // If fee fetch failed
  if (
    !feeResult.success ||
    feeResult.data.success !== true ||
    feeResult.data.registry_fee === null ||
    feeResult.data.currency !== DOMAIN_CURRENCY
  ) {
    return (
      <ErrorSection
        title="Price unavailable"
        message="We could not retrieve the registration price. Please try again."
        backHref="/#domains"
        backLabel="Back to domain search"
      />
    );
  }

  let quote;
  try {
    quote = calculateDomainPrice(
      feeResult.data.registry_fee,
      periodYears,
      domain
    );
  } catch {
    return (
      <ErrorSection
        title="Pricing error"
        message="The registration price could not be calculated. Please contact support."
        backHref="/#domains"
        backLabel="Back to domain search"
      />
    );
  }

  const defaultNameservers = getDefaultNameservers();

  return (
    <Suspense
      fallback={
        <section
          className="section"
          style={{ backgroundColor: "var(--color-bg)" }}
        >
          <div className="container" style={{ maxWidth: 640 }}>
            <p style={{ color: "var(--color-muted)" }}>
              Loading your account…
            </p>
          </div>
        </section>
      }
    >
      <DomainCheckoutWithSession
        domain={domain}
        extension={extension}
        periodYears={periodYears}
        formattedPrice={formatDomainPrice(quote.customerPrice)}
        registryFee={quote.registryFee}
        isPassThrough={quote.isPassThrough}
        defaultNameservers={defaultNameservers}
      />
    </Suspense>
  );
}

// ---------------------------------------------------------------------------
// Inner async component — reads session (runtime API, inside Suspense)
// ---------------------------------------------------------------------------

interface ContactInfo {
  name:    string;
  email:   string;
  street:  string;
  city:    string;
  country: string;
}

interface WithSessionProps {
  domain:            string;
  extension:         AllowedExtension;
  periodYears:       number;
  formattedPrice:    string;
  registryFee:       number;
  isPassThrough:     boolean;
  defaultNameservers: [string, string, string];
}

async function DomainCheckoutWithSession({
  domain,
  extension,
  periodYears,
  formattedPrice,
  registryFee,
  isPassThrough,
  defaultNameservers,
}: WithSessionProps) {
  const session = await getSession();

  let customerName: string | null  = null;
  let contact: ContactInfo | null  = null;

  if (session) {
    const clientResult = await getClientsDetails(session.clientId);
    if (clientResult.success) {
      const c = clientResult.data.client;
      customerName  = `${c.firstname} ${c.lastname}`.trim();
      contact = {
        name:    customerName,
        email:   String(c.email      ?? ""),
        street:  String(c.address1   ?? ""),
        city:    String(c.city       ?? ""),
        country: String(c.country    ?? "KE"),
      };
    }
  }

  return (
    <section
      className="section"
      aria-labelledby="domain-checkout-heading"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      <div className="container" style={{ maxWidth: 680 }}>
        {/* Progress indicator */}
        <ProgressSteps />

        <h1
          id="domain-checkout-heading"
          style={{ marginBottom: "0.5rem" }}
        >
          Register your domain
        </h1>

        <p style={{ color: "var(--color-muted)", marginBottom: "2rem" }}>
          Complete the steps below to register{" "}
          <strong>{domain}</strong>.
        </p>

        {!session && (
          <div
            className="card"
            style={{
              marginBottom: "1.5rem",
              borderLeft: "4px solid var(--color-brand-gold)",
              padding: "1rem 1.25rem",
            }}
          >
            <p
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                marginBottom: "0.5rem",
              }}
            >
              Sign in to continue
            </p>
            <p
              style={{
                fontSize: "var(--text-sm)",
                color: "var(--color-muted)",
                marginBottom: "1rem",
              }}
            >
              You need an account to complete your domain registration.
              Your domain and pricing will be preserved.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
              <a
                href={`/login?next=${encodeURIComponent(
                  `/domain-checkout?domain=${encodeURIComponent(domain)}&period=${periodYears}`
                )}`}
                className="btn btn-primary btn-sm"
              >
                Sign in
              </a>
              <a
                href={`/register?next=${encodeURIComponent(
                  `/domain-checkout?domain=${encodeURIComponent(domain)}&period=${periodYears}`
                )}`}
                className="btn btn-secondary btn-sm"
              >
                Create account
              </a>
            </div>
          </div>
        )}

        {extension === ".sc.ke" ? (
          <div className="card">
            <h2 style={{ fontSize: "var(--text-lg)", marginBottom: ".5rem" }}>School eligibility review required</h2>
            <p style={{ color: "var(--color-muted)", marginBottom: "1rem" }}>
              Before payment can be prepared for {domain}, the school&apos;s eligibility documents must be submitted and approved by ElimuHost. Checking availability and price does not reserve the domain.
            </p>
            <a
              href={`/school-eligibility?domain=${encodeURIComponent(domain)}`}
              className="btn btn-primary"
              style={{ width: "100%", justifyContent: "center" }}
            >
              Submit school eligibility documents
            </a>
          </div>
        ) : (
          <DomainCheckoutForm
            domain={domain}
            extension={extension}
            periodYears={periodYears}
            formattedPrice={formattedPrice}
            registryFee={registryFee}
            isPassThrough={isPassThrough}
            isAuthenticated={!!session}
            contact={contact}
            defaultNameservers={defaultNameservers}
          />
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Progress steps
// ---------------------------------------------------------------------------

function ProgressSteps() {
  const steps = ["Domain", "Details", "Nameservers", "Review", "Payment"];
  return (
    <nav
      aria-label="Checkout steps"
      style={{
        display: "flex",
        gap: "0",
        marginBottom: "2rem",
        overflowX: "auto",
      }}
    >
      {steps.map((label, i) => (
        <div
          key={label}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            flex: 1,
            minWidth: 0,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "0.25rem",
              flex: 1,
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                backgroundColor: "var(--color-primary)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "var(--text-xs)",
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {i + 1}
            </div>
            <span
              style={{
                fontSize: "var(--text-xs)",
                fontWeight: 600,
                color: "var(--color-text)",
                whiteSpace: "nowrap",
              }}
            >
              {label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              aria-hidden="true"
              style={{
                height: 1,
                backgroundColor: "var(--color-border)",
                flex: 1,
                alignSelf: "flex-start",
                marginTop: 14,
              }}
            />
          )}
        </div>
      ))}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Error section
// ---------------------------------------------------------------------------

function ErrorSection({
  title,
  message,
  backHref,
  backLabel,
}: {
  title:     string;
  message:   string;
  backHref:  string;
  backLabel: string;
}) {
  return (
    <section
      className="section"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      <div className="container" style={{ maxWidth: 520 }}>
        <div className="card">
          <h1
            style={{
              fontSize: "var(--text-xl)",
              marginBottom: "0.75rem",
            }}
          >
            {title}
          </h1>
          <p style={{ color: "var(--color-muted)", marginBottom: "1.5rem" }}>
            {message}
          </p>
          <a href={backHref} className="btn btn-secondary btn-sm">
            {backLabel}
          </a>
        </div>
      </div>
    </section>
  );
}
