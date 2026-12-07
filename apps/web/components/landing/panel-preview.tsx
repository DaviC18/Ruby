import { CallBoard } from "@/components/painel/call-board";
import { getDemoDay } from "@/lib/demo-data";
import { LANDING_DEMO_NOW } from "./demo-clock";
import { LandingSection } from "./section";

export function PanelPreview() {
  const { appointments, businessName } = getDemoDay(LANDING_DEMO_NOW);
  return (
    <LandingSection
      id="painel"
      title="Painel com o dia do negócio"
      lead="Quem está sendo atendido agora, os próximos horários e o que o cliente mudou pelo WhatsApp, numa tela que se lê entre um atendimento e outro."
    >
      {/* app-frame: the real painel component, shown and not operated. */}
      <div
        inert
        aria-hidden="true"
        data-reveal="frame"
        className="overflow-hidden rounded-2xl border border-board-line bg-sidebar"
      >
        <div className="flex items-center gap-2 border-b border-board-line px-4 py-3">
          <span className="size-2.5 rounded-full bg-board-line" />
          <span className="size-2.5 rounded-full bg-board-line" />
          <span className="size-2.5 rounded-full bg-board-line" />
          <span className="ml-3 truncate text-xs text-board-muted">
            {businessName} · Início
          </span>
        </div>
        <div className="p-2 sm:p-8">
          <CallBoard
            appointments={appointments}
            initialNow={LANDING_DEMO_NOW}
          />
        </div>
      </div>
    </LandingSection>
  );
}
