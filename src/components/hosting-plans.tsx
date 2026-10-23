import { plans } from "@/lib/plans";
import { whmcsUrl, whmcsRoutes } from "@/lib/integrations";

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, marginTop: "0.125rem" }}
    >
      <circle cx="8" cy="8" r="7.25" stroke="var(--color-primary)" strokeWidth="1.5" />
      <polyline
        points="4.5,8.5 7,11 11.5,5.5"
        stroke="var(--color-primary)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HostingPlans() {
  return (
    <section
      id="hosting"
      className="section"
      aria-labelledby="hosting-heading"
      style={{ backgroundColor: "var(--color-surface)" }}
    >
      <div className="container">
        <div style={{ marginBottom: "3rem" }}>
          <h2 id="hosting-heading" style={{ marginBottom: "0.5rem" }}>
            Web hosting plans
          </h2>
          <p style={{ color: "var(--color-muted)", maxWidth: "55ch" }}>
            Pick the plan that fits your site today. Moving between plans is
            straightforward as your needs change.
          </p>
        </div>

        {/* Card grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr",
            gap: "1.5rem",
          }}
        >
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="card"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "1.25rem",
              }}
            >
              {/* Plan header */}
              <div>
                <h3
                  style={{
                    marginBottom: "0.25rem",
                    fontFamily: "var(--font-display)",
                  }}
                >
                  {plan.name}
                </h3>
                <p
                  style={{
                    color: "var(--color-muted)",
                    fontSize: "var(--text-sm)",
                    marginBottom: 0,
                    maxWidth: "none",
                  }}
                >
                  {plan.description}
                </p>
              </div>

              {/* Price */}
              <div
                style={{
                  borderTop: "1px solid var(--color-border)",
                  paddingTop: "1rem",
                }}
              >
                <p
                  style={{
                    fontSize: "var(--text-sm)",
                    fontFamily: "var(--font-display)",
                    fontWeight: 500,
                    color: "var(--color-muted)",
                    marginBottom: 0,
                  }}
                >
                  {plan.priceLabel}
                </p>
              </div>

              {/* Feature list */}
              <ul
                style={{
                  listStyle: "none",
                  padding: 0,
                  margin: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.625rem",
                  flex: 1,
                }}
              >
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "0.5rem",
                      fontSize: "var(--text-sm)",
                      color: "var(--color-text)",
                      lineHeight: 1.5,
                    }}
                  >
                    <CheckIcon />
                    {feature}
                  </li>
                ))}
              </ul>

              {/* CTA — links to WHMCS cart when product ID is set and URL is valid */}
              {(() => {
                const cartHref =
                  plan.whmcsProductId != null
                    ? whmcsUrl(whmcsRoutes.cart, `a=add&pid=${plan.whmcsProductId}`)
                    : null;
                return (
                  <a
                    href={cartHref ?? plan.cta.href}
                    className="btn btn-secondary"
                    style={{ marginTop: "auto", justifyContent: "center" }}
                  >
                    {plan.cta.label}
                  </a>
                );
              })()}
            </div>
          ))}
        </div>

        <p
          style={{
            marginTop: "1.5rem",
            fontSize: "var(--text-sm)",
            color: "var(--color-muted)",
          }}
        >
          Pricing and plan specifications will be confirmed before ordering opens.
          Use the <a href="#contact">contact form</a> to ask about any plan.
        </p>
      </div>

      {/* Responsive 3-column grid */}
      <style>{`
        @media (min-width: 1024px) {
          #hosting .container > div[style*="grid-template-columns"] {
            grid-template-columns: repeat(3, 1fr) !important;
          }
        }
      `}</style>
    </section>
  );
}
