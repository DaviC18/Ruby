import { PLANS, type PlanId } from "@ruby/shared";
import { cn } from "cn";
import { Check } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { LandingSection } from "./section";

const ORDER: PlanId[] = ["free", "pro", "business"];
const count = new Intl.NumberFormat("pt-BR");

/** 9000 -> "R$ 90" (whole reais; every plan price is whole). */
function price(cents: number) {
  return `R$ ${count.format(cents / 100)}`;
}

export function Pricing() {
  return (
    <LandingSection
      id="planos"
      title="Planos e preços"
      lead="Um atendimento é a conversa com um cliente dentro de 24 horas, com quantas mensagens forem. A contagem recomeça a cada mês."
    >
      <ul className="grid gap-12 lg:grid-cols-3 lg:gap-8 2xl:gap-12">
        {ORDER.map((id) => {
          const plan = PLANS[id];
          // Paid plans open with billing (roadmap phase 7).
          const open = id === "free";
          return (
            // Ruled columns, as the panel's sections: the open plan's rule is
            // ruby because it is the one the visitor can act on today.
            <li key={id} className="flex flex-col">
              <div
                className={cn(
                  "flex items-center justify-between gap-3 border-b-2 pb-3",
                  open ? "border-primary" : "border-foreground/70",
                )}
              >
                <h3 className="text-lg font-semibold tracking-tight">
                  {plan.name}
                </h3>
                {!open && <Badge variant="outline">Em breve</Badge>}
              </div>
              <p className="mt-6 flex items-baseline gap-1.5">
                <span
                  className="text-4xl font-semibold tracking-tight tabular-nums"
                  data-count={plan.priceBrlCents / 100}
                  data-count-prefix="R$ "
                >
                  {price(plan.priceBrlCents)}
                </span>
                <span className="text-sm text-muted-foreground">por mês</span>
              </p>
              <ul className="mt-6 grid gap-3 border-t pt-6 text-sm">
                <Feature>
                  <span className="tabular-nums">
                    {count.format(plan.attendancesPerMonth)}
                  </span>{" "}
                  atendimentos por mês
                </Feature>
                <Feature>
                  {plan.broadcastsPerMonth > 0 ? (
                    <>
                      <span className="tabular-nums">
                        {count.format(plan.broadcastsPerMonth)}
                      </span>{" "}
                      envios em disparos para lista por mês
                    </>
                  ) : (
                    "Sem disparos para lista"
                  )}
                </Feature>
              </ul>
              {open && (
                <Link
                  href="/cadastro"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "mt-8 h-11 rounded-full text-base",
                  )}
                >
                  Criar conta grátis
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-sm text-muted-foreground">
        As mensagens que a Meta cobra são pagas direto à Meta, na sua conta do
        WhatsApp Business.
      </p>
    </LandingSection>
  );
}

function Feature({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <Check
        className="mt-0.5 size-4 shrink-0 text-link"
        strokeWidth={2}
        aria-hidden="true"
      />
      <span>{children}</span>
    </li>
  );
}
