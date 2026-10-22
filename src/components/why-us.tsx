/* Why ElimuHost — editorial list layout, server component */

const themes = [
  {
    number: "01",
    heading: "One place for your digital essentials",
    body: "Domain registration, web hosting, and business email are all connected. Managing them in one place reduces the time spent coordinating between different providers.",
  },
  {
    number: "02",
    heading: "Guidance, not just a checkout",
    body: "Choosing the right domain extension or hosting plan is not always obvious. We aim to give you enough information to make a confident decision before you commit to anything.",
  },
  {
    number: "03",
    heading: "Built with growing businesses in mind",
    body: "Your first website is rarely your last. The services on offer are intended to grow with you, from a simple site to a full business presence with multiple email accounts and a custom domain.",
  },
  {
    number: "04",
    heading: "Professional email from your own domain",
    body: "A business address that matches your website is a straightforward way to signal credibility. It does not require technical expertise to set up — we can walk you through it.",
  },
  {
    number: "05",
    heading: "Support that speaks your language",
    body: "We are based in Kenya and focused on the East African market. That means local pricing, local context, and support that understands the challenges businesses here actually face.",
  },
];

export function WhyUs() {
  return (
    <section
      id="about"
      className="section"
      aria-labelledby="why-heading"
      style={{ backgroundColor: "var(--color-surface)" }}
    >
      <div className="container">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr",
            gap: "3rem",
            alignItems: "start",
          }}
        >
          {/* Left: sticky heading column on desktop */}
          <div>
            <p
              style={{
                fontSize: "var(--text-sm)",
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                letterSpacing: "0.08em",
                color: "var(--color-primary)",
                textTransform: "uppercase",
                marginBottom: "0.75rem",
                maxWidth: "none",
              }}
            >
              Why ElimuHost
            </p>
            <h2 id="why-heading" style={{ marginBottom: "1rem" }}>
              Practical tools for a professional presence
            </h2>
            <p style={{ color: "var(--color-muted)" }}>
              The fundamentals of being online have not changed. A good domain,
              reliable hosting, and a business email address are still the
              building blocks of how customers find and trust you.
            </p>
          </div>

          {/* Right: editorial list */}
          <ol
            style={{
              listStyle: "none",
              padding: 0,
              margin: 0,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {themes.map((item, idx) => (
              <li
                key={item.number}
                style={{
                  display: "grid",
                  gridTemplateColumns: "3rem 1fr",
                  gap: "1rem",
                  paddingBlock: "1.5rem",
                  borderTop: idx === 0 ? "1px solid var(--color-border)" : "1px solid var(--color-border)",
                  borderBottom: idx === themes.length - 1 ? "1px solid var(--color-border)" : "none",
                }}
              >
                {/* Number */}
                <span
                  style={{
                    fontFamily: "var(--font-display)",
                    fontWeight: 700,
                    fontSize: "var(--text-sm)",
                    color: "var(--color-primary)",
                    paddingTop: "0.2rem",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {item.number}
                </span>
                {/* Content */}
                <div>
                  <h3
                    style={{
                      marginBottom: "0.5rem",
                      fontSize: "var(--text-lg)",
                    }}
                  >
                    {item.heading}
                  </h3>
                  <p
                    style={{
                      color: "var(--color-muted)",
                      fontSize: "var(--text-sm)",
                      lineHeight: 1.65,
                      marginBottom: 0,
                    }}
                  >
                    {item.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Responsive 2-col on large screens */}
      <style>{`
        @media (min-width: 900px) {
          #about .container > div[style*="grid-template-columns"] {
            grid-template-columns: 5fr 7fr !important;
          }
          #about .container > div > div:first-child {
            position: sticky;
            top: 100px;
          }
        }
      `}</style>
    </section>
  );
}
