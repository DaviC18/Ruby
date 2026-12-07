import { PLANS } from "@ruby/shared";
import { cn } from "cn";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { wrap } from "./section";

export function SiteFooter() {
  // pb-20: room for the floating bottom bar below lg (mobile-nav.tsx).
  return (
    <footer className="border-t bg-sidebar pb-20 lg:pb-0">
      <div className={`${wrap} py-16 sm:py-24 lg:py-32`}>
        <p
          data-reveal="words"
          className="max-w-4xl text-4xl leading-[1.05] font-medium tracking-tight sm:text-6xl 2xl:max-w-6xl 2xl:text-7xl"
        >
          Comece pelo plano Free, com{" "}
          <span className="font-mono tabular-nums">
            {PLANS.free.attendancesPerMonth}
          </span>{" "}
          atendimentos por mês.
        </p>
        <Link
          href="/cadastro"
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-10 h-12 rounded-full px-6 text-base",
          )}
        >
          Criar conta grátis
          <ArrowRight data-icon="inline-end" aria-hidden="true" />
        </Link>
      </div>
      <div className={wrap}>
        <div className="flex flex-col gap-4 border-t border-sidebar-border py-8 text-sm text-sidebar-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            <span translate="no">Ruby</span> · atendimento e agendamento pelo
            WhatsApp
          </p>
          <nav aria-label="Conta">
            <ul className="flex gap-6">
              <li>
                <Link
                  href="/entrar"
                  className="inline-flex min-h-11 items-center hover:text-sidebar-foreground"
                >
                  Entrar
                </Link>
              </li>
              <li>
                <Link
                  href="/cadastro"
                  className="inline-flex min-h-11 items-center hover:text-sidebar-foreground"
                >
                  Criar conta
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
