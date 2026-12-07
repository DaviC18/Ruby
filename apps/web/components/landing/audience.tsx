"use client";

import { cn } from "cn";
import { useState } from "react";
import { LANDING_SEGMENTS } from "@/lib/landing-content";
import { buildConversation, ChatBubble, ChatHeader } from "./conversation";

// The same conversation, retold for the business the visitor picks. It only
// changes on a click, never on a timer.
export function AudiencePicker() {
  const [selectedId, setSelectedId] = useState(LANDING_SEGMENTS[0]?.id);
  const segment =
    LANDING_SEGMENTS.find((s) => s.id === selectedId) ?? LANDING_SEGMENTS[0];
  if (!segment) return null;

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
      <div className="lg:col-span-5">
        <p className="text-sm font-medium text-muted-foreground">
          Escolha um tipo de negócio
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {LANDING_SEGMENTS.map((s) => {
            const selected = s.id === segment.id;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  aria-controls="para-quem-conversa"
                  onClick={() => setSelectedId(s.id)}
                  className={cn(
                    "h-11 rounded-full border px-4 text-sm font-medium transition-colors",
                    selected
                      ? "border-link/40 bg-accent text-link"
                      : "border-input text-foreground hover:bg-muted",
                  )}
                >
                  {s.label}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-8 max-w-md text-pretty text-muted-foreground">
          Os serviços, os horários livres e o nome do negócio vêm do que você
          cadastra no painel. O menu é o mesmo para qualquer ramo.
        </p>
      </div>
      <div
        id="para-quem-conversa"
        data-reveal-group=""
        className="overflow-hidden rounded-2xl border border-board-line bg-board text-board-foreground lg:col-span-6 lg:col-start-7"
      >
        <p className="sr-only" aria-live="polite">
          Conversa de exemplo: {segment.label}
        </p>
        <ChatHeader business={segment.business} />
        <ol key={segment.id} className="flex flex-col gap-3 p-4 sm:p-6">
          {buildConversation(segment).map((message) => (
            <ChatBubble
              key={`${message.from}-${message.text}`}
              message={message}
              data-reveal-item=""
              className="animate-call-advance"
            />
          ))}
        </ol>
      </div>
    </div>
  );
}
