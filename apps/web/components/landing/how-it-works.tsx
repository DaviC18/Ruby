import { LANDING_STEPS } from "@/lib/landing-content";
import { LandingSection } from "./section";

export function HowItWorks() {
  return (
    <LandingSection
      id="como-funciona"
      title="Como o Ruby funciona"
      lead="Você configura uma vez. Depois, cada mensagem do cliente passa pelo Ruby e vira um horário na agenda."
    >
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
        <ol className="grid content-start gap-8 lg:col-span-5 2xl:gap-12">
          {LANDING_STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-board-line font-mono text-sm text-link tabular-nums">
                {i + 1}
              </span>
              <div>
                <h3 className="text-lg font-semibold tracking-tight 2xl:text-xl">
                  {step.title}
                </h3>
                <p className="mt-1 text-muted-foreground 2xl:text-lg">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <div className="lg:col-span-6 lg:col-start-7">
          <FlowDiagram />
        </div>
      </div>
    </LandingSection>
  );
}

// WhatsApp -> Ruby -> agenda and painel, with pulses running along the lines.
function FlowDiagram() {
  return (
    <figure className="mx-auto max-w-[52rem] rounded-2xl border border-board-line bg-board p-6 text-board-foreground sm:p-8 2xl:p-12">
      <svg
        viewBox="0 0 520 300"
        role="img"
        aria-labelledby="fluxo-titulo"
        className="h-auto w-full"
      >
        <title id="fluxo-titulo">
          Mensagem do cliente no WhatsApp passa pelo Ruby e vira horário na
          agenda e aviso no painel
        </title>
        <g fill="none" strokeWidth="1.5">
          <path d="M150 150 H215" className="stroke-board-muted/45" />
          <path
            d="M305 150 C340 150 340 80 375 80"
            className="stroke-board-muted/45"
          />
          <path
            d="M305 150 C340 150 340 220 375 220"
            className="stroke-board-muted/45"
          />
          <path
            d="M150 150 H215"
            className="flow-pulse stroke-board-glow"
            pathLength={100}
          />
          <path
            d="M305 150 C340 150 340 80 375 80"
            className="flow-pulse stroke-board-glow [animation-delay:0.6s]"
            pathLength={100}
          />
          <path
            d="M305 150 C340 150 340 220 375 220"
            className="flow-pulse stroke-board-glow [animation-delay:0.6s]"
            pathLength={100}
          />
        </g>
        <Node x={10} y={120} w={140} label="WhatsApp" sub="do cliente" />
        <Node x={215} y={115} w={90} h={70} label="Ruby" accent />
        <Node x={375} y={50} w={135} label="Agenda" sub="horário marcado" />
        <Node x={375} y={190} w={135} label="Painel" sub="aviso para você" />
      </svg>
    </figure>
  );
}

function Node({
  x,
  y,
  w,
  h = 60,
  label,
  sub,
  accent,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  label: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={12}
        className={
          accent ? "fill-primary stroke-primary" : "fill-card stroke-board-line"
        }
      />
      <text
        x={x + w / 2}
        y={sub ? y + h / 2 - 4 : y + h / 2 + 6}
        textAnchor="middle"
        className={
          accent
            ? "fill-primary-foreground text-lg font-semibold"
            : "fill-board-foreground text-[15px] font-medium"
        }
      >
        {label}
      </text>
      {sub && (
        <text
          x={x + w / 2}
          y={y + h / 2 + 16}
          textAnchor="middle"
          className="fill-board-muted text-xs"
        >
          {sub}
        </text>
      )}
    </g>
  );
}
