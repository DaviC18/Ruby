import { Check, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LANDING_FEATURES } from "@/lib/landing-content";
import { LandingSection } from "./section";

export function Features() {
  return (
    <LandingSection
      id="funcionalidades"
      title="Funcionalidades do Ruby"
      lead="O que já funciona hoje e o que chega nas próximas etapas. Esta lista muda a cada entrega."
    >
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:gap-6">
        {LANDING_FEATURES.map((feature) => (
          <li key={feature.id}>
            <article className="flex h-full flex-col rounded-xl border bg-card p-6 2xl:p-8">
              {feature.status === "available" ? (
                <Badge variant="accent" className="self-start">
                  <Check aria-hidden="true" />
                  Disponível
                </Badge>
              ) : (
                <Badge variant="outline" className="self-start">
                  <Clock aria-hidden="true" />
                  Em breve
                </Badge>
              )}
              <h3 className="mt-5 text-lg font-semibold tracking-tight">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm text-pretty text-muted-foreground">
                {feature.description}
              </p>
            </article>
          </li>
        ))}
      </ul>
    </LandingSection>
  );
}
