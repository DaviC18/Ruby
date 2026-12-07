"use client";

import { useGSAP } from "@gsap/react";
import { cn } from "cn";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, useState } from "react";
import type { LandingStep } from "@/lib/landing-content";

gsap.registerPlugin(useGSAP, ScrollTrigger);

type NodeId = "whatsapp" | "ruby" | "agenda" | "painel";
type LinkId = "a" | "b" | "c";

// What each step lights in the diagram. With no active step (phones, reduced
// motion, before the section pins) everything is lit.
const LIT: { nodes: NodeId[]; links: LinkId[] }[] = [
  { nodes: ["ruby"], links: [] },
  { nodes: ["whatsapp", "ruby"], links: ["a"] },
  { nodes: ["whatsapp", "ruby", "agenda", "painel"], links: ["a", "b", "c"] },
];

const LINKS: { id: LinkId; d: string }[] = [
  { id: "a", d: "M150 150 H215" },
  { id: "b", d: "M305 150 C340 150 340 80 375 80" },
  { id: "c", d: "M305 150 C340 150 340 220 375 220" },
];

// "Como funciona" as the page's moment: from lg, the section pins and each
// scroll third lights one step and its part of the diagram.
export function StepsFlow({ steps }: { steps: LandingStep[] }) {
  const scope = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);

  useGSAP(
    () => {
      const section = scope.current?.closest("section");
      if (!section) return;
      const mm = gsap.matchMedia();
      mm.add(
        "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
        () => {
          const last = steps.length - 1;
          ScrollTrigger.create({
            trigger: section,
            start: "top top",
            end: "+=150%",
            pin: true,
            onUpdate: (self) =>
              setActive(
                Math.min(last, Math.floor(self.progress * steps.length)),
              ),
          });
          setActive(0);
          return () => setActive(null);
        },
      );
    },
    { scope, dependencies: [steps.length] },
  );

  const lit = active === null ? null : LIT[Math.min(active, LIT.length - 1)];
  const nodeLit = (id: NodeId) => !lit || lit.nodes.includes(id);
  const linkLit = (id: LinkId) => !lit || lit.links.includes(id);

  return (
    <div ref={scope} className="grid gap-12 lg:grid-cols-12 lg:gap-8">
      <ol className="grid content-start gap-8 lg:col-span-5 2xl:gap-12">
        {steps.map((step, i) => {
          const isActive = active === i;
          const dim = active !== null && !isActive;
          return (
            <li
              key={step.title}
              aria-current={isActive ? "step" : undefined}
              className={cn(
                "flex gap-5 transition-opacity duration-500 motion-reduce:transition-none",
                dim && "opacity-40",
              )}
            >
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-full border font-mono text-sm tabular-nums transition-colors duration-500",
                  isActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-board-line text-link",
                )}
              >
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
          );
        })}
      </ol>
      <div className="lg:col-span-6 lg:col-start-7">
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
              {LINKS.map((link) => (
                <path
                  key={`base-${link.id}`}
                  d={link.d}
                  className={cn(
                    "stroke-board-muted/45 transition-opacity duration-500",
                    !linkLit(link.id) && "opacity-30",
                  )}
                />
              ))}
              {LINKS.map((link) =>
                linkLit(link.id) ? (
                  <path
                    // Remount on each step so the pulse restarts there.
                    key={`pulse-${link.id}-${active ?? "all"}`}
                    d={link.d}
                    pathLength={100}
                    className={cn(
                      "flow-pulse stroke-board-glow",
                      link.id !== "a" && "[animation-delay:0.6s]",
                      active !== null && "flow-pulse-live",
                    )}
                  />
                ) : null,
              )}
            </g>
            <Node
              x={10}
              y={120}
              w={140}
              label="WhatsApp"
              sub="do cliente"
              lit={nodeLit("whatsapp")}
            />
            <Node
              x={215}
              y={115}
              w={90}
              h={70}
              label="Ruby"
              accent
              lit={nodeLit("ruby")}
            />
            <Node
              x={375}
              y={50}
              w={135}
              label="Agenda"
              sub="horário marcado"
              lit={nodeLit("agenda")}
            />
            <Node
              x={375}
              y={190}
              w={135}
              label="Painel"
              sub="aviso para você"
              lit={nodeLit("painel")}
            />
          </svg>
        </figure>
      </div>
    </div>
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
  lit,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  label: string;
  sub?: string;
  accent?: boolean;
  lit: boolean;
}) {
  return (
    <g
      className={cn(
        "transition-opacity duration-500 motion-reduce:transition-none",
        !lit && "opacity-35",
      )}
    >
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
            : "fill-board-foreground text-base font-medium"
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
