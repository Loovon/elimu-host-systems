import Link from "next/link";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

export const metadata = {
  title: "How It Works | ElimuHost",
  description:
    "See how ElimuHost helps Kenyan schools choose a website package, apply for a .sc.ke domain and get their official school website online.",
};

const steps = [
  {
    number: "01",
    title: "Choose your school package",
    description:
      "Select the Public or Private school experience, then choose Core, Growth or Excellence. Each package is designed to give your school an official, professionally managed home online.",
  },
  {
    number: "02",
    title: "Choose your school web address",
    description:
      "Search for the .sc.ke name your school would like to use. If you already have a domain or an existing website, share those details in your application so the team can guide the next steps.",
  },
  {
    number: "03",
    title: "Submit your school application",
    description:
      "Provide your school&apos;s official details and an authorised contact. You can include supporting records with the application. ElimuHost uses the information to review the school's eligibility and the requested domain.",
  },
  {
    number: "04",
    title: "Complete the review and website setup",
    description:
      "The ElimuHost team reviews the application and follows up with the school about any outstanding information and the next steps for its website and domain. A domain is not registered before the required review and approval.",
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <Header />
      <main id="main-content">
        <section
          className="section"
          style={{
            background: "var(--color-primary)",
            color: "#FFFFFF",
            paddingBlock: "clamp(4rem, 8vw, 7rem)",
          }}
        >
          <div className="container" style={{ maxWidth: 900 }}>
            <p
              style={{
                color: "var(--color-gold)",
                fontWeight: 600,
                letterSpacing: ".1em",
                textTransform: "uppercase",
                fontSize: "var(--text-sm)",
              }}
            >
              A clear path to your school&apos;s online home
            </p>
            <h1
              style={{
                color: "#FFFFFF",
                maxWidth: 760,
                marginBottom: "1rem",
              }}
            >
              From school application to an official home online.
            </h1>
            <p
              style={{
                color: "rgba(255,255,255,.82)",
                maxWidth: 680,
                fontSize: "var(--text-lg)",
                lineHeight: 1.7,
              }}
            >
              ElimuHost brings your school website package, .sc.ke domain
              application and onboarding journey together in one place.
            </p>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: ".75rem",
                marginTop: "2rem",
              }}
            >
              <Link href="/packages" className="btn btn-primary">
                Explore school packages
              </Link>
              <Link
                href="/register-school"
                className="btn btn-secondary"
                style={{
                  background: "transparent",
                  color: "#FFFFFF",
                  borderColor: "rgba(255,255,255,.55)",
                }}
              >
                Start school registration
              </Link>
            </div>
          </div>
        </section>

        <section className="section" aria-labelledby="steps-heading">
          <div className="container" style={{ maxWidth: 960 }}>
            <div style={{ maxWidth: 700, marginBottom: "2.5rem" }}>
              <p className="eyebrow">The process</p>
              <h2 id="steps-heading">Four steps. One school website journey.</h2>
              <p style={{ color: "var(--color-muted)" }}>
                The school remains the owner of its domain and website content.
                ElimuHost helps coordinate the platform, review and setup.
              </p>
            </div>
            <ol
              style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                display: "grid",
                gap: "1rem",
              }}
            >
              {steps.map((step) => (
                <li
                  key={step.number}
                  className="card"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "4rem minmax(0, 1fr)",
                    gap: "1.25rem",
                    alignItems: "start",
                    padding: "clamp(1.25rem, 3vw, 2rem)",
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{
                      color: "var(--color-primary)",
                      fontFamily: "var(--font-display)",
                      fontSize: "var(--text-2xl)",
                      fontWeight: 700,
                    }}
                  >
                    {step.number}
                  </span>
                  <div>
                    <h3 style={{ marginBottom: ".5rem" }}>{step.title}</h3>
                    <p style={{ color: "var(--color-muted)", margin: 0 }}>
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          className="section"
          style={{ background: "var(--color-surface)" }}
        >
          <div className="container" style={{ maxWidth: 900 }}>
            <div
              className="card"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "1.5rem",
                padding: "clamp(1.5rem, 4vw, 2.5rem)",
              }}
            >
              <div style={{ maxWidth: 560 }}>
                <h2 style={{ marginBottom: ".5rem" }}>
                  Ready to get your school started?
                </h2>
                <p style={{ color: "var(--color-muted)", margin: 0 }}>
                  Explore the packages and begin your school&apos;s registration
                  when you are ready.
                </p>
              </div>
              <Link href="/register-school" className="btn btn-primary">
                Register your school
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
