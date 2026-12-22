"use client";

import { useEffect, useState } from "react";

type ApplicationStatus = {
  application_reference: string;
  domain: string;
  status: string;
  review_notes: string | null;
  documents: Array<{ original_filename: string; mime_type: string; file_size: number; uploaded_at: string }>;
  payment_plan?: { package: string; payment_plan: string; payment_preference: string; installment_amount: number; currency: string; payment_status: string; invoice_id: number | null; payment_reference: string | null; notification_status?: string } | null;
};

export function EligibilityPendingStatus({ reference }: { reference: string }) {
  const [application, setApplication] = useState<ApplicationStatus | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function refresh() {
      try {
        const response = await fetch(`/api/school-eligibility/applications?reference=${encodeURIComponent(reference)}`, {
          cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "Unable to retrieve application status.");
        if (active) {
          setApplication(result.data);
          setError("");
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unable to retrieve application status.");
      } finally {
        if (active) setLoading(false);
      }
    }

    refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      active = false;
      if (timer) clearInterval(timer);
    };
  }, [reference]);

  const status = application?.status ?? "";
  const statusLabel: Record<string, string> = {
    submitted: "Pending review",
    draft: "Draft — action required",
    more_information_required: "More information required",
    approved: "Approved",
    rejected: "Not approved",
  };

  return (
    <section className="card" aria-live="polite">
      <p style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)", marginBottom: ".25rem" }}>APPLICATION REFERENCE</p>
      <p style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{reference}</p>
      {loading && !application ? <p role="status">Retrieving your application status…</p> : null}
      {error ? <p role="alert">{error}</p> : null}
      {application ? (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: ".65rem", flexWrap: "wrap", margin: "1rem 0" }}>
            <span style={{ fontWeight: 700, padding: ".35rem .7rem", borderRadius: "999px", background: "var(--color-surface, var(--color-bg))", border: "1px solid var(--color-border)" }}>
              {statusLabel[status] ?? status}
            </span>
            <span style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)" }}>{application.domain}</span>
          </div>
          {status === "submitted" && (
            <p>Your application has been received. The ElimuHost review team will assess the details and update this page when a decision is recorded. Further information may be requested during review. This is not domain registration approval. Any payment invoice and payment status are shown separately below.</p>
          )}
          {status === "draft" && (
            <p>Your application is saved as a draft and has not yet entered review. Please contact ElimuHost support and quote the reference above.</p>
          )}
          {status === "more_information_required" && (
            <div>
              <p>The review team needs additional information before it can complete the assessment.</p>
              {application.review_notes && <p><strong>Review team&apos;s note:</strong> {application.review_notes}</p>}
              <p>Please contact ElimuHost support quoting your application reference.</p>
            </div>
          )}
          {status === "approved" && (
            <p>Your school eligibility application has been approved. You can now continue with the next step in the .sc.ke domain process. Approval does not itself register the domain.</p>
          )}
          {status === "rejected" && (
            <p>Your school eligibility application was not approved. Please contact ElimuHost support quoting your application reference for clarification.</p>
          )}
          <p style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)" }}>This page checks for status updates automatically every 30 seconds while it remains open.</p>
          {application.payment_plan && (
            <div style={{ borderTop: "1px solid var(--color-border)", marginTop: "1rem", paddingTop: "1rem" }}>
              <h2 style={{ fontSize: "var(--text-base)" }}>Payment summary</h2>
              <p style={{ margin: ".25rem 0" }}>
                <strong>{application.payment_plan.package.charAt(0).toUpperCase()+application.payment_plan.package.slice(1)}</strong>
                {" · "}{application.payment_plan.payment_plan}{" · "}{application.payment_plan.currency}{" "}
                {Number(application.payment_plan.installment_amount).toLocaleString("en-KE",{minimumFractionDigits:2,maximumFractionDigits:2})}
              </p>
              <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)" }}>
                Payment status: {application.payment_plan.payment_status}
                {application.payment_plan.invoice_id ? ` · Invoice #${application.payment_plan.invoice_id}` : ""}
              </p>
              {application.payment_plan.payment_preference==="pay_now" && application.payment_plan.payment_status!=="paid" && !application.payment_plan.invoice_id && (
                <div role="status" style={{ fontSize: "var(--text-sm)" }}>
                  <p><strong>You selected: Pay the first instalment now.</strong></p>
                  <p>Online payment has not started, and no Paystack payment has been taken. Your application is submitted and your original Pay Now choice has been recorded. ElimuHost must resolve the billing issue before a KES invoice can be created and you can be redirected to Paystack. You do not need to submit another application.</p>
                </div>
              )}
              {application.payment_plan.payment_preference==="arrange_later" && application.payment_plan.payment_status!=="paid" && (
                <p style={{ fontSize: "var(--text-sm)" }}>You asked to arrange payment with Elimu TSO. The team will contact your school to agree on the payment arrangement.</p>
              )}
              {application.payment_plan.notification_status==="sent" && (
                <p style={{ fontSize: "var(--text-sm)" }}>
                  <strong>TSO notification:</strong> The server accepted the notification emails for both tso-registrations@elimu.co.ke and tso-other-services@elimu.co.ke. This confirms that the mail system accepted the messages; it does not independently confirm inbox delivery.
                </p>
              )}
              {application.payment_plan.notification_status && application.payment_plan.notification_status!=="sent" && (
                <p role="status" style={{ fontSize: "var(--text-sm)" }}>
                  <strong>TSO notification:</strong> Successful handoff to both team email addresses has not been confirmed. Please contact ElimuHost with your application reference.
                </p>
              )}
            </div>
          )}
          {application.documents.length > 0 && <h2 style={{ fontSize: "var(--text-base)", marginTop: "1.25rem" }}>Submitted documents</h2>}
          <ul style={{ paddingLeft: "1.25rem", fontSize: "var(--text-sm)" }}>
            {application.documents.map((doc, index) => <li key={index}>{doc.original_filename}</li>)}
          </ul>
        </>
      ) : null}
      <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap", marginTop: "1.25rem" }}>
        <a className="btn btn-secondary" href="/client-area">Client area</a>
        <a className="btn btn-ghost" href={application ? `/school-eligibility?domain=${encodeURIComponent(application.domain)}&package=${encodeURIComponent(application.payment_plan?.package || "growth")}&reference=${encodeURIComponent(reference)}` : "/school-eligibility"}>Edit application</a>
        <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>Refresh status</button>
      </div>
    </section>
  );
}
