/* Hero — server component */

/* ----------------------------------------------------------------
   System diagram SVG
   Shows: Domain → Hosting Server → Website → Mailbox
   Brand tokens, subtle motion, prefers-reduced-motion respected
   ---------------------------------------------------------------- */
function SystemDiagram() {
  return (
    <div aria-hidden="true" role="presentation" style={{ width: "100%", maxWidth: 480 }}>
      <svg
        viewBox="0 0 480 320"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: "100%", height: "auto", overflow: "visible" }}
      >
        <style>{`
          @media (prefers-reduced-motion: no-preference) {
            .diagram-node { animation: nodeIn 400ms ease-out both; }
            .n1 { animation-delay: 100ms; }
            .n2 { animation-delay: 200ms; }
            .n3 { animation-delay: 300ms; }
            .n4 { animation-delay: 400ms; }
            .diagram-line { animation: lineIn 500ms ease-out both; }
            .l1 { animation-delay: 180ms; }
            .l2 { animation-delay: 280ms; }
            .l3 { animation-delay: 380ms; }
            @keyframes nodeIn {
              from { opacity: 0; transform: scale(0.85); }
              to   { opacity: 1; transform: scale(1); }
            }
            @keyframes lineIn {
              from { stroke-dashoffset: 120; opacity: 0; }
              to   { stroke-dashoffset: 0;   opacity: 1; }
            }
          }
        `}</style>

        {/* Connector lines */}
        <line
          className="diagram-line l1"
          x1="115" y1="80" x2="185" y2="80"
          stroke="rgba(244,197,66,0.55)"
          strokeWidth="1.5"
          strokeDasharray="120"
          strokeDashoffset="0"
        />
        <line
          className="diagram-line l2"
          x1="295" y1="80" x2="365" y2="80"
          stroke="rgba(244,197,66,0.55)"
          strokeWidth="1.5"
          strokeDasharray="120"
          strokeDashoffset="0"
        />
        {/* Vertical drop from Server to Website */}
        <line
          className="diagram-line l3"
          x1="240" y1="130" x2="240" y2="200"
          stroke="rgba(244,197,66,0.55)"
          strokeWidth="1.5"
          strokeDasharray="120"
          strokeDashoffset="0"
        />

        {/* ---- Node 1: Domain ---- */}
        <g className="diagram-node n1" style={{ transformOrigin: "65px 80px" }}>
          <rect x="10" y="48" width="105" height="64" rx="8"
            fill="rgba(255,255,255,0.08)"
            stroke="rgba(255,255,255,0.25)"
            strokeWidth="1"
          />
          {/* Globe icon */}
          <circle cx="65" cy="68" r="11" stroke="#F4C542" strokeWidth="1.5" fill="none"/>
          <line x1="54" y1="68" x2="76" y2="68" stroke="#F4C542" strokeWidth="1.5"/>
          <path d="M65 57 C60 63 60 73 65 79 M65 57 C70 63 70 73 65 79" stroke="#F4C542" strokeWidth="1" fill="none"/>
          <text x="65" y="101" textAnchor="middle" fill="white" fontSize="11" fontFamily="system-ui, sans-serif" fontWeight="600" letterSpacing="0.02em">
            Domain
          </text>
          <text x="65" y="113" textAnchor="middle" fill="rgba(255,255,255,0.6)" fontSize="9" fontFamily="system-ui, sans-serif">
            mybusiness.co.ke
          </text>
        </g>

        {/* Arrow tip 1→2 */}
        <polygon points="185,76 180,80 185,84" fill="rgba(244,197,66,0.7)" className="diagram-line l1"/>

        {/* ---- Node 2: Server ---- */}
        <g className="diagram-node n2" style={{ transformOrigin: "240px 80px" }}>
          <rect x="185" y="48" width="110" height="64" rx="8"
            fill="rgba(255,255,255,0.08)"
            stroke="rgba(255,255,255,0.25)"
            strokeWidth="1"
          />
          {/* Server stack icon */}
          <rect x="216" y="57" width="48" height="11" rx="3" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5"/>
          <rect x="216" y="72" width="48" height="11" rx="3" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5"/>
          <circle cx="255" cy="62.5" r="2" fill="#10A65A"/>
          <circle cx="255" cy="77.5" r="2" fill="#10A65A"/>
          <text x="240" y="101" textAnchor="middle" fill="white" fontSize="11" fontFamily="system-ui, sans-serif" fontWeight="600" letterSpacing="0.02em">
            Hosting
          </text>
          <text x="240" y="113" textAnchor="middle" fill="rgba(255,255,255,0.6)" fontSize="9" fontFamily="system-ui, sans-serif">
            Web server
          </text>
        </g>

        {/* Arrow tip 2→3 */}
        <polygon points="365,76 360,80 365,84" fill="rgba(244,197,66,0.7)" className="diagram-line l2"/>

        {/* ---- Node 3: Mailbox ---- */}
        <g className="diagram-node n3" style={{ transformOrigin: "415px 80px" }}>
          <rect x="365" y="48" width="105" height="64" rx="8"
            fill="rgba(255,255,255,0.08)"
            stroke="rgba(255,255,255,0.25)"
            strokeWidth="1"
          />
          {/* Envelope icon */}
          <rect x="390" y="57" width="50" height="36" rx="4" fill="none" stroke="#F4C542" strokeWidth="1.5"/>
          <polyline points="390,61 415,77 440,61" fill="none" stroke="#F4C542" strokeWidth="1.5" strokeLinejoin="round"/>
          <text x="415" y="109" textAnchor="middle" fill="white" fontSize="11" fontFamily="system-ui, sans-serif" fontWeight="600" letterSpacing="0.02em">
            Business Email
          </text>
          <text x="415" y="121" textAnchor="middle" fill="rgba(255,255,255,0.6)" fontSize="9" fontFamily="system-ui, sans-serif">
            you@mybusiness.co.ke
          </text>
        </g>

        {/* Arrow tip vertical */}
        <polygon points="236,200 240,195 244,200" fill="rgba(244,197,66,0.7)" className="diagram-line l3"/>

        {/* ---- Node 4: Website (bottom centre) ---- */}
        <g className="diagram-node n4" style={{ transformOrigin: "240px 248px" }}>
          <rect x="170" y="200" width="140" height="76" rx="8"
            fill="rgba(255,255,255,0.08)"
            stroke="rgba(255,255,255,0.25)"
            strokeWidth="1"
          />
          {/* Browser mockup */}
          <rect x="183" y="210" width="114" height="54" rx="4" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.3)" strokeWidth="1"/>
          {/* Browser chrome bar */}
          <rect x="183" y="210" width="114" height="14" rx="4" fill="rgba(255,255,255,0.1)"/>
          <circle cx="192" cy="217" r="2.5" fill="rgba(255,255,255,0.4)"/>
          <circle cx="200" cy="217" r="2.5" fill="rgba(255,255,255,0.4)"/>
          <circle cx="208" cy="217" r="2.5" fill="rgba(255,255,255,0.4)"/>
          {/* URL bar */}
          <rect x="216" y="213" width="72" height="8" rx="2" fill="rgba(255,255,255,0.15)"/>
          {/* Page content lines */}
          <rect x="190" y="232" width="60" height="4" rx="1" fill="rgba(255,255,255,0.3)"/>
          <rect x="190" y="240" width="100" height="3" rx="1" fill="rgba(255,255,255,0.15)"/>
          <rect x="190" y="247" width="80" height="3" rx="1" fill="rgba(255,255,255,0.15)"/>
          <text x="240" y="286" textAnchor="middle" fill="white" fontSize="11" fontFamily="system-ui, sans-serif" fontWeight="600" letterSpacing="0.02em">
            Website
          </text>
        </g>

        {/* Label strip at bottom */}
        <text x="240" y="310" textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize="9" fontFamily="system-ui, sans-serif" letterSpacing="0.08em">
          YOUR COMPLETE DIGITAL PRESENCE
        </text>
      </svg>
    </div>
  );
}

