/* FAQ — native details/summary, styled, server component */

const faqs = [
  {
    question: "What is a domain name?",
    answer:
      "A domain name is the address people type to reach your website — for example, mybusiness.co.ke. It maps to the server where your site is hosted. You register a domain for a fixed period and renew it to keep it. Without a domain, visitors have no way to find your site by name.",
  },
  {
    question: "What is web hosting?",
    answer:
      "Web hosting is the service that stores your website files and makes them available on the internet. When someone visits your domain, their browser connects to the hosting server and loads your site. Your domain and your hosting work together: the domain points to the server, and the server delivers the content.",
  },
  {
    question: "Can I use a domain for professional email?",
    answer:
      "Yes. Once you have a domain, you can set up email addresses that use it — for example, hello@yourbusiness.co.ke. This requires a business email service in addition to your domain registration. The availability and setup process depends on the services ElimuHost enables. Use the contact form to ask about options.",
  },
  {
    question: "Can I transfer an existing domain to ElimuHost?",
    answer:
      "Domain transfers are a standard process, but they depend on your current registrar and the extension involved. The availability of transfer services and the steps required depend on the registrar connections ElimuHost establishes. Contact us to discuss your situation before initiating any transfer.",
  },
  {
    question: "How do I choose a hosting plan?",
    answer:
      "For a first business website with moderate traffic, a Starter plan is usually sufficient. If you expect higher traffic or need multiple domains on one account, the Business plan gives you more room. WordPress Hosting is tailored for sites built on WordPress. If you are unsure, get in touch and we can help you think it through.",
  },
  {
    question: "How do I access my account?",
    answer:
      "Customer account access will be available through the Customer Portal once ordering and provisioning services are connected. The portal button at the top of this page will be enabled at that point. The exact workflow depends on the account management system ElimuHost configures.",
  },
];

function ChevronIcon() {
  return (
    <svg
      className="faq-chevron"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="4,7 10,13 16,7" />
    </svg>
  );
}

export function FAQ() {
  return (
    <section
      id="faq"
      className="section"
      aria-labelledby="faq-heading"
      style={{ backgroundColor: "var(--color-surface)" }}
    >
      <div className="container">
        {/* Two-column editorial layout on desktop */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr",
            gap: "3rem",
            alignItems: "start",
          }}
        >
          {/* Left: heading */}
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
              FAQ
            </p>
            <h2 id="faq-heading" style={{ marginBottom: "1rem" }}>
              Common questions
            </h2>
            <p style={{ color: "var(--color-muted)" }}>
              If your question is not here, the contact form is the quickest
              way to get an answer.
            </p>
            <a
              href="#contact"
              className="btn btn-secondary"
              style={{ marginTop: "1.5rem" }}
            >
              Ask a question
            </a>
          </div>

          {/* Right: accordion */}
          <div>
            {faqs.map((faq) => (
              <details key={faq.question} className="faq-item">
                <summary>
                  {faq.question}
                  <ChevronIcon />
                </summary>
                <div className="faq-body">
                  <p style={{ marginBottom: 0 }}>{faq.answer}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </div>

      {/* Responsive 2-col */}
      <style>{`
        @media (min-width: 900px) {
          #faq .container > div[style*="grid-template-columns"] {
            grid-template-columns: 5fr 7fr !important;
          }
          #faq .container > div > div:first-child {
            position: sticky;
            top: 100px;
          }
        }
      `}</style>
    </section>
  );
}
