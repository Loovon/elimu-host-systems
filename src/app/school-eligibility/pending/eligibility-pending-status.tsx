"use client";

import { useEffect, useState } from "react";

type ApplicationStatus = {
  application_reference: string;
  domain: string;
  status: string;
  review_notes: string | null;
  documents: Array<{ original_filename: string; mime_type: string; file_size: number; uploaded_at: string }>;
};

export function EligibilityPendingStatus({ reference }: { reference: string }) {
  const [application, setApplication] = useState<ApplicationStatus | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setInterval> | undefined;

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
    timer = setInterval(refresh, 30000);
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
            <p>Your application has been received. The ElimuHost review team will assess the details and update this page when a decision is recorded. Further information may be requested during review. This is not domain registration approval and no invoice has been created.</p>
          )}
          {status === "draft" && (
            <p>Your application is saved as a draft and has not yet entered review. Please contact ElimuHost support and quote the reference above.</p>
          )}
          {status === "more_information_required" && (
            <div>
              <p>The review team needs additional information before it can complete the assessment.</p>
              {application.review_notes && <p><strong>Review team's note:</strong> {application.review_notes}</p>}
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
          {application.documents.length > 0 && <h2 style={{ fontSize: "var(--text-base)", marginTop: "1.25rem" }}>Submitted documents</h2>}
          <ul style={{ paddingLeft: "1.25rem", fontSize: "var(--text-sm)" }}>
            {application.documents.map((doc, index) => <li key={index}>{doc.original_filename}</li>)}
          </ul>
        </>
      ) : null}
      <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap", marginTop: "1.25rem" }}>
        <a className="btn btn-secondary" href="/client-area">Client area</a>
        <a className="btn btn-ghost" href="/school-eligibility">Back to eligibility</a>
        <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>Refresh status</button>
      </div>
    </section>
  );
}
