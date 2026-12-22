import { Suspense } from "react";
import Link from "next/link";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { getSession } from "@/lib/whmcs/session";
import { SchoolEligibilityForm } from "./school-eligibility-form";
import { validateDomain } from "@/lib/domain-validation";
import { isTsoPackage } from "@/lib/tso-packages";

export const metadata = {
  title: "School Eligibility | ElimuHost",
  description: "Submit school eligibility evidence for a .sc.ke domain application.",
};

type SchoolEligibilityPageProps = {
  searchParams: Promise<{ domain?: string; sector?: string; package?: string; reference?: string }>;
};

function SchoolEligibilityFallback() {
  return (
    <>
      <Header />
      <main id="main-content" className="section" style={{ backgroundColor: "var(--color-bg)" }}>
        <div className="container" style={{ maxWidth: 760 }}>
          <h1 style={{ marginBottom: ".5rem" }}>School eligibility verification</h1>
          <p role="status" style={{ color: "var(--color-muted)" }}>Loading your secure eligibility application…</p>
        </div>
      </main>
      <Footer />
    </>
  );
}

async function SchoolEligibilityContent({ searchParams }: SchoolEligibilityPageProps) {
  const { domain: raw = "", sector = "public", package: rawPackage = "growth", reference } = await searchParams;
  const selectedPackage = isTsoPackage(rawPackage) ? rawPackage : "growth";
  const validation = validateDomain(raw, ".sc.ke");
  const session = await getSession();

  return (
    <>
      <Header />
      <main id="main-content" className="section" style={{ backgroundColor: "var(--color-bg)" }}>
        <div className="container" style={{ maxWidth: 760 }}>
          <Link href="/#domains" className="btn btn-ghost btn-sm" style={{ marginBottom: "1rem" }}>← Back to domain search</Link>
          <h1 style={{ marginBottom: ".5rem" }}>School eligibility verification</h1>
          <p style={{ color: "var(--color-muted)", marginBottom: "1.5rem" }}>
            .sc.ke domains are intended for eligible schools. Submit your school&apos;s details so ElimuHost can review the application before registration checkout.
          </p>
          {!validation.valid ? (
            <div className="card">
              <h2 style={{ fontSize: "var(--text-lg)" }}>Choose your .sc.ke domain first</h2>
              <p>Search for the domain you want, then return here to continue your school&apos;s application.</p>
              <Link href="/#domains" className="btn btn-primary">Search .sc.ke domains</Link>
            </div>
          ) : !session ? (
            <div className="card">
              <h2 style={{ fontSize: "var(--text-lg)" }}>Sign in to submit documents</h2>
              <p>Your application will be linked to your ElimuHost account.</p>
              <div style={{ display: "flex", gap: ".75rem", flexWrap: "wrap" }}>
                <a className="btn btn-primary" href={`/login?next=${encodeURIComponent(`/school-eligibility?domain=${validation.normalised}&sector=${sector}&package=${selectedPackage}`)}`}>Sign in</a>
                <a className="btn btn-secondary" href={`/register?next=${encodeURIComponent(`/school-eligibility?domain=${validation.normalised}&sector=${sector}&package=${selectedPackage}`)}`}>Create account</a>
              </div>
            </div>
          ) : (
            <>
              <div className="card" style={{ marginBottom: "1rem", borderLeft: "4px solid var(--color-primary)" }}>
                <p style={{ color: "var(--color-muted)", fontSize: "var(--text-xs)", marginBottom: ".25rem" }}>DOMAIN APPLICATION</p>
                <p style={{ fontWeight: 700, fontSize: "var(--text-xl)", margin: 0 }}>{validation.normalised}</p>
              </div>
              <SchoolEligibilityForm domain={validation.normalised} sector={sector} packageName={selectedPackage} reference={reference} />
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function SchoolEligibilityPage(props: SchoolEligibilityPageProps) {
  return (
    <Suspense fallback={<SchoolEligibilityFallback />}>
      <SchoolEligibilityContent searchParams={props.searchParams} />
    </Suspense>
  );
}
