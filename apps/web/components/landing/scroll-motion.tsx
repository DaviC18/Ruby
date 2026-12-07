"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { type ReactNode, useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const count = new Intl.NumberFormat("pt-BR");

// Scroll-triggered motion for the landing, driven by data attributes so the
// sections stay server components. Only where the motion says something: the
// sample conversation arrives message by message, the panel frame settles
// into view, prices count up, the closing line lands word by word. Headings
// and paragraphs do not animate; the page's one authored moment is the pinned
// "Como funciona".
// - data-reveal="words"  large statement enters word by word
// - data-reveal-group    its [data-reveal-item] children rise in sequence
// - data-reveal="frame"  grows slightly while it scrolls into view (scrubbed)
// - data-count="90"      number counts up to its value, keeping its prefix
// Each plays once. Only opacity and transforms change, so nothing leaves the
// accessibility tree; under reduced motion nothing runs at all.
export function ScrollMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const ease = "expo.out";
        const once = (trigger: Element, start = "top 85%") => ({
          trigger,
          start,
          once: true,
        });

        for (const el of gsap.utils.toArray<HTMLElement>(
          "[data-reveal='words']",
        )) {
          SplitText.create(el, {
            type: "words",
            mask: "words",
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.words, {
                yPercent: 110,
                duration: 0.8,
                stagger: 0.04,
                ease,
                scrollTrigger: once(el),
              }),
          });
        }

        for (const group of gsap.utils.toArray<HTMLElement>(
          "[data-reveal-group]",
        )) {
          gsap.from(group.querySelectorAll("[data-reveal-item]"), {
            y: 28,
            opacity: 0,
            duration: 0.7,
            stagger: 0.08,
            ease,
            scrollTrigger: once(group),
          });
        }

        for (const el of gsap.utils.toArray<HTMLElement>(
          "[data-reveal='frame']",
        )) {
          gsap.fromTo(
            el,
            { scale: 0.94, opacity: 0.6 },
            {
              scale: 1,
              opacity: 1,
              ease: "none",
              scrollTrigger: {
                trigger: el,
                start: "top 95%",
                end: "top 45%",
                scrub: 0.6,
              },
            },
          );
        }

        for (const el of gsap.utils.toArray<HTMLElement>("[data-count]")) {
          const target = Number(el.dataset.count);
          if (!Number.isFinite(target) || target === 0) continue;
          const prefix = el.dataset.countPrefix ?? "";
          const value = { n: 0 };
          // The real number stays on the page until the tween starts, so the
          // price is right without JavaScript and before the section is reached.
          gsap.to(value, {
            n: target,
            duration: 1.2,
            ease: "power2.out",
            onUpdate: () => {
              el.textContent = `${prefix}${count.format(Math.round(value.n))}`;
            },
            scrollTrigger: once(el, "top 90%"),
          });
        }
      });
    },
    { scope },
  );

  return (
    <div ref={scope} className="flex flex-1 flex-col">
      {children}
    </div>
  );
}
