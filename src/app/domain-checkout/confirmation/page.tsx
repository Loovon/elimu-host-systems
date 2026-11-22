import { Suspense }  from "react";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Header }    from "@/components/header";
import { Footer }    from "@/components/footer";
import { getSession } from "@/lib/whmcs/session";
import { getPaystackPayment } from "@/lib/whmcs/actions";

export const metadata = {
  title: "Domain Registration Status | ElimuHost Systems",
};

export const instant = false;

interface PageProps {
  searchParams: Promise<{ reference?: string }>;
}

export default function DomainConfirmationPage({ searchParams }: PageProps) {
  return (
    <>
      <Header />
      <main id="main-content">
        <Suspense
          fallback={
            <section className="section" style={{ backgroundColor: "var(--color-bg)" }}>
              <div className="container" style={{ maxWidth: 560 }}>
                <p style={{ color: "var(--color-muted)" }}>Loading status…</p>
              </div>
            </section>
          }
        >
          <ConfirmationContent searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function ConfirmationContent({
  searchParams,
}: {
  searchParams: Promise<{ reference?: string }>;
}) {
  const { reference } = await searchParams;

  if (
    !reference ||
    reference.length > 100 ||
    !/^EH-\d+-[0-9a-f-]{36}$/i.test(reference)
  ) {
    notFound();
  }

  const session = await getSession();
  if (!session) {
    redirect(
      `/login?next=${encodeURIComponent(
        `/domain-checkout/confirmation?reference=${reference}`
      )}`
    );
  }

  const result = await getPaystackPayment(reference);

  // Do not reveal another customer's payment reference.
  if (result.success && result.data.client_id !== session.clientId) {
    notFound();
  }

  const payment = result.success ? result.data : null;

  // If this reference belongs to a hosting payment, redirect to the
  // generic status page — this page is for domain registrations only.
  if (payment && payment.payment_type !== "domain_registration") {
    redirect(`/payment/status?reference=${encodeURIComponent(reference)}`);
  }

  const status = payment?.status ?? "unknown";

  return (
    <section
      className="section"
      aria-labelledby="domain-confirmation-heading"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      <div className="container" style={{ maxWidth: 560 }}>
        <div className="card" style={{ maxWidth: 520, margin: "0 auto" }}>
          <StatusIcon status={status} />

          <h1
            id="domain-confirmation-heading"
            style={{ fontSize: "var(--text-xl)", marginBottom: "0.75rem" }}
          >
            {statusTitle(status)}
          </h1>

          <p style={{ color: "var(--color-muted)", marginBottom: "1.5rem" }}>
            {statusMessage(status)}
          </p>

          {payment && (
            <dl
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "0.5rem 1.5rem",
                fontSize: "var(--text-sm)",
                padding: "1rem",
                borderRadius: "var(--radius-sm)",
                backgroundColor: "var(--color-bg)",
                marginBottom: "1.5rem",
              }}
            >
              <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Invoice</dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>#{payment.invoice_id}</dd>

              <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Reference</dt>
              <dd style={{ margin: 0, fontWeight: 600, overflowWrap: "anywhere" }}>
                {payment.reference}
              </dd>

              <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Status</dt>
              <dd style={{ margin: 0 }}>
                <StatusBadge status={status} />
              </dd>
            </dl>
          )}

          {!payment && (
            <div
              style={{
                padding: "0.875rem 1rem",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--color-border)",
                marginBottom: "1.5rem",
                fontSize: "var(--text-sm)",
                color: "var(--color-muted)",
              }}
            >
              Payment record is temporarily unavailable. Please refresh shortly.
              Do not make another payment.
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: "0.75rem",
              flexWrap: "wrap",
              justifyContent: "flex-start",
            }}
          >
            {status !== "succeeded" && (
              <a
                href={`/domain-checkout/confirmation?reference=${encodeURIComponent(
                  reference
                )}`}
                className="btn btn-primary btn-sm"
              >
                Refresh status
              </a>
            )}
            <a href="/client-area" className="btn btn-secondary btn-sm">
              Go to client area
            </a>
            <Link href="/#domains" className="btn btn-ghost btn-sm">
              Search domains
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Status helpers
// ---------------------------------------------------------------------------

function statusTitle(status: string): string {
  switch (status) {
    case "succeeded":
      return "Domain registered successfully";
    case "initialized":
      return "Awaiting payment";
    case "processing":
      return "Payment processing";
    case "reconciliation_required":
    case "reconciliation_flag_failed":
      return "Registration under review";
    default:
      return "Checking registration status";
  }
}

function statusMessage(status: string): string {
  switch (status) {
    case "succeeded":
      return "Your domain has been successfully registered. It may take a short time for DNS to propagate.";
    case "initialized":
      return "Your payment session was created but we have not yet received confirmation. If you completed payment, please allow a few minutes and refresh this page.";
    case "processing":
      return "Your payment has been received and we are waiting for confirmation from the domain registry. Please do not make another payment. Refresh this page shortly.";
    case "reconciliation_required":
    case "reconciliation_flag_failed":
      return "Your payment is being reviewed. Please do not make another payment for this domain. Our team will contact you to resolve this.";
    default:
      return "We are checking your registration status. Please do not make another payment while confirmation is pending.";
  }
}

function StatusIcon({ status }: { status: string }) {
  const isSuccess = status === "succeeded";
  const isError   = status.includes("reconciliation");
  const color     = isSuccess ? "var(--color-primary)" : isError ? "#C0392B" : "var(--color-muted)";
  const symbol    = isSuccess ? "✓" : isError ? "!" : "…";

  return (
    <div
      aria-hidden="true"
      style={{
        width: 56,
        height: 56,
        borderRadius: "50%",
        border: `2px solid ${color}`,
        color,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "1.75rem",
        fontWeight: 700,
        marginBottom: "1.25rem",
      }}
    >
      {symbol}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const isSuccess = status === "succeeded";
  const isError   = status.includes("reconciliation");
  const color     = isSuccess
    ? "var(--color-primary)"
    : isError
    ? "#C0392B"
    : "var(--color-muted)";

  const label = status.replace(/_/g, " ");

  return (
    <span
      style={{
        fontSize: "var(--text-xs)",
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        color,
      }}
    >
      {label}
    </span>
  );
}
