import { Suspense }       from "react";
import Link              from "next/link";
import { getLivePlans }  from "@/lib/whmcs/catalogue";
import { getSession }    from "@/lib/whmcs/session";
import { Header }        from "@/components/header";
import { Footer }        from "@/components/footer";
import type { LivePlan } from "@/lib/whmcs/catalogue";

export const metadata = {
  title: "Web Hosting Plans | ElimuHost Systems",
  description:
    "Compare Starter, Business, and WordPress hosting plans. Prices pulled live from our billing system.",
};

function CheckIcon() {
  return (
    <svg
      width="16" height="16" viewBox="0 0 16 16" fill="none"
      aria-hidden="true" style={{ flexShrink: 0, marginTop: "0.125rem" }}
    >
      <circle cx="8" cy="8" r="7.25" stroke="var(--color-primary)" strokeWidth="1.5" />
      <polyline points="4.5,8.5 7,11 11.5,5.5" stroke="var(--color-primary)"
        strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PlanCard({ plan, isSignedIn }: { plan: LivePlan; isSignedIn: boolean }) {
  const ctaHref = plan.whmcsLive && plan.whmcsProductId != null && isSignedIn
    ? `/cart?pid=${plan.whmcsProductId}`
    : plan.whmcsLive && plan.whmcsProductId != null && !isSignedIn
    ? `/register?next=/cart?pid=${plan.whmcsProductId}`
    : plan.cta.href;

  const ctaLabel = plan.whmcsLive
    ? isSignedIn ? "Add to cart" : "Get started"
    : plan.cta.label;

  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div>
        <h3 style={{ marginBottom: "0.25rem" }}>{plan.name}</h3>
        <p style={{ color: "var(--color-muted)", fontSize: "var(--text-sm)", marginBottom: 0, maxWidth: "none" }}>
          {plan.description}
        </p>
      </div>

      <div style={{ borderTop: "1px solid var(--color-border)", paddingTop: "1rem" }}>
        <p style={{ fontSize: "var(--text-sm)", fontFamily: "var(--font-display)", fontWeight: 500, color: "var(--color-muted)", marginBottom: 0 }}>
          {plan.livePrice ?? plan.priceLabel}
        </p>
      </div>

      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.625rem", flex: 1 }}>
        {plan.features.map((f) => (
          <li key={f} style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem", fontSize: "var(--text-sm)", color: "var(--color-text)", lineHeight: 1.5 }}>
            <CheckIcon />
            {f}
          </li>
        ))}
      </ul>

      <a href={ctaHref} className="btn btn-secondary" style={{ marginTop: "auto", justifyContent: "center" }}>
        {ctaLabel}
      </a>
    </div>
  );
}

async function PlanGrid() {
  const [plans, session] = await Promise.all([getLivePlans(), getSession()]);
  const isSignedIn = session !== null;
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "1.5rem" }}>
        {plans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} isSignedIn={isSignedIn} />
        ))}
      </div>
      <p style={{ marginTop: "1.5rem", fontSize: "var(--text-sm)", color: "var(--color-muted)" }}>
        Pricing is confirmed at the time of order.{" "}
        <Link href="/#contact">Contact us</Link> if you have any questions before ordering.
      </p>
      <style>{`
        @media (min-width: 1024px) {
          .plan-grid { grid-template-columns: repeat(3, 1fr) !important; }
        }
      `}</style>
    </>
  );
}

export default function HostingPage() {
  return (
    <>
      <Header />
      <main id="main-content">
        <section className="section" aria-labelledby="hosting-heading" style={{ backgroundColor: "var(--color-surface)" }}>
          <div className="container">
            <div style={{ marginBottom: "3rem" }}>
              <h1 id="hosting-heading" style={{ marginBottom: "0.5rem" }}>Web hosting plans</h1>
              <p style={{ color: "var(--color-muted)", maxWidth: "55ch" }}>
                Pick the plan that fits your site today. Moving between plans is straightforward as your needs change.
              </p>
            </div>
            <Suspense fallback={
              <p style={{ color: "var(--color-muted)" }} aria-live="polite">Loading plans…</p>
            }>
              <PlanGrid />
            </Suspense>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
