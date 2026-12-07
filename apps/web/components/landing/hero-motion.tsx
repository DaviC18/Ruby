"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { type ReactNode, useRef } from "react";

gsap.registerPlugin(useGSAP, SplitText);

// The hero enters once on load: the title line by line from under a mask, then
// the lead, actions and proof line, then the product art with the agenda rows.
// Under reduced motion nothing moves and everything is already in place.
export function HeroMotion({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const ease = "expo.out";
        SplitText.create("[data-hero-title]", {
          type: "lines",
          mask: "lines",
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.lines, {
              yPercent: 110,
              duration: 0.9,
              stagger: 0.09,
              ease,
            }),
        });
        gsap
          .timeline({ defaults: { ease } })
          .from("[data-hero-fade]", {
            y: 16,
            autoAlpha: 0,
            duration: 0.8,
            stagger: 0.08,
            delay: 0.35,
          })
          .from("[data-hero-art]", { y: 24, autoAlpha: 0, duration: 1 }, "<0.1")
          .from(
            "[data-hero-agenda] ol > li",
            { x: 24, autoAlpha: 0, duration: 0.6, stagger: 0.05 },
            "<0.3",
          );
      });
    },
    { scope },
  );

  return (
    <div ref={scope} className={className}>
      {children}
    </div>
  );
}
