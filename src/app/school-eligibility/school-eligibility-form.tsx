"use client";

import { useState } from "react";

const MAX_FILE = 10 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png"];

export function SchoolEligibilityForm({ domain }: { domain: string }) {
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  const [reference, setReference] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const total = files.reduce((n, file) => n + file.size, 0);
    if (!files.length || files.length > 5 || total > 25 * 1024 * 1024 ||
        files.some(file => file.size > MAX_FILE || !TYPES.includes(file.type))) {
      setMessage("Attach 1–5 PDF, JPG or PNG files. Each must be 10 MB or less and the total must not exceed 25 MB.");
      return;
    }
    data.set("domain", domain);
    files.forEach(file => data.append("documents", file));
    setBusy(true);
    try {
      const response = await fetch("/api/school-eligibility/applications", { method: "POST", body: data, cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Submission failed. Please try again.");
      setReference(result.data?.application_reference || "");
      setDone(true);
      setMessage("Your documents have been submitted securely for review. This submission does not approve the school or create a payment invoice.");
      form.reset();
      setFiles([]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't submit your application.");
    } finally {
      setBusy(false);
    }
  }

  const input: React.CSSProperties = { width: "100%", padding: ".75rem", border: "1px solid var(--color-border)", borderRadius: "var(--radius-sm)", background: "var(--color-bg)", color: "var(--color-text)", font: "inherit" };
  const label: React.CSSProperties = { display: "block", fontWeight: 600, fontSize: "var(--text-sm)", marginBottom: ".35rem" };

  return <form onSubmit={submit} noValidate>
    <div className="card" style={{ marginBottom: "1rem" }}>
      <h2 style={{ fontSize: "var(--text-lg)" }}>School details</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "1rem" }}>
        <label><span style={label}>Legal school name *</span><input name="school_name" required maxLength={180} style={input} /></label>
        <label><span style={label}>Registration / recognition number *</span><input name="registration_number" required maxLength={100} style={input} /></label>
        <label><span style={label}>Official school email *</span><input name="school_email" type="email" required maxLength={180} style={input} /></label>
        <label><span style={label}>School telephone *</span><input name="school_phone" type="tel" required maxLength={40} style={input} /></label>
        <label><span style={label}>School category *</span><select name="school_type" required style={input}><option value="">Select category</option><option value="public">Public school</option><option value="private">Private school</option><option value="faith_based">Faith-based school</option><option value="other">Other recognised institution</option></select></label>
        <label><span style={label}>County *</span><input name="county" required maxLength={80} style={input} placeholder="e.g. Kiambu" /></label>
      </div>
    </div>
    <div className="card" style={{ marginBottom: "1rem" }}>
      <h2 style={{ fontSize: "var(--text-lg)" }}>Authorised school contact</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "1rem" }}>
        <label><span style={label}>Full name *</span><input name="contact_name" required maxLength={120} style={input} autoComplete="name" /></label>
        <label><span style={label}>Role / designation *</span><input name="contact_role" required maxLength={100} style={input} placeholder="e.g. Headteacher, Director" /></label>
      </div>
    </div>
    <div className="card" style={{ marginBottom: "1rem" }}>
      <h2 style={{ fontSize: "var(--text-lg)" }}>Eligibility documents</h2>
      <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)" }}>Attach proof of the school's registration or official recognition. ElimuHost may request additional evidence during review.</p>
      <div role="note" style={{ padding: ".85rem", border: "1px solid var(--color-border)", borderRadius: "var(--radius-sm)", marginBottom: "1rem", fontSize: "var(--text-sm)" }}>
        <strong>Important:</strong> This is an initial evidence checklist. The final .sc.ke document requirements remain subject to KeNIC confirmation.
      </div>
      <label style={{ display: "block", padding: "1rem", border: "1px dashed var(--color-border)", borderRadius: "var(--radius-sm)" }}>
        <span style={{ display: "block", fontWeight: 600, marginBottom: ".4rem" }}>Select supporting files *</span>
        <span style={{ display: "block", color: "var(--color-muted)", fontSize: "var(--text-xs)", marginBottom: ".5rem" }}>PDF, JPG or PNG · up to 5 files · 10 MB each · 25 MB total</span>
        <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={event => setFiles(Array.from(event.target.files || []))} />
      </label>
      {files.length > 0 && <ul style={{ fontSize: "var(--text-sm)", paddingLeft: "1.25rem" }}>{files.map((file, i) => <li key={i}>{file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)</li>)}</ul>}
    </div>
    {message && <div role={done ? "status" : "alert"} className="card" style={{ marginBottom: "1rem" }}><p style={{ margin: 0 }}>{message}</p>{reference && <p style={{ fontWeight: 700, marginBottom: 0 }}>Application reference: {reference}</p>}</div>}
    <button className="btn btn-primary" type="submit" disabled={busy || done} style={{ width: "100%" }}>{busy ? "Submitting securely…" : done ? "Application submitted" : "Submit eligibility application"}</button>
    <p style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)", marginTop: ".75rem" }}>Documents are for private eligibility review and must not be publicly accessible. Submission alone does not approve the school, create an invoice or register the domain.</p>
  </form>;
}
