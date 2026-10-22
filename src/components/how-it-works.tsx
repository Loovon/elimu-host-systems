/* How it works — numbered vertical steps, server component */

const steps = [
  {
    number: 1,
    heading: "Choose your domain",
    body: "Use the search above to check whether the domain name you want is available. If you have an existing domain, it can be pointed to your hosting once your account is set up.",
  },
  {
    number: 2,
    heading: "Select the service that fits your needs",
    body: "Browse the hosting plans or ask about business email. Use the contact form to get in touch with any questions before you decide.",
  },
  {
    number: 3,
    heading: "Complete setup",
    body: "Ordering and provisioning are being connected. When services go live, you will be able to place an order and have your site and email up and running within a short time.",
    note: "Ordering and provisioning are being connected.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="section"
      aria-labelledby="how-heading"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      <div className="container">
        <div style={{ maxWidth: 680 }}>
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
            How it works
          </p>
          <h2 id="how-heading" style={{ marginBottom: "0.75rem" }}>
            Three steps to being online
          </h2>
          <p style={{ color: "var(--color-muted)", marginBottom: "2.5rem" }}>
            Getting a business presence online is more straightforward than it
            looks. Here is what the process looks like.
          </p>

          {/* Vertical step list with connecting rule */}
          <ol
            style={{
              listStyle: "none",
              padding: 0,
              margin: 0,
              display: "flex",
              flexDirection: "column",
              gap: 0,
            }}
          >
            {steps.map((step, idx) => (
              <li
                key={step.number}
                style={{
                  display: "grid",
                  gridTemplateColumns: "3rem 1fr",
                  gap: "1.25rem",
                  position: "relative",
                }}
              >
                {/* Number + connecting line column */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 0,
                  }}
                >
                  {/* Circle with number */}
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: "50%",
                      backgroundColor: "var(--color-primary)",
                      color: "#FFFFFF",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: "var(--font-display)",
                      fontWeight: 700,
                      fontSize: "var(--text-base)",
                      flexShrink: 0,
                      fontVariantNumeric: "tabular-nums",
                      zIndex: 1,
                      position: "relative",
                    }}
                  >
                    {step.number}
                  </div>
                  {/* Connecting rule — not shown for last step */}
                  {idx < steps.length - 1 && (
                    <div
                      aria-hidden="true"
                      style={{
                        width: 1,
                        flex: 1,
                        minHeight: 48,
                        backgroundColor: "var(--color-border)",
                        marginTop: 0,
                      }}
                    />
                  )}
                </div>

                {/* Step content */}
                <div
                  style={{
                    paddingBottom: idx < steps.length - 1 ? "2rem" : 0,
                    paddingTop: "0.5rem",
                  }}
                >
                  <h3
                    style={{
                      marginBottom: "0.5rem",
                      fontSize: "var(--text-xl)",
                    }}
                  >
                    {step.heading}
                  </h3>
                  <p
                    style={{
                      color: "var(--color-muted)",
                      lineHeight: 1.65,
                      marginBottom: step.note ? "0.5rem" : 0,
                    }}
                  >
                    {step.body}
                  </p>
                  {step.note && (
                    <p
                      style={{
                        display: "inline-block",
                        fontSize: "var(--text-sm)",
                        color: "var(--color-primary)",
                        fontFamily: "var(--font-display)",
                        fontWeight: 500,
                        backgroundColor: "rgba(8, 122, 67, 0.08)",
                        borderRadius: "var(--radius-sm)",
                        padding: "0.25rem 0.625rem",
                        marginBottom: 0,
                      }}
                    >
                      {step.note}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
