import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "Terms of Service (Draft) | ElimuHost Systems",
  description: "Terms of service for ElimuHost Systems — draft, pending legal review.",
};

export default function TermsPage() {
  return (
    <>
      <Header />
      <main
        id="main-content"
        style={{ flex: 1 }}
      >
        <div className="container section" style={{ maxWidth: 720, marginInline: "auto" }}>
          {/* Draft notice */}
          <div
            role="note"
            aria-label="Document status"
            style={{
              display: "inline-block",
              marginBottom: "2rem",
              padding: "0.375rem 0.75rem",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--color-border)",
              backgroundColor: "var(--color-surface)",
              fontSize: "var(--text-sm)",
              fontFamily: "var(--font-display)",
              fontWeight: 600,
              color: "var(--color-muted)",
              letterSpacing: "0.04em",
            }}
          >
            Draft — pending legal review
          </div>

          <h1 style={{ marginBottom: "0.5rem" }}>Terms of Service</h1>
          <p
            style={{
              color: "var(--color-muted)",
              fontSize: "var(--text-sm)",
              marginBottom: "2.5rem",
            }}
          >
            This document is a draft and has not been reviewed or approved.
            It does not constitute binding terms of service. The final version
            will be published before any services become available for purchase.
          </p>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "1.75rem",
              color: "var(--color-text)",
            }}
          >
            <section aria-labelledby="terms-scope">
              <h2 id="terms-scope" style={{ marginBottom: "0.5rem", fontSize: "var(--text-xl)" }}>
                Scope
              </h2>
              <p style={{ color: "var(--color-muted)" }}>
                These terms will govern the use of services provided by
                ElimuHost Systems. The specific terms will be finalised
                before ordering opens.
              </p>
            </section>

            <section aria-labelledby="terms-services">
              <h2 id="terms-services" style={{ marginBottom: "0.5rem", fontSize: "var(--text-xl)" }}>
                Services
              </h2>
              <p style={{ color: "var(--color-muted)" }}>
                ElimuHost Systems intends to offer domain registration, web
                hosting, and business email services. Full service descriptions,
                acceptable use conditions, and service levels will be set out
                in the final terms.
              </p>
            </section>

            <section aria-labelledby="terms-payment">
              <h2 id="terms-payment" style={{ marginBottom: "0.5rem", fontSize: "var(--text-xl)" }}>
                Payment and billing
              </h2>
              <p style={{ color: "var(--color-muted)" }}>
                Payment terms, billing cycles, and refund conditions will be
                confirmed once pricing and payment systems are established.
              </p>
            </section>

            <section aria-labelledby="terms-law">
              <h2 id="terms-law" style={{ marginBottom: "0.5rem", fontSize: "var(--text-xl)" }}>
                Governing law
              </h2>
              <p style={{ color: "var(--color-muted)" }}>
                These terms will be governed by the laws of Kenya.
                The final terms will specify the applicable jurisdiction
                and dispute resolution process.
              </p>
            </section>

            <section aria-labelledby="terms-contact">
              <h2 id="terms-contact" style={{ marginBottom: "0.5rem", fontSize: "var(--text-xl)" }}>
                Contact
              </h2>
              <p style={{ color: "var(--color-muted)" }}>
                For questions about this draft, use the{" "}
                <Link href="/#contact">contact form</Link>.
              </p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
