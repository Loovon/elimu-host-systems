import { Header } from "@/components/header";
import { SchoolHero } from "@/components/school-hero";
import { SchoolPackages } from "@/components/school-packages";
import { DomainSearch } from "@/components/domain-search";
import { BusinessEmail } from "@/components/business-email";
import { WhyUs } from "@/components/why-us";
import { HowItWorks } from "@/components/how-it-works";
import { FAQ } from "@/components/faq";
import { Contact } from "@/components/contact";
import { Footer } from "@/components/footer";

export default function Home() {
  return <><Header /><main id="main-content"><SchoolHero /><SchoolPackages /><HowItWorks /><WhyUs />
    <section className="other-services-intro"><div className="container other-services-heading"><div><span className="eyebrow">Beyond school websites</span><h2>More ways to build your online presence.</h2><p>Explore domain registration, web hosting and professional business email from ElimuHost.</p></div><a className="btn btn-secondary" href="/hosting">Explore other services</a></div></section>
    <DomainSearch /><BusinessEmail /><FAQ /><Contact /></main><Footer /></>;
}
