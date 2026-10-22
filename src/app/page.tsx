import { Header } from "@/components/header";
import { Hero } from "@/components/hero";
import { DomainSearch } from "@/components/domain-search";
import { HostingPlans } from "@/components/hosting-plans";
import { BusinessEmail } from "@/components/business-email";
import { WhyUs } from "@/components/why-us";
import { HowItWorks } from "@/components/how-it-works";
import { FAQ } from "@/components/faq";
import { Contact } from "@/components/contact";
import { Footer } from "@/components/footer";

export default function Home() {
  return (
    <>
      <Header />
      <main id="main-content">
        <Hero />
        <DomainSearch />
        <HostingPlans />
        <BusinessEmail />
        <WhyUs />
        <HowItWorks />
        <FAQ />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
