import { Suspense }   from "react";
import { redirect }   from "next/navigation";
import { getSession } from "@/lib/whmcs/session";
import { whmcsUrl, whmcsRoutes } from "@/lib/integrations";
import { Header }     from "@/components/header";
import { Footer }     from "@/components/footer";
import { LoginForm }  from "./login-form";

export const metadata = {
  title: "Sign In | ElimuHost Systems",
  description: "Sign in to your ElimuHost account to manage your services and invoices.",
};

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <>
      <Header />
      <main id="main-content">
        <section className="section" aria-labelledby="login-heading" style={{ backgroundColor: "var(--color-bg)" }}>
          <div className="container" style={{ maxWidth: 440 }}>
            <h1 id="login-heading" style={{ marginBottom: "0.5rem" }}>Sign in</h1>
            <p style={{ color: "var(--color-muted)", marginBottom: "2rem" }}>
              New customer?{" "}
              <a href="/register">Create an account</a>
            </p>
            <Suspense fallback={<p style={{ color: "var(--color-muted)" }}>Loading…</p>}>
              <LoginPageContent searchParams={searchParams} />
            </Suspense>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

async function LoginPageContent({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;\n  const session = await getSession();
  if (session) redirect("/client-area");
  const whmcsLoginUrl = whmcsUrl(whmcsRoutes.clientArea);
  return <LoginForm whmcsLoginUrl={whmcsLoginUrl} next={next} />;
}
