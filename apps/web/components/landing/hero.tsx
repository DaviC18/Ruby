import { PLANS } from "@ruby/shared";
import { cn } from "cn";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { TodayAgenda } from "@/components/painel/today-agenda";
import { buttonVariants } from "@/components/ui/button";
import { getDemoDay } from "@/lib/demo-data";
import { LANDING_SEGMENTS } from "@/lib/landing-content";
import { ChatLoop } from "./chat-loop";
import { buildConversation } from "./conversation";
import { LANDING_DEMO_NOW } from "./demo-clock";
import { HeroMotion } from "./hero-motion";
import { wrap } from "./section";

const segment = LANDING_SEGMENTS[0];

export function Hero() {
  const { appointments } = getDemoDay(LANDING_DEMO_NOW);
  // The card shows the end of a booking: the slots offered, the pick, the confirmation.
  const ending = segment ? buildConversation(segment).slice(-3) : [];

  return (
    <section
      aria-labelledby="hero-titulo"
      className="relative overflow-hidden pt-24 pb-12 sm:pt-32 sm:pb-16 lg:min-h-svh lg:pb-0"
    >
      <HeroMotion className={`${wrap} grid gap-12 lg:grid-cols-12 lg:gap-8`}>
        <div className="lg:col-span-5 lg:pt-6">
          <h1
            id="hero-titulo"
            data-hero-title=""
            className="text-4xl leading-[1.04] font-medium tracking-tight sm:text-5xl lg:text-[clamp(3.25rem,3.1vw,4.75rem)]"
          >
            Atendimento pelo WhatsApp para negócios locais
          </h1>
          <p
            data-hero-fade=""
            className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground 2xl:max-w-2xl 2xl:text-xl"
          >
            O Ruby responde seus clientes com um menu, marca o horário livre na
            agenda e avisa você no painel. Com o mesmo número do seu WhatsApp
            Business.
          </p>
          <div
            data-hero-fade=""
            className="mt-8 flex flex-col gap-3 sm:flex-row"
          >
            <Link
              href="/cadastro"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-11 rounded-full px-5 text-base",
              )}
            >
              Criar conta grátis
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Link>
            <Link
              href="#como-funciona"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 rounded-full px-5 text-base",
              )}
            >
              Ver como funciona
            </Link>
          </div>
          <p data-hero-fade="" className="mt-6 text-sm text-muted-foreground">
            Plano Free com{" "}
            <span className="font-mono tabular-nums">
              {PLANS.free.attendancesPerMonth}
            </span>{" "}
            atendimentos por mês. API oficial do WhatsApp.
          </p>
        </div>

        {/* The product on a lit ground: the day's agenda cut by the frame, and
            the end of a booking over its lower corner. Phones keep both, the
            conversation in front, since it is what the visitor buys. */}
        <div data-hero-art="" className="relative lg:col-span-6 lg:col-start-7">
          <div className="relative h-[27rem] overflow-hidden rounded-2xl border border-board-line bg-[radial-gradient(120%_90%_at_85%_0%,oklch(0.3_0.11_20),oklch(0.13_0.02_20)_60%)] sm:h-[30rem] lg:h-[calc(100svh-10rem)] lg:min-h-[40rem] lg:max-h-[64rem]">
            <div
              inert
              aria-hidden="true"
              data-hero-agenda=""
              className="absolute top-8 right-4 bottom-0 left-8 overflow-hidden rounded-xl rounded-b-none border-b-0 max-lg:min-w-[34rem] border border-board-line bg-background p-6 sm:top-12 sm:right-8 sm:left-12"
            >
              <TodayAgenda
                appointments={appointments}
                initialNow={LANDING_DEMO_NOW}
              />
            </div>
          </div>
          {segment && (
            <div className="absolute inset-x-4 bottom-4 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[19rem] lg:right-auto lg:left-6 2xl:w-[23rem]">
              <ChatLoop business={segment.business} messages={ending} />
            </div>
          )}
        </div>
      </HeroMotion>
    </section>
  );
}
