"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const MAX_FILE = 3 * 1024 * 1024;
const MAX_TOTAL = 3 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png"];

export function SchoolEligibilityForm({ domain, sector, packageName }: { domain: string; sector: string; packageName: string }) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const total = files.reduce((n, file) => n + file.size, 0);
    if (files.length > 5 || total > MAX_TOTAL ||
        files.some(file => file.size > MAX_FILE || !TYPES.includes(file.type))) {
      setMessage("Please check your files. Use up to five PDF, JPG or PNG files, with a combined size no greater than 3 MiB.");
      return;
    }
    data.set("domain", domain);\n    data.set("school_type", sector === "private" ? "private" : "public");\n    data.set("package", packageName);
    files.forEach(file => data.append("documents", file));
    setBusy(true);
    try {
      const response = await fetch("/api/school-eligibility/applications", { method: "POST", body: data, cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Submission failed. Please try again.");
      const reference = result.data?.application_reference;
      if (!reference) throw new Error("The application was submitted, but we could not retrieve its reference. Please contact ElimuHost support.");
      form.reset();
      setFiles([]);
      router.push(`/school-eligibility/pending?reference=${encodeURIComponent(reference)}${result.data?.already_submitted ? "&already=1" : ""}`);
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
      <h2 style={{ fontSize: "var(--text-lg)" }}>Supporting documents</h2>
      <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)" }}>Upload documents related to your school's registration or official recognition.</p>
      <div role="note" style={{ padding: ".85rem", border: "1px solid var(--color-border)", borderRadius: "var(--radius-sm)", marginBottom: "1rem", fontSize: "var(--text-sm)" }}>
        <strong>Important:</strong> This is an initial evidence checklist. The final .sc.ke document requirements remain subject to KeNIC confirmation.
      </div>
      <label style={{ display: "block", padding: "1rem", border: "1px dashed var(--color-border)", borderRadius: "var(--radius-sm)" }}>
        <span style={{ display: "block", fontWeight: 600, marginBottom: ".4rem" }}>Choose files</span>
        <span style={{ display: "block", color: "var(--color-muted)", fontSize: "var(--text-xs)", marginBottom: ".5rem" }}>PDF, JPG or PNG · up to 5 files · 3 MiB combined total (temporary transfer limit)</span>
        <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={event => setFiles(Array.from(event.target.files || []))} />
      </label>
      {files.length > 0 && <ul style={{ fontSize: "var(--text-sm)", paddingLeft: "1.25rem" }}>{files.map((file, i) => <li key={i}>{file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)</li>)}</ul>}
    </div>
    {message && <div role="alert" className="card" style={{ marginBottom: "1rem" }}><p style={{ margin: 0 }}>{message}</p></div>}
    <button className="btn btn-primary" type="submit" disabled={busy} style={{ width: "100%" }}>{busy ? "Submitting securely…" : "Submit eligibility application"}</button>
    <p style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)", marginTop: ".75rem" }}>Your application will be reviewed by ElimuHost before any domain registration proceeds.</p>
  </form>;
}
