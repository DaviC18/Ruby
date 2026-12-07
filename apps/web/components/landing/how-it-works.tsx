import { LANDING_STEPS } from "@/lib/landing-content";
import { LandingSection } from "./section";
import { StepsFlow } from "./steps-flow";

export function HowItWorks() {
  return (
    <LandingSection
      id="como-funciona"
      title="Como o Ruby funciona"
      lead="Você configura uma vez. Depois, cada mensagem do cliente passa pelo Ruby e vira um horário na agenda."
    >
      <StepsFlow steps={LANDING_STEPS} />
    </LandingSection>
  );
}
