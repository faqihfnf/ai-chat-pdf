import CitationDemo from "@/components/home/CitationDemo";
import ClosingCta from "@/components/home/ClosingCta";
import Faq from "@/components/home/Faq";
import Hero from "@/components/home/Hero";
import HowItWorks from "@/components/home/HowItWorks";
import PopularTools from "@/components/home/PopularTools";
import Privacy from "@/components/home/Privacy";
import UseCases from "@/components/home/UseCases";

export default function Home() {
  return (
    <>
      <Hero />
      <CitationDemo />
      <HowItWorks />
      <UseCases />
      <PopularTools />
      <Privacy />
      <Faq />
      <ClosingCta />
    </>
  );
}
