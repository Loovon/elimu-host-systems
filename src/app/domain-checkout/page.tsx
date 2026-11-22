import { Suspense }     from "react";
import { notFound }    from "next/navigation";
import { Header }      from "@/components/header";
import { Footer }      from "@/components/footer";
import { DomainCheckoutShell } from "./domain-checkout-shell";
import {
  ALLOWED_EXTENSIONS,
  validateDomain,
  type AllowedExtension,
} from "@/lib/domain-validation";
import {
  MIN_PERIOD_YEARS,
  MAX_PERIOD_YEARS,
} from "@/lib/domain-pricing";

export const metadata = {
  title: "Domain Registration | ElimuHost Systems",
  description: "Complete your domain registration securely with ElimuHost Systems.",
};

// Block prerendering — this route reads searchParams and session
export const instant = false;

interface PageProps {
  searchParams: Promise<{ domain?: string; period?: string }>;
}

export default function DomainCheckoutPage({ searchParams }: PageProps) {
  return (
    <>
      <Header />
      <main id="main-content">
        <Suspense
          fallback={
            <section
              className="section"
              style={{ backgroundColor: "var(--color-bg)" }}
            >
              <div className="container" style={{ maxWidth: 640 }}>
                <p style={{ color: "var(--color-muted)" }}>
                  Loading checkout…
                </p>
              </div>
            </section>
          }
        >
          <DomainCheckoutContent searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function DomainCheckoutContent({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string; period?: string }>;
}) {
  const { domain: domainParam, period: periodParam } = await searchParams;

  // Validate domain from query string
  const domainRaw = (domainParam ?? "").trim();
  const extension = ALLOWED_EXTENSIONS.find((ext) =>
    domainRaw.toLowerCase().endsWith(ext)
  );

  if (!domainRaw || !extension) {
    notFound();
  }

  const validation = validateDomain(domainRaw, extension as AllowedExtension);
  if (!validation.valid) {
    notFound();
  }

  const domain = validation.normalised;

  const periodYears = parseInt(periodParam ?? "1", 10);
  if (
    !Number.isInteger(periodYears) ||
    periodYears < MIN_PERIOD_YEARS ||
    periodYears > MAX_PERIOD_YEARS
  ) {
    notFound();
  }

  return (
    <DomainCheckoutShell
      domain={domain}
      extension={extension as AllowedExtension}
      periodYears={periodYears}
    />
  );
}
