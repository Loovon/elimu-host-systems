import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "Privacy Policy (Draft) | ElimuHost Systems",
  description: "Privacy policy for ElimuHost Systems — draft, pending legal review.",
};

export default function PrivacyPage() {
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

          <h1 style={{ marginBottom: "0.5rem" }}>Privacy Policy</h1>
          <p
            style={{
              color: "var(--color-muted)",
              fontSize: "var(--text-sm)",
              marginBottom: "2.5rem",
            }}
          >
            This document is a draft and has not been reviewed or approved.
            It does not constitute a binding privacy policy. The final version
            will be published before any data collection or processing begins.
          </p>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "1.75rem",
              color: "var(--color-text)",
            }}
          >
            <section aria-labelledby="privacy-scope">
              <h2 id="privacy-scope" style={{ marginBottom: "0.5rem", fontSize: "var(--text-xl)" }}>
                Scope
              </h2>
              <p style={{ color: "var(--color-muted)" }}>
                This policy will describe how ElimuHost Systems collects, uses,
                and protects personal information. The specific practices will
                be determined once the data processing activities of the service
                are finalised.
              </p>
            </section>

            <section aria-labelledby="privacy-collection">
              <h2 id="privacy-collection" style={{ marginBottom: "0.5rem", fontSize: "var(--text-xl)" }}>
                Information we collect
              </h2>
              <p style={{ color: "var(--color-muted)" }}>
                Details of what information is collected will be confirmed in
                the final version of this policy. No data is currently collected
                through this website.
              </p>
            </section>

            <section aria-labelledby="privacy-use">
              <h2 id="privacy-use" style={{ marginBottom: "0.5rem", fontSize: "var(--text-xl)" }}>
                How we use information
              </h2>
              <p style={{ color: "var(--color-muted)" }}>
                The purposes for which information will be used will be set out
                in the final policy, in accordance with applicable Kenyan data
                protection law.
              </p>
            </section>

            <section aria-labelledby="privacy-contact">
              <h2 id="privacy-contact" style={{ marginBottom: "0.5rem", fontSize: "var(--text-xl)" }}>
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
