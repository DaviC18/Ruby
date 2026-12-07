import type { Metadata } from "next";
import { AudiencePicker } from "@/components/landing/audience";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { MobileNav } from "@/components/landing/mobile-nav";
import { PanelPreview } from "@/components/landing/panel-preview";
import { Pricing } from "@/components/landing/pricing";
import { ScrollMotion } from "@/components/landing/scroll-motion";
import { LandingSection } from "@/components/landing/section";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site";

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Ruby",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
  },
};

// Public landing (spec 6.8). Static: it reads no session; proxy.ts sends an
// owner with a session straight to /inicio.
export default function LandingPage() {
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Pular para o conteúdo
      </a>
      <SiteHeader />
      <ScrollMotion>
        <main id="conteudo" className="flex-1">
          <Hero />
          <PanelPreview />
          <HowItWorks />
          <Features />
          <LandingSection
            id="para-quem"
            title="Um atendimento para cada tipo de negócio"
            lead="Barbearias, clínicas, estúdios de estética, cafeterias e consultórios podem usar o mesmo Ruby, cada um com seus serviços."
          >
            <AudiencePicker />
          </LandingSection>
          <Pricing />
          <Faq />
        </main>
        <SiteFooter />
      </ScrollMotion>
      <MobileNav />
    </>
  );
}
