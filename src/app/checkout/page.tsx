import { Suspense }        from "react";
import { redirect }        from "next/navigation";
import { getSession }      from "@/lib/whmcs/session";
import { getLivePlans }    from "@/lib/whmcs/catalogue";
import { getPaymentMethods } from "@/lib/whmcs/actions";
import { Header }          from "@/components/header";
import { Footer }          from "@/components/footer";
import { CheckoutForm }    from "./checkout-form";

export const metadata = {
  title: "Checkout | ElimuHost Systems",
};

interface CheckoutPageProps {
  searchParams: Promise<{ pid?: string }>;
}

async function CheckoutContent({ pidParam }: { pidParam: string | undefined }) {
  const session = await getSession();
  if (!session) {
    redirect(`/login?next=/checkout${pidParam ? `?pid=${pidParam}` : ""}`);
  }

  const pid = parseInt(pidParam ?? "", 10);
  if (!pid || pid <= 0) {
    redirect("/hosting");
  }

  // Re-fetch catalogue server-side — ignore any client-sent price
  const [plansResult, methodsResult] = await Promise.all([
    getLivePlans(),
    getPaymentMethods(),
  ]);

  const plan = plansResult.find((p) => p.whmcsProductId === pid && p.whmcsLive);
  if (!plan) redirect("/hosting");

  const methods = methodsResult.success
    ? (Array.isArray(methodsResult.data.paymentmethods?.paymentmethod)
        ? methodsResult.data.paymentmethods.paymentmethod
        : methodsResult.data.paymentmethods?.paymentmethod
          ? [methodsResult.data.paymentmethods.paymentmethod]
          : [])
    : [];

  return (
    <CheckoutForm
      plan={{ pid: plan.whmcsProductId!, name: plan.name, price: plan.livePrice ?? plan.priceLabel }}
      paymentMethods={methods}
      billingCycles={plan.billingCycles.length > 0 ? plan.billingCycles : ["monthly"]}
    />
  );
}

export default function CheckoutPage({ searchParams }: CheckoutPageProps) {
  return (
    <>
      <Header />
      <main id="main-content">
        <section className="section" aria-labelledby="checkout-heading" style={{ backgroundColor: "var(--color-bg)" }}>
          <div className="container" style={{ maxWidth: 560 }}>
            <h1 id="checkout-heading" style={{ marginBottom: "2rem" }}>Checkout</h1>
            <Suspense fallback={<p style={{ color: "var(--color-muted)" }}>Loading order details…</p>}>
              <CheckoutPageWrapper searchParams={searchParams} />
            </Suspense>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

async function CheckoutPageWrapper({ searchParams }: CheckoutPageProps) {
  const { pid } = await searchParams;
  return <CheckoutContent pidParam={pid} />;
}
