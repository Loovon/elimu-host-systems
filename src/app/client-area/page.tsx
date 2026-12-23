import Link from "next/link";
import { Suspense }            from "react";
import { redirect }            from "next/navigation";
import { connection }          from "next/server";
import { getSession }          from "@/lib/whmcs/session";
import { bridgePost }          from "@/lib/whmcs/client";
import { getClientsDetails, getClientsProducts, getInvoices, createSsoToken, type WhmcsClientProduct, type WhmcsInvoice } from "@/lib/whmcs/actions";
import { whmcsUrl, whmcsRoutes } from "@/lib/integrations";
import { Header }              from "@/components/header";
import { Footer }              from "@/components/footer";
import { LogoutButton }        from "./logout-button";

export const metadata = {
  title: "Client Area | ElimuHost Systems",
};

// This page depends on the signed-in cookie and live WHMCS bridge responses.
// connection() below opts this request-specific subtree out of prerendering.

// --------------------------------------------------------------------------
// Auth guard + data fetch
// --------------------------------------------------------------------------

async function ClientAreaContent() {
  // Ensure session reads and bridge fetches happen only for an incoming request.
  await connection();
  const session = await getSession();
  if (!session) redirect("/login");

  const [detailsResult, productsResult, invoicesResult, applicationsResult] = await Promise.all([
    getClientsDetails(session.clientId),
    getClientsProducts(session.clientId),
    getInvoices(session.clientId),
    bridgePost<{ applications: Array<{
      application_reference: string;
      domain: string;
      status: string;
      review_notes: string | null;
      created_at: string;
      updated_at: string;
      school_type?: string;
    }> }>("GetSchoolEligibilityApplicationsForClient", { client_id: session.clientId }),
  ]);

  const applicationServices = applicationsResult.success
    ? await Promise.all(applicationsResult.data.applications.map(async (application) => {
        const planResult = await bridgePost<{
          package: string;
          payment_plan: string;
          payment_preference: string;
          installment_amount: string | number;
          currency: string;
          payment_status: string;
        }>("GetSchoolEligibilityPaymentPlan", {
          client_id: session.clientId,
          application_reference: application.application_reference,
        });
        return { ...application, paymentPlan: planResult.success ? planResult.data : null };
      }))
    : [];

  const client = detailsResult.success ? detailsResult.data : null;

  const services = productsResult.success
    ? (Array.isArray(productsResult.data.products?.product)
        ? productsResult.data.products.product
        : productsResult.data.products?.product
          ? [productsResult.data.products.product as WhmcsClientProduct]
          : [])
    : [] as WhmcsClientProduct[];

  const invoices = invoicesResult.success
    ? (Array.isArray(invoicesResult.data.invoices?.invoice)
        ? invoicesResult.data.invoices.invoice
        : invoicesResult.data.invoices?.invoice
          ? [invoicesResult.data.invoices.invoice as WhmcsInvoice]
          : [])
    : [] as WhmcsInvoice[];

  // SSO link to client area home
  const ssoResult = await createSsoToken(session.clientId, "clientarea:home");
  const portalUrl = ssoResult.success
    ? ssoResult.data.redirect_url
    : whmcsUrl(whmcsRoutes.clientArea);

  const name = client
    ? `${String((client as Record<string, unknown>).firstname ?? "")} ${String((client as Record<string, unknown>).lastname ?? "")}`.trim()
    : null;

  const clientEmail = client ? String((client as Record<string, unknown>).email ?? "") : "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2.5rem" }}>
      {/* Header row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ marginBottom: "0.25rem" }}>
            {name ? `Welcome back, ${name.split(" ")[0]}` : "Client Area"}
          </h1>
          {client && (
            <p style={{ color: "var(--color-muted)", marginBottom: 0, fontSize: "var(--text-sm)" }}>
              {clientEmail}
            </p>
          )}
        </div>
        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
          {portalUrl && (
            <a href={portalUrl} className="btn btn-secondary btn-sm">
              Manage account
            </a>
          )}
          <LogoutButton />
        </div>
      </div>

      {/* School eligibility applications — persistent entry point for review tracking */}
      <section aria-labelledby="school-applications-heading">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: ".75rem", marginBottom: "1rem" }}>
          <h2 id="school-applications-heading" style={{ margin: 0, fontSize: "var(--text-xl)" }}>School domain applications</h2>
          <Link href="/#domains" className="btn btn-secondary btn-sm">Apply for a domain</Link>
        </div>
        {!applicationsResult.success ? (
          <div className="card" style={{ padding: "1.25rem" }}>
            <p style={{ margin: 0, color: "var(--color-muted)" }}>Your school applications could not be loaded right now. Please refresh this page shortly.</p>
          </div>
        ) : applicationsResult.data.applications.length === 0 ? (
          <div className="card" style={{ padding: "1.25rem" }}>
            <p style={{ margin: "0 0 .75rem", color: "var(--color-muted)" }}>You have no school domain applications yet. Applications you submit will appear here so you can return to their review status at any time.</p>
            <Link href="/#domains" className="btn btn-primary btn-sm">Find a .sc.ke domain</Link>
          </div>
        ) : (
          <div style={{ display: "grid", gap: ".75rem" }}>
            {applicationsResult.data.applications.map((application) => {
              const labels: Record<string, string> = {
                submitted: "Pending review",
                draft: "Draft — action required",
                more_information_required: "More information required",
                approved: "Approved",
                rejected: "Not approved",
              };
              return (
                <article key={application.application_reference} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", padding: "1rem 1.25rem" }}>
                  <div>
                    <p style={{ fontWeight: 700, marginBottom: ".2rem" }}>{application.domain}</p>
                    <p style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)", margin: 0 }}>
                      Reference: {application.application_reference}
                    </p>
                    <p style={{ fontSize: "var(--text-sm)", margin: ".4rem 0 0" }}>
                      Status: <strong>{labels[application.status] ?? application.status}</strong>
                    </p>
                    {application.review_notes && (
                      <p style={{ fontSize: "var(--text-sm)", margin: ".4rem 0 0" }}>
                        <strong>Review team&apos;s response:</strong> {application.review_notes}
                      </p>
                    )}
                  </div>
                  <a
                    href={`/school-eligibility/pending?reference=${encodeURIComponent(application.application_reference)}`}
                    className="btn btn-primary btn-sm"
                  >
                    View application
                  </a>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Services */}
      <div>
        <h2 style={{ marginBottom: "1rem", fontSize: "var(--text-xl)" }}>Your services</h2>
        {services.length === 0 && applicationServices.length === 0 ? (
          <div className="card" style={{ padding: "1.5rem" }}>
            <p style={{ color: "var(--color-muted)", marginBottom: "0.75rem" }}>
              You don&apos;t have any services or school website packages yet.
            </p>
            <a href="/hosting" className="btn btn-primary btn-sm">Browse hosting plans</a>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "1rem" }}>
            {applicationServices.map((application) => {
              const plan = application.paymentPlan;
              const packageNames: Record<string, string> = {
                core: "Core Package", growth: "Growth Package", excellence: "Excellence Package",
                to_be_confirmed: "Package to be confirmed",
              };
              const planNames: Record<string, string> = {
                annual: "Annual (1 installment)", termly: "Termly (3 installments)",
                monthly: "Monthly (12 installments)",
              };
              const schoolTypes: Record<string, string> = {
                private: "Private School", public: "Public School",
                faith_based: "Faith-based School", other: "Other School",
              };
              return (
                <article key={application.application_reference} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem", padding: "1.25rem" }}>
                  <div>
                    <p style={{ fontFamily: "var(--font-display)", fontWeight: 600, marginBottom: ".25rem" }}>
                      {(application.school_type && schoolTypes[application.school_type]) || application.school_type || "School Website"}
                      {plan ? " · " + (packageNames[plan.package] || plan.package) : ""}
                    </p>
                    <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: ".35rem" }}>{application.domain}</p>
                    <p style={{ fontSize: "var(--text-sm)", margin: 0 }}>
                      {plan ? (planNames[plan.payment_plan] || plan.payment_plan) : "Package and payment schedule details unavailable"}
                    </p>
                    {plan && (
                      <p style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)", margin: ".35rem 0 0" }}>
                        {plan.currency} {Number(plan.installment_amount).toLocaleString("en-KE")} per installment · {plan.payment_preference === "pay_now" ? "Online payment selected" : "Payment arrangement requested"}
                      </p>
                    )}
                    <p style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)", margin: ".35rem 0 0" }}>
                      Application status: <strong>{application.status.replaceAll("_", " ")}</strong>
                    </p>
                  </div>
                  <a href={"/school-eligibility/pending?reference=" + encodeURIComponent(application.application_reference)} className="btn btn-secondary btn-sm">View application</a>
                </article>
              );
            })}
            {services.map((s) => (
              <div key={s.id} className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
                <div>
                  <p style={{ fontFamily: "var(--font-display)", fontWeight: 600, marginBottom: "0.25rem" }}>{s.name}</p>
                  {s.domain && <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: "0.25rem" }}>{s.domain}</p>}
                  <p style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)", marginBottom: 0 }}>
                    Status: <strong>{s.status}</strong>
                    {s.nextduedate && ` · Next due: ${s.nextduedate}`}
                  </p>
                </div>
                <ServiceManageButton clientId={session.clientId} />
              </div>
            ))}
          </div>
        )}
        <style>{`
          @media (min-width: 768px) {
            .services-grid { grid-template-columns: repeat(2, 1fr) !important; }
          }
        `}</style>
      </div>

      {/* Invoices */}
      <div>
        <h2 style={{ marginBottom: "1rem", fontSize: "var(--text-xl)" }}>Invoices</h2>
        {invoices.length === 0 ? (
          <p style={{ color: "var(--color-muted)" }}>No invoices found.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {invoices.slice(0, 10).map((inv) => (
              <InvoiceRow key={inv.id} clientId={session.clientId} invoice={inv} />
            ))}
          </div>
        )}
        {invoices.length > 10 && (
          <p style={{ marginTop: "0.75rem", fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
            Showing 10 of {invoices.length} invoices.{" "}
            {portalUrl && <a href={portalUrl}>View all in Customer Portal</a>}
          </p>
        )}
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------
// Sub-components
// --------------------------------------------------------------------------

async function ServiceManageButton({ clientId }: { clientId: number }) {
  const sso = await createSsoToken(clientId, "clientarea:services");
  const href = sso.success ? sso.data.redirect_url : whmcsUrl(whmcsRoutes.clientArea);
  if (!href) return null;
  return (
    <a href={href} className="btn btn-ghost btn-sm">Manage</a>
  );
}

async function InvoiceRow({ clientId, invoice }: { clientId: number; invoice: WhmcsInvoice }) {
  const status = invoice.status.toLowerCase();
  const isUnpaid = status === "unpaid";

  let payUrl: string | null = null;
  if (isUnpaid && invoice.id) {
    const sso = await createSsoToken(clientId, `clientarea:invoice&invoiceid=${invoice.id}`);
    payUrl = sso.success ? sso.data.redirect_url : whmcsUrl(whmcsRoutes.clientArea);
  }

  const statusColor = status === "paid" ? "var(--color-primary)" : status === "unpaid" ? "#C0392B" : "var(--color-muted)";

  return (
    <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", padding: "1rem 1.25rem" }}>
      <div>
        <p style={{ fontFamily: "var(--font-display)", fontWeight: 600, marginBottom: "0.125rem", fontSize: "var(--text-sm)" }}>
          Invoice #{invoice.id}
        </p>
        <p style={{ fontSize: "var(--text-xs)", color: "var(--color-muted)", marginBottom: 0 }}>
          Due: {invoice.duedate} · Total: {invoice.total}
        </p>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <span style={{ fontSize: "var(--text-xs)", fontWeight: 600, color: statusColor, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          {invoice.status}
        </span>
        {isUnpaid && payUrl && (
          <a href={payUrl} className="btn btn-primary btn-sm">Pay now</a>
        )}
      </div>
    </div>
  );
}

// --------------------------------------------------------------------------
// Page
// --------------------------------------------------------------------------

export default function ClientAreaPage() {
  return (
    <>
      <Header />
      <main id="main-content">
        <section className="section" style={{ backgroundColor: "var(--color-bg)" }}>
          <div className="container">
            <Suspense fallback={<p style={{ color: "var(--color-muted)" }} aria-live="polite">Loading your account…</p>}>
              <ClientAreaContent />
            </Suspense>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
