import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { getSession } from "@/lib/whmcs/session";
import { getPaystackPayment } from "@/lib/whmcs/actions";
import { redirect, notFound } from "next/navigation";

export const metadata = {
  title: "Payment Status | ElimuHost Systems",
};

export const instant = false;


interface PaymentStatusPageProps {
  searchParams: Promise<{ reference?: string }>;
}

type StatusView = {
  title: string;
  message: string;
  symbol: string;
};

function getStatusView(status: string): StatusView {
  switch (status) {
    case "succeeded":
      return {
        title: "Payment successful",
        message:
          "Your payment has been verified and your order has been processed. Thank you for choosing ElimuHost Systems.",
        symbol: "✓",
      };

    case "initialized":
      return {
        title: "Awaiting payment confirmation",
        message:
          "Your payment session has been created, but we have not yet confirmed payment. Please allow a little time for the status to update.",
        symbol: "…",
      };

    case "processing":
      return {
        title: "Payment processing",
        message:
          "We are processing your payment confirmation. Please do not make another payment. You can refresh this page shortly.",
        symbol: "…",
      };

    case "reconciliation_required":
    case "reconciliation_flag_failed":
      return {
        title: "Payment under review",
        message:
          "Your payment requires an additional verification step. Please do not pay again. Our team will review the transaction.",
        symbol: "!",
      };

    default:
      return {
        title: "Payment status being checked",
        message:
          "We are currently checking your transaction. Please do not make another payment while confirmation is pending.",
        symbol: "…",
      };
  }
}

export default async function PaymentStatusPage({
  searchParams,
}: PaymentStatusPageProps) {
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
        `/payment/status?reference=${reference}`
      )}`
    );
  }

  const result = await getPaystackPayment(reference);

  // Do not reveal whether another customer's payment reference exists.
  if (result.success && result.data.client_id !== session.clientId) {
    notFound();
  }

  const payment = result.success ? result.data : null;

  const view: StatusView = payment
    ? getStatusView(payment.status)
    : {
        title: "Payment status temporarily unavailable",
        message:
          "We could not retrieve your payment status just now. Please refresh this page shortly. If the problem continues, contact our support team before attempting another payment.",
        symbol: "…",
      };

  const isSuccessful = payment?.status === "succeeded";

  return (
    <>
      <Header />

      <main id="main-content">
        <section
          className="section"
          aria-labelledby="payment-status-heading"
          style={{ backgroundColor: "var(--color-bg)" }}
        >
          <div className="container" style={{ maxWidth: 620 }}>
            <div
              className="card"
              style={{
                maxWidth: 520,
                margin: "0 auto",
                textAlign: "center",
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: "50%",
                  border: "2px solid var(--color-primary)",
                  color: "var(--color-primary)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "2rem",
                  fontWeight: 700,
                  margin: "0 auto 1.5rem",
                }}
              >
                {view.symbol}
              </div>

              <h1
                id="payment-status-heading"
                style={{
                  fontSize: "var(--text-xl)",
                  marginBottom: "0.75rem",
                }}
              >
                {view.title}
              </h1>

              <p
                style={{
                  color: "var(--color-muted)",
                  marginBottom: "1.5rem",
                }}
              >
                {view.message}
              </p>

              {payment && (
                <dl
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "0.75rem",
                    textAlign: "left",
                    padding: "1rem",
                    borderRadius: "var(--radius-md, 8px)",
                    backgroundColor: "var(--color-bg)",
                    marginBottom: "1.5rem",
                    fontSize: "var(--text-sm)",
                  }}
                >
                  <dt style={{ color: "var(--color-muted)" }}>
                    Order number
                  </dt>
                  <dd style={{ margin: 0, fontWeight: 700 }}>
                    #{payment.order_id}
                  </dd>

                  <dt style={{ color: "var(--color-muted)" }}>
                    Invoice number
                  </dt>
                  <dd style={{ margin: 0, fontWeight: 700 }}>
                    #{payment.invoice_id}
                  </dd>

                  <dt style={{ color: "var(--color-muted)" }}>
                    Payment reference
                  </dt>
                  <dd
                    style={{
                      margin: 0,
                      fontWeight: 600,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {payment.reference}
                  </dd>
                </dl>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  gap: "0.75rem",
                  flexWrap: "wrap",
                }}
              >
                {!isSuccessful && (
                  <a
                    href={`/payment/status?reference=${encodeURIComponent(
                      reference
                    )}`}
                    className="btn btn-primary"
                  >
                    Refresh status
                  </a>
                )}

                <a href="/client-area" className="btn btn-secondary">
                  Go to client area
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
