import { Suspense }      from "react";
import { redirect }      from "next/navigation";
import { getSession }    from "@/lib/whmcs/session";
import { getLivePlans }  from "@/lib/whmcs/catalogue";
import { Header }        from "@/components/header";
import { Footer }        from "@/components/footer";
import type { LivePlan } from "@/lib/whmcs/catalogue";

export const metadata = {
  title: "Your Cart | ElimuHost Systems",
};

interface CartPageProps {
  searchParams: Promise<{ pid?: string }>;
}

async function CartContent({ pidParam }: { pidParam: string | undefined }) {
  const session = await getSession();
  if (!session) {
    redirect(`/login?next=/cart${pidParam ? `?pid=${pidParam}` : ""}`);
  }

  // Re-fetch catalogue server-side — never trust client-sent price
  const plans = await getLivePlans();
  const pid   = parseInt(pidParam ?? "", 10);
  const plan: LivePlan | undefined = plans.find(
    (p) => p.whmcsProductId === pid && p.whmcsLive
  );

  if (!plan) {
    return (
      <div style={{ padding: "2rem 0" }}>
        <p style={{ color: "var(--color-muted)" }}>
          That product was not found or is not currently available.{" "}
          <a href="/hosting">Browse hosting plans</a>
        </p>
      </div>
    );
  }

  return (
    <div className="card" style={{ maxWidth: 520 }}>
      <h2 style={{ marginBottom: "1rem", fontSize: "var(--text-xl)" }}>Your cart</h2>
      <div style={{ borderBottom: "1px solid var(--color-border)", paddingBottom: "1rem", marginBottom: "1rem" }}>
        <p style={{ fontFamily: "var(--font-display)", fontWeight: 600, marginBottom: "0.25rem" }}>
          {plan.name}
        </p>
        <p style={{ fontSize: "var(--text-sm)", color: "var(--color-muted)", marginBottom: "0.25rem" }}>
          {plan.description}
        </p>
        <p style={{ fontSize: "var(--text-sm)", fontWeight: 500, color: "var(--color-text)", marginBottom: 0 }}>
          {plan.livePrice ?? plan.priceLabel}
        </p>
      </div>
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        <a
          href={`/checkout?pid=${plan.whmcsProductId}`}
          className="btn btn-primary"
        >
          Proceed to checkout
        </a>
        <a href="/hosting" className="btn btn-ghost">
          Change plan
        </a>
      </div>
    </div>
  );
}

export default function CartPage({ searchParams }: CartPageProps) {
  return (
    <>
      <Header />
      <main id="main-content">
        <section className="section" aria-labelledby="cart-heading" style={{ backgroundColor: "var(--color-bg)" }}>
          <div className="container">
            <h1 id="cart-heading" style={{ marginBottom: "2rem" }}>Cart</h1>
            <Suspense fallback={<p style={{ color: "var(--color-muted)" }}>Loading…</p>}>
              <CartContentWrapper searchParams={searchParams} />
            </Suspense>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

async function CartContentWrapper({ searchParams }: CartPageProps) {
  const { pid } = await searchParams;
  return <CartContent pidParam={pid} />;
}
