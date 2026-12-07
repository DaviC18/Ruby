"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";
import { ChatBubble, ChatHeader, type ChatMessage } from "./conversation";

gsap.registerPlugin(useGSAP);

// The hero's small card: the end of a booking. It renders finished (so it reads
// without JavaScript and under reduced motion), holds, then replays its steps
// 0.7 s apart. Pointer entry restarts it; the disc pauses it.
export function ChatLoop({
  business,
  messages,
}: {
  business: string;
  messages: ChatMessage[];
}) {
  const scope = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const [paused, setPaused] = useState(false);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const steps = gsap.utils.toArray<HTMLElement>("[data-step]");
        timeline.current = gsap
          .timeline({ repeat: -1, repeatDelay: 1.8, delay: 1.8 })
          .set(steps, { autoAlpha: 0, y: 8 })
          .to(steps, {
            autoAlpha: 1,
            y: 0,
            duration: 0.4,
            ease: "power2.out",
            stagger: 0.7,
          })
          .to({}, { duration: 2.2 });
        return () => {
          timeline.current = null;
        };
      });
    },
    { scope },
  );

  const restart = contextSafe(() => {
    if (timeline.current && !paused) timeline.current.restart(true);
  });

  const toggle = contextSafe(() => {
    const tl = timeline.current;
    if (!tl) return;
    tl.paused(!paused);
    if (!paused) gsap.set("[data-step]", { autoAlpha: 1, y: 0 });
    setPaused(!paused);
  });

  return (
    <div
      ref={scope}
      onPointerEnter={restart}
      className="relative overflow-hidden rounded-xl border border-board-line bg-board text-board-foreground shadow-2xl shadow-black/60"
    >
      <ChatHeader business={business} />
      <ol className="flex flex-col gap-3 p-4 pb-12">
        {messages.map((message) => (
          <ChatBubble key={message.text} message={message} data-step="" />
        ))}
      </ol>
      <button
        type="button"
        onClick={toggle}
        aria-label={paused ? "Retomar animação" : "Pausar animação"}
        className="absolute right-2 bottom-2 grid size-11 place-items-center rounded-full text-board-muted transition-colors hover:text-board-foreground motion-reduce:hidden"
      >
        <span className="grid size-7 place-items-center rounded-full border border-board-line">
          {paused ? (
            <Play className="size-3" aria-hidden="true" />
          ) : (
            <Pause className="size-3" aria-hidden="true" />
          )}
        </span>
      </button>
    </div>
  );
}
