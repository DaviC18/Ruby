import { cn } from "cn";
import { MessageCircle } from "lucide-react";
import type { ComponentProps } from "react";
import type { LandingSegment } from "@/lib/landing-content";

export type ChatMessage = {
  from: "client" | "ruby";
  text: string;
  options?: string[];
};

/** The sample booking conversation of a segment, start to finish. */
export function buildConversation(segment: LandingSegment): ChatMessage[] {
  const service = segment.services[0] ?? "Atendimento";
  const slot = segment.slots[1];
  return [
    { from: "client", text: "Oi, quero marcar um horário" },
    {
      from: "ruby",
      text: `Olá! Você está falando com ${segment.business}. Escolha uma opção:`,
      options: ["Agendar", "Remarcar ou cancelar", "Falar com atendente"],
    },
    { from: "client", text: "Agendar" },
    { from: "ruby", text: "Qual serviço?", options: segment.services },
    { from: "client", text: service },
    { from: "ruby", text: "Horários livres amanhã:", options: segment.slots },
    { from: "client", text: slot },
    {
      from: "ruby",
      text: `Confirmado: ${service} amanhã às ${slot}. Você recebe um lembrete 2 horas antes.`,
    },
  ];
}

export function ChatHeader({ business }: { business: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-board-line px-4 py-3">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground"
      >
        <MessageCircle className="size-4" strokeWidth={1.75} />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium text-board-foreground">
          {business}
        </span>
        <span className="block text-xs text-board-muted">
          Atendimento automático do Ruby
        </span>
      </span>
    </div>
  );
}

export function ChatBubble({
  message,
  className,
  ...props
}: ComponentProps<"li"> & { message: ChatMessage }) {
  const fromClient = message.from === "client";
  return (
    <li
      {...props}
      className={cn(
        "flex flex-col gap-1.5",
        fromClient ? "items-end" : "items-start",
        className,
      )}
    >
      <span className="sr-only">{fromClient ? "Cliente:" : "Ruby:"}</span>
      <p
        className={cn(
          "max-w-[85%] rounded-2xl px-3.5 py-2 text-sm text-pretty",
          fromClient
            ? "rounded-br-sm bg-secondary text-secondary-foreground"
            : "rounded-bl-sm bg-accent text-accent-foreground",
        )}
      >
        <TimesInMono text={message.text} />
      </p>
      {message.options && (
        <ul className="flex max-w-[85%] flex-wrap gap-1.5">
          {message.options.map((option) => (
            <li
              key={option}
              className="rounded-full border border-board-line px-2.5 py-1 text-xs text-board-foreground"
            >
              <TimesInMono text={option} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

// Clock times in Chivo Mono tabular figures, as in the painel.
function TimesInMono({ text }: { text: string }) {
  return text.split(/(\d{2}:\d{2})/).map((part, i) =>
    i % 2 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: static split of a fixed string
      <span key={i} className="font-mono tabular-nums">
        {part}
      </span>
    ) : (
      part
    ),
  );
}
