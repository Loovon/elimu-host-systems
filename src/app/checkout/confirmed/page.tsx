import { Suspense }       from "react";
import { redirect }       from "next/navigation";
import { getSession }     from "@/lib/whmcs/session";
import { createSsoToken } from "@/lib/whmcs/actions";
import { whmcsUrl, whmcsRoutes } from "@/lib/integrations";
import { Header }         from "@/components/header";
import { Footer }         from "@/components/footer";

interface ConfirmedPageProps {
  searchParams: Promise<{ order?: string; invoice?: string }>;
}

async function ConfirmedContent({ order, invoice }: { order: string | undefined; invoice: string | undefined }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const orderId   = parseInt(order   ?? "", 10) || null;
  const invoiceId = parseInt(invoice ?? "", 10) || null;

  // Attempt SSO link to the invoice for payment
  let invoiceUrl: string | null = null;
  if (invoiceId) {
    const ssoResult = await createSsoToken(
      session.clientId,
      `clientarea:invoice&invoiceid=${invoiceId}`
    );
    if (ssoResult.success && ssoResult.data.redirect_url) {
      invoiceUrl = ssoResult.data.redirect_url;
    } else {
      // Fallback to plain client area
      invoiceUrl = whmcsUrl(whmcsRoutes.clientArea);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 520 }}>
      <div style={{ marginBottom: "1.5rem" }}>
        {/* Green tick icon */}
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true" style={{ marginBottom: "1rem" }}>
          <circle cx="20" cy="20" r="19.25" stroke="var(--color-primary)" strokeWidth="1.5" />
          <polyline points="12,21 17.5,27 28,13" stroke="var(--color-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h2 style={{ marginBottom: "0.5rem", fontSize: "var(--text-xl)" }}>Order received</h2>
        <p style={{ color: "var(--color-muted)", marginBottom: "1rem" }}>
          Your order has been placed and is awaiting payment confirmation. Setup begins once payment is confirmed.
        </p>
      </div>

      {(orderId || invoiceId) && (
        <dl style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "1.5rem", fontSize: "var(--text-sm)" }}>
          {orderId && (
            <>
              <dt style={{ color: "var(--color-muted)", fontWeight: 600 }}>Order number</dt>
              <dd style={{ marginLeft: 0, fontFamily: "var(--font-display)", fontWeight: 700 }}>#{orderId}</dd>
            </>
          )}
          {invoiceId && (
            <>
              <dt style={{ color: "var(--color-muted)", fontWeight: 600, marginTop: "0.5rem" }}>Invoice number</dt>
              <dd style={{ marginLeft: 0, fontFamily: "var(--font-display)", fontWeight: 700 }}>#{invoiceId}</dd>
            </>
          )}
        </dl>
      )}

      <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: "1.5rem" }}>
        To complete your order, please pay the invoice in the customer portal. If you have already paid, no further action is needed — our team will activate your service.
      </p>

      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        {invoiceUrl && (
          <a href={invoiceUrl} className="btn btn-primary">
            Pay invoice
          </a>
        )}
        <a href="/client-area" className="btn btn-secondary">
          Go to client area
        </a>
      </div>
    </div>
  );
}

export default function ConfirmedPage({ searchParams }: ConfirmedPageProps) {
  return (
    <>
      <Header />
      <main id="main-content">
        <section className="section" aria-labelledby="confirmed-heading" style={{ backgroundColor: "var(--color-bg)" }}>
          <div className="container">
            <Suspense fallback={<p style={{ color: "var(--color-muted)" }}>Loading…</p>}>
              <ConfirmedPageWrapper searchParams={searchParams} />
            </Suspense>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

async function ConfirmedPageWrapper({ searchParams }: ConfirmedPageProps) {
  const { order, invoice } = await searchParams;
  return <ConfirmedContent order={order} invoice={invoice} />;
}
