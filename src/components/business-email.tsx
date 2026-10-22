/* Business email — server component */

/* ----------------------------------------------------------------
   Inline SVG: email address with domain part highlighted
   ---------------------------------------------------------------- */
function EmailAddressDiagram() {
  return (
    <div aria-hidden="true" style={{ maxWidth: 320 }}>
      <svg
        viewBox="0 0 320 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: "100%", height: "auto" }}
      >
        {/* Background pill */}
        <rect x="0" y="20" width="320" height="40" rx="8"
          fill="rgba(255,255,255,0.06)"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1"
        />
        {/* "you" part */}
        <text x="16" y="46" fontFamily="'Courier New', monospace" fontSize="16" fontWeight="600" fill="rgba(255,255,255,0.9)">
          you
        </text>
        {/* @ */}
        <text x="52" y="46" fontFamily="'Courier New', monospace" fontSize="16" fontWeight="400" fill="rgba(255,255,255,0.5)">
          @
        </text>
        {/* Domain highlight */}
        <rect x="70" y="24" width="234" height="32" rx="6"
          fill="var(--color-gold)"
          opacity="0.18"
        />
        <rect x="70" y="24" width="234" height="32" rx="6"
          stroke="var(--color-gold)"
          strokeWidth="1.5"
          fill="none"
        />
        <text x="80" y="46" fontFamily="'Courier New', monospace" fontSize="16" fontWeight="700" fill="var(--color-gold)">
          mybusiness.co.ke
        </text>

        {/* Label arrow */}
        <line x1="187" y1="62" x2="187" y2="70" stroke="var(--color-gold)" strokeWidth="1" opacity="0.6"/>
        <text x="187" y="79" textAnchor="middle" fontFamily="system-ui, sans-serif" fontSize="9" fontWeight="500" fill="rgba(255,255,255,0.5)" letterSpacing="0.06em">
          YOUR DOMAIN
        </text>
      </svg>
    </div>
  );
}

export function BusinessEmail() {
  return (
    <section
      id="email"
      className="section"
      aria-labelledby="email-heading"
      style={{ backgroundColor: "var(--color-bg)" }}
    >
      <div className="container">
        {/* Wide card on deep-green surface */}
        <div
          style={{
            backgroundColor: "var(--color-deep)",
            borderRadius: "var(--radius-md)",
            padding: "2.5rem",
            display: "grid",
            gridTemplateColumns: "1fr",
            gap: "2.5rem",
            alignItems: "center",
          }}
        >
          {/* Left: copy */}
          <div>
            <p
              style={{
                fontSize: "var(--text-sm)",
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                letterSpacing: "0.08em",
                color: "var(--color-gold)",
                textTransform: "uppercase",
                marginBottom: "0.75rem",
                maxWidth: "none",
              }}
            >
              Business Email
            </p>
            <h2
              id="email-heading"
              style={{
                color: "#FFFFFF",
                marginBottom: "1rem",
              }}
            >
              Make every business email count.
            </h2>
            <p
              style={{
                color: "rgba(255,255,255,0.75)",
                marginBottom: "0.75rem",
                maxWidth: "52ch",
                lineHeight: 1.65,
              }}
            >
              When you email a client from a free address, the domain tells its
              own story. A address like{" "}
              <span style={{ color: "rgba(255,255,255,0.9)", fontStyle: "italic" }}>
                hello@mybusiness.co.ke
              </span>{" "}
              says you are established and serious about your work.
            </p>
            <p
              style={{
                color: "rgba(255,255,255,0.75)",
                marginBottom: "1.75rem",
                maxWidth: "52ch",
                lineHeight: 1.65,
              }}
            >
              Pair a professional address with your own domain so that every
              conversation reinforces your brand, not someone else&apos;s.
            </p>
            <a
              href="#contact?service=business-email"
              className="btn btn-primary"
            >
              Ask About Business Email
            </a>
          </div>

          {/* Right: diagram */}
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <EmailAddressDiagram />
          </div>
        </div>
      </div>

      {/* Responsive split */}
      <style>{`
        @media (min-width: 768px) {
          #email .container > div[style*="grid-template-columns"] {
            grid-template-columns: 1fr 1fr !important;
          }
        }
      `}</style>
    </section>
  );
}
