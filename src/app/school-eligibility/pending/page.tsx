import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { getSession } from "@/lib/whmcs/session";
import { EligibilityPendingStatus } from "./eligibility-pending-status";

export const metadata = {
  title: "Eligibility Application Status | ElimuHost",
  description: "Track the review status of your .sc.ke school eligibility application.",
};

type Props = { searchParams: Promise<{ reference?: string; already?: string }> };

async function PendingContent({ searchParams }: Props) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fschool-eligibility%2Fpending");

  const { reference = "" } = await searchParams;
  const validReference = /^ELU-[A-F0-9]{16}$/.test(reference);

  return (
    <>
      <Header />
      <main id="main-content" className="section" style={{ backgroundColor: "var(--color-bg)" }}>
        <div className="container" style={{ maxWidth: 760 }}>
          <h1 style={{ marginBottom: ".5rem" }}>School eligibility application</h1>
          <p style={{ color: "var(--color-muted)", marginBottom: "1.5rem" }}>
            Keep this page to follow your school&apos;s .sc.ke eligibility review and receive the review team&apos;s decision.
          </p>
          {validReference ? (
            <EligibilityPendingStatus reference={reference} />
          ) : (
            <div className="card">
              <h2 style={{ fontSize: "var(--text-lg)" }}>Application reference not found</h2>
              <p>Open this page using the application link provided after submission, or contact ElimuHost support.</p>
              <Link className="btn btn-primary" href="/client-area">Go to client area</Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

function PendingFallback() {
  return <main className="section"><div className="container">Loading application status…</div></main>;
}

export default function EligibilityPendingPage(props: Props) {
  return <Suspense fallback={<PendingFallback />}><PendingContent searchParams={props.searchParams} /></Suspense>;
}
