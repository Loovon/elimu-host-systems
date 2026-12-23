import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { getSession } from "@/lib/whmcs/session";
import { getPaystackPayment, getExternalTsoPaystackPayment, notifyVerifiedTsoPaystackPayment } from "@/lib/whmcs/actions";
import { redirect, notFound } from "next/navigation";

export const instant = false;

export const metadata = {
  title: "TSO Payment Status | ElimuHost",
  description: "Check your Elimu TSO package payment.",
};

type Props = { searchParams: Promise<{ reference?: string }> };

export default async function TsoPaymentStatusPage({ searchParams }: Props) {
  const { reference = "" } = await searchParams;
  if (!/^EH-(?:TSO-)?\d+-[0-9a-f-]{36}$/i.test(reference)) notFound();

  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/school-eligibility/payment-status?reference=${reference}`)}`);

  let payment: { client_id:number; status:string; amount_subunit:number };
  if (reference.startsWith("EH-TSO-")) {
    const external = await getExternalTsoPaystackPayment(reference);
    if (!external.success || external.data.client_id !== session.clientId) notFound();
    payment = external.data;
  } else {
    const legacy = await getPaystackPayment(reference);
    if (!legacy.success || legacy.data.client_id !== session.clientId || legacy.data.payment_type !== "tso") notFound();
    payment = legacy.data;
  }

  // Opening the authenticated status page retries any recipient notification
  // that was previously partial. The bridge tracks each recipient separately.
  if (reference.startsWith("EH-TSO-") && payment.status === "succeeded") {
    const notification = await notifyVerifiedTsoPaystackPayment(reference);
    if (!notification.success || !notification.data.sent) {
      console.error("[TSO payment] Notification remains pending for", reference);
    }
  }

  const state = payment.status;
  const successful = state === "succeeded";
  const pending = state === "initialized" || state === "processing";
  const title = successful ? "First instalment received"
    : state === "reconciliation_required" ? "Payment under review"
    : pending ? "Payment confirmation pending" : "Payment status unavailable";

  return <>
    <Header />
    <main id="main-content" className="section" style={{ backgroundColor: "var(--color-bg)" }}>
      <div className="container" style={{ maxWidth: 680 }}>
        <section className="card" aria-live="polite">
          <p className="eyebrow">ELIMU TSO · PAYMENT</p>
          <h1 style={{ marginBottom: ".75rem" }}>{title}</h1>
          <p style={{ color: "var(--color-muted)" }}>
            {successful
              ? "Your first instalment has been verified directly with Paystack and recorded in ElimuHost. Your school eligibility review remains a separate step; this payment does not register the domain or activate a school site."
              : state === "reconciliation_required"
                ? "We are checking this transaction against the payment records. Please do not pay again. The team will contact you if anything else is needed."
                : pending
                  ? "Paystack has not yet completed the full confirmation process. Please do not start another payment. Refresh this page shortly."
                  : "We could not confirm the current payment state. Please contact ElimuHost support before trying to pay again."}
          </p>
          <dl style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: ".75rem", marginTop: "1.25rem" }}>
            <div><dt style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)" }}>Payment reference</dt><dd style={{ overflowWrap: "anywhere" }}>{reference}</dd></div>
            <div><dt style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)" }}>Payment status</dt><dd>{state}</dd></div>
            <div><dt style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)" }}>Amount</dt><dd>KSh {(payment.amount_subunit / 100).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</dd></div>
          </dl>
          <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)", marginTop: "1rem" }}>
            Eligibility approval, future instalments, and .sc.ke domain registration are handled separately. Production registration remains disabled until KeNIC confirms the OT&amp;E/sandbox process.
          </p>
          <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap", marginTop: "1.25rem" }}>
            <a className="btn btn-primary" href="/client-area">Client area</a>
            <a className="btn btn-ghost" href="/school-eligibility">School eligibility</a>
          </div>
        </section>
      </div>
    </main>
    <Footer />
  </>;
}
