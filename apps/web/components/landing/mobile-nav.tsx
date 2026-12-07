"use client";

import { cn } from "cn";
import {
  CircleHelp,
  LayoutGrid,
  LogIn,
  type LucideIcon,
  Tag,
  UserPlus,
  Workflow,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type Item = { id: string; label: string; icon: LucideIcon };

const SECTIONS: Item[] = [
  { id: "como-funciona", label: "Como funciona", icon: Workflow },
  { id: "funcionalidades", label: "Funcionalidades", icon: LayoutGrid },
  { id: "planos", label: "Planos", icon: Tag },
  { id: "duvidas", label: "Dúvidas", icon: CircleHelp },
];

// Floating bottom bar for phones and tablets (below lg): the sections as
// icons, sign-in, and the main action as a round button beside the pill.
export function MobileNav() {
  const active = useActiveSection(SECTIONS.map((s) => s.id));

  return (
    <nav
      aria-label="Navegação rápida"
      className="fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-center gap-2 px-3 lg:hidden"
    >
      <ul className="flex h-14 max-w-md flex-1 items-center justify-around rounded-full border border-border bg-background/70 px-2 shadow-xl shadow-black/50 backdrop-blur-xl">
        {SECTIONS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id;
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                aria-label={label}
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "grid size-11 place-items-center rounded-full transition-colors",
                  isActive
                    ? "bg-primary/20 text-link"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-6" strokeWidth={1.8} aria-hidden="true" />
              </a>
            </li>
          );
        })}
        <li>
          <Link
            href="/entrar"
            aria-label="Entrar"
            className="grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
          >
            <LogIn className="size-6" strokeWidth={1.8} aria-hidden="true" />
          </Link>
        </li>
      </ul>
      <Link
        href="/cadastro"
        aria-label="Criar conta grátis"
        className="grid size-14 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-xl shadow-black/50 transition-colors hover:bg-primary/85 active:translate-y-px"
      >
        <UserPlus className="size-6" strokeWidth={2} aria-hidden="true" />
      </Link>
    </nav>
  );
}

/** Id of the section crossing the middle of the screen, if any. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join(",");

  useEffect(() => {
    const sections = key
      .split(",")
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
          else
            setActive((current) =>
              current === entry.target.id ? null : current,
            );
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const section of sections) observer.observe(section);
    return () => observer.disconnect();
  }, [key]);

  return active;
}
