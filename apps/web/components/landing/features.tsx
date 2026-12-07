import { Check, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LANDING_FEATURES, type LandingFeature } from "@/lib/landing-content";
import { LandingSection } from "./section";

// Two ruled lists instead of a card grid: what works today, then what is next,
// so the visitor reads the product's real state at a glance.
export function Features() {
  const available = LANDING_FEATURES.filter((f) => f.status === "available");
  const soon = LANDING_FEATURES.filter((f) => f.status === "soon");

  return (
    <LandingSection
      id="funcionalidades"
      title="Funcionalidades do Ruby"
      lead="O que já funciona hoje e o que chega nas próximas etapas. Esta lista muda a cada entrega."
    >
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
        <FeatureGroup
          title="Já funciona"
          features={available}
          className="lg:col-span-4"
        />
        <FeatureGroup
          title="Próximas etapas"
          features={soon}
          className="lg:col-span-7 lg:col-start-6"
          columns
        />
      </div>
    </LandingSection>
  );
}

function FeatureGroup({
  title,
  features,
  className,
  columns,
}: {
  title: string;
  features: LandingFeature[];
  className?: string;
  columns?: boolean;
}) {
  return (
    <section aria-label={title} className={className}>
      <h3 className="flex items-baseline justify-between gap-3 border-b-2 border-foreground/70 pb-3 text-lg font-semibold tracking-tight">
        {title}
        <span className="font-mono text-sm font-medium text-muted-foreground tabular-nums">
          {features.length}
        </span>
      </h3>
      <ul
        className={
          columns
            ? "grid sm:grid-cols-2 sm:gap-x-8 [&>li]:border-b"
            : "divide-y border-b"
        }
      >
        {features.map((feature) => (
          <li key={feature.id}>
            <article className="py-5">
              <div className="flex items-start justify-between gap-4">
                <h4 className="text-base font-semibold tracking-tight">
                  {feature.title}
                </h4>
                {feature.status === "available" ? (
                  <Badge variant="accent">
                    <Check aria-hidden="true" />
                    Disponível
                  </Badge>
                ) : (
                  <Badge variant="outline">
                    <Clock aria-hidden="true" />
                    Em breve
                  </Badge>
                )}
              </div>
              <p className="mt-1.5 max-w-prose text-sm text-pretty text-muted-foreground">
                {feature.description}
              </p>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
