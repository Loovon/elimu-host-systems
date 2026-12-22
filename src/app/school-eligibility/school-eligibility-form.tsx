"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const MAX_FILE = 3 * 1024 * 1024;
const MAX_TOTAL = 3 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png"];

export function SchoolEligibilityForm({ domain, sector, packageName, reference }: { domain: string; sector: string; packageName: "core" | "growth" | "excellence"; reference?: string }) {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [restoring, setRestoring] = useState(Boolean(reference));
  const [savedApplication, setSavedApplication] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!reference) return;
    let active = true;
    fetch(`/api/school-eligibility/applications?reference=${encodeURIComponent(reference)}`, { cache: "no-store" })
      .then(async response => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "Unable to restore application.");
        if (!active) return;
        const data = result.data as Record<string, unknown>;
        setSavedApplication(data);
        const form = document.querySelector<HTMLFormElement>("#school-eligibility-edit-form");
        if (form) {
          for (const key of ["school_name","registration_number","school_email","school_phone","school_type","county","contact_name","contact_role"]) {
            const control = form.elements.namedItem(key) as HTMLInputElement | HTMLSelectElement | null;
            if (control && typeof data[key] === "string") control.value = String(data[key]);
          }
          const plan = form.elements.namedItem("payment_plan") as HTMLSelectElement | null;
          if (plan && data.payment_plan && typeof data.payment_plan === "object") {
            const saved = (data.payment_plan as Record<string, unknown>).payment_plan;
            if (typeof saved === "string") plan.value = saved;
          }
          const preference = form.elements.namedItem("payment_preference") as HTMLSelectElement | null;
          if (preference && data.payment_plan && typeof data.payment_plan === "object") {
            const saved = (data.payment_plan as Record<string, unknown>).payment_preference;
            if (typeof saved === "string") preference.value = saved;
          }
        }
      })
      .catch(error => { if (active) setMessage(error instanceof Error ? error.message : "Unable to restore application."); })
      .finally(() => { if (active) setRestoring(false); });
    return () => { active = false; };
  }, [reference]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    if (reference) {
      const body = Object.fromEntries(["school_name","registration_number","school_email","school_phone","school_type","county","contact_name","contact_role"].map(key => [key, String(data.get(key) ?? "")]));
      const response = await fetch("/api/school-eligibility/applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, application_reference: reference }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        setMessage(result.message || "Unable to update your application.");
        return;
      }
      router.push(`/school-eligibility/pending?reference=${encodeURIComponent(reference)}`);
      return;
    }
    const total = files.reduce((n, file) => n + file.size, 0);
    if (files.length > 5 || total > MAX_TOTAL ||
        files.some(file => file.size > MAX_FILE || !TYPES.includes(file.type))) {
      setMessage("Please check your files. Use up to five PDF, JPG or PNG files, with a combined size no greater than 3 MiB.");
      return;
    }
    data.set("domain", domain);
    data.set("package", packageName);
    files.forEach(file => data.append("documents", file));
    setBusy(true);
    try {
      const response = await fetch("/api/school-eligibility/applications", { method: "POST", body: data, cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Submission failed. Please try again.");
      const reference = result.data?.application_reference;
      if (!reference) throw new Error("The application was submitted, but we could not retrieve its reference. Please contact ElimuHost support.");
      if (result.data?.authorization_url) {
        window.location.assign(result.data.authorization_url);
        return;
      }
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

  const packageLabels = { core: "Core — KSh 35,000/year", growth: "Growth — KSh 50,000/year", excellence: "Excellence — KSh 75,000/year" } as const;

  return <form id="school-eligibility-edit-form" onSubmit={submit} noValidate>
    {restoring && <p role="status">Restoring your saved school application…</p>}
    {reference && <input type="hidden" name="application_reference" value={reference} />}
    <input type="hidden" name="package" value={packageName} />
    <div className="card" style={{ marginBottom: "1rem" }}>
      <h2 style={{ fontSize: "var(--text-lg)" }}>Selected TSO package</h2>
      <p style={{ fontWeight: 700, marginBottom: ".25rem" }}>{packageLabels[packageName]}</p>
      <p style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)" }}>Package pricing excludes VAT. The school website is hosted on ElimuCMS; no cPanel hosting account is created.</p>
    </div>
    <div className="card" style={{ marginBottom: "1rem" }}>
      <h2 style={{ fontSize: "var(--text-lg)" }}>School details</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: "1rem" }}>
        <label><span style={label}>Legal school name *</span><input name="school_name" required maxLength={180} style={input} /></label>
        <label><span style={label}>Registration / recognition number *</span><input name="registration_number" required maxLength={100} style={input} /></label>
        <label><span style={label}>Official school email *</span><input name="school_email" type="email" required maxLength={180} style={input} /></label>
        <label><span style={label}>School telephone *</span><input name="school_phone" type="tel" required maxLength={40} style={input} /></label>
        <label><span style={label}>School category *</span><select name="school_type" required defaultValue={sector === "private" ? "private" : "public"} style={input}><option value="public">Public school</option><option value="private">Private school</option><option value="faith_based">Faith-based school</option><option value="other">Other recognised institution</option></select></label>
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
      <h2 style={{ fontSize: "var(--text-lg)" }}>Payment preference</h2>
      <label style={{ display: "block", marginBottom: ".75rem" }}><span style={label}>How would you like to pay? *</span>
        <select name="payment_plan" required defaultValue="annual" style={input}>
          <option value="annual">Annually — full year</option>
          <option value="termly">Termly — 3 instalments per year</option>
          <option value="monthly">Monthly — 12 instalments per year</option>
        </select>
      </label>
      <label style={{ display: "block" }}><span style={label}>Payment timing *</span>
        <select name="payment_preference" required defaultValue="pay_now" style={input}>
          <option value="pay_now">Pay first instalment now (Paystack)</option>
          <option value="arrange_later">Arrange payment with Elimu TSO team</option>
        </select>
      </label>
      <p style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)", marginTop: ".75rem" }}>Choosing a payment plan does not mean payment has been received. Your eligibility review continues separately. No domain is registered at this stage.</p>
    </div>
    <div className="card" style={{ marginBottom: "1rem" }}>
      <h2 style={{ fontSize: "var(--text-lg)" }}>Supporting documents</h2>
      <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)" }}>Upload documents related to your school&apos;s registration or official recognition.</p>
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
    <button className="btn btn-primary" type="submit" disabled={busy || restoring} style={{ width: "100%" }}>{busy ? "Submitting securely…" : reference ? "Save application changes" : "Submit eligibility application"}</button>
    <p style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)", marginTop: ".75rem" }}>Your application will be reviewed by ElimuHost before any domain registration proceeds.</p>
  </form>;
}