/* ----------------------------------------------------------------
   Hero section
   ---------------------------------------------------------------- */
export function Hero() {
  return (
    <section
      className="hero"
      aria-label="Hero"
      style={{
        paddingTop: "4rem",
        paddingBottom: "6rem",
      }}
    >
      <div className="container">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr",
            gap: "3rem",
            alignItems: "center",
          }}
        >
          {/* Left: text + CTAs */}
          <div
            className="animate-in"
            style={{ maxWidth: 560 }}
          >
            {/* Eyebrow */}
            <p
              style={{
                fontSize: "var(--text-sm)",
                fontFamily: "var(--font-display)",
                fontWeight: 600,
                letterSpacing: "0.1em",
                color: "var(--color-gold)",
                textTransform: "uppercase",
                marginBottom: "1rem",
                maxWidth: "none",
              }}
            >
              ElimuHost Systems
            </p>

            <h1
              style={{
                color: "#FFFFFF",
                marginBottom: "1.25rem",
                letterSpacing: "-0.03em",
                maxWidth: "14ch",
              }}
            >
              Your digital foundation.
              <br />
              <span style={{ color: "var(--color-gold)" }}>Built for growth.</span>
            </h1>

            <p
              style={{
                color: "rgba(255,255,255,0.82)",
                fontSize: "var(--text-lg)",
                lineHeight: 1.65,
                marginBottom: "2rem",
                maxWidth: "52ch",
              }}
            >
              Find the right domain, host your website, and communicate on a
              professional business email address — all from one place.
            </p>

            <div
              className="animate-in-delay-1"
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.75rem",
              }}
            >
              <a
                href="#domains"
                className="btn btn-primary"
                style={{ minWidth: 160 }}
              >
                Find Your Domain
              </a>
              <a
                href="#hosting"
                className="btn btn-inverse"
                style={{ minWidth: 160 }}
              >
                Explore Hosting
              </a>
            </div>
          </div>

          {/* Right: system diagram */}
          <div
            className="animate-in animate-in-delay-2"
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <SystemDiagram />
          </div>
        </div>
      </div>

      {/* Responsive grid adjustment */}
      <style>{`
        @media (min-width: 900px) {
          .hero > .container > div {
            grid-template-columns: 1fr 1fr !important;
          }
        }
      `}</style>
    </section>
  );
}
