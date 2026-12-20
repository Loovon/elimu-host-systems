import { Suspense }  from "react";
import { redirect }  from "next/navigation";
import { getSession } from "@/lib/whmcs/session";
import { Header }    from "@/components/header";
import { Footer }    from "@/components/footer";
import { RegisterForm } from "./register-form";

export const metadata = {
  title: "Create Account | ElimuHost Systems",
  description: "Create your ElimuHost account to order hosting, domains, and business email.",
};

export default function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <>
      <Header />
      <main id="main-content">
        <section className="section" aria-labelledby="register-heading" style={{ backgroundColor: "var(--color-bg)" }}>
          <div className="container" style={{ maxWidth: 560 }}>
            <h1 id="register-heading" style={{ marginBottom: "0.5rem" }}>Create your account</h1>
            <p style={{ color: "var(--color-muted)", marginBottom: "2rem" }}>
              Already have an account?{" "}
              <a href="/login">Sign in</a>
            </p>
            <Suspense>
              <RegisterPageContent searchParams={searchParams} />
            </Suspense>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

async function RegisterPageContent({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const session = await getSession();
  if (session) redirect("/client-area");
  return <RegisterForm next={next} />;
}
