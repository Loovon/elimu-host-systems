import { Suspense } from "react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { RegisterSchoolJourney } from "./register-school-journey";

export const metadata = {
  title: "Register Your School | ElimuHost",
  description: "Start your school's website and .sc.ke registration with ElimuHost.",
};

type RegisterSchoolPageProps = {
  searchParams: Promise<{ sector?: string; package?: string }>;
};

export default function RegisterSchoolPage({ searchParams }: RegisterSchoolPageProps) {
  return (
    <>
      <Header />
      <main id="main-content">
        <Suspense
          fallback={
            <section className="section" style={{ background: "var(--color-bg)" }}>
              <div className="container" style={{ maxWidth: 820 }}>
                <p role="status" style={{ color: "var(--color-muted)" }}>
                  Preparing your school registration…
                </p>
              </div>
            </section>
          }
        >
          <RegisterSchoolContent searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function RegisterSchoolContent({ searchParams }: RegisterSchoolPageProps) {
  const params = await searchParams;

  return (
    <RegisterSchoolJourney
      initialSector={params.sector}
      initialPackage={params.package}
    />
  );
}
