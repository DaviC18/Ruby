import { Plus } from "lucide-react";
import { LANDING_FAQ } from "@/lib/landing-content";
import { LandingSection } from "./section";

export function Faq() {
  return (
    <LandingSection id="duvidas" title="Dúvidas frequentes">
      <div className="max-w-3xl divide-y border-y 2xl:max-w-5xl">
        {LANDING_FAQ.map((item) => (
          <details key={item.question} className="group">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-medium [&::-webkit-details-marker]:hidden">
              {item.question}
              <Plus
                className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-45 motion-reduce:transition-none"
                aria-hidden="true"
              />
            </summary>
            <p className="pb-5 text-pretty text-muted-foreground">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </LandingSection>
  );
}
