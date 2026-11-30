"use client";

import {
  Clock,
  House,
  LoaderCircle,
  LogOut,
  type LucideIcon,
  Menu,
  Tags,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearCurrentTenant } from "@/app/(painel)/actions";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { Wordmark } from "./wordmark";

type NavItem = { href: string; label: string; icon: LucideIcon };

// Only screens that exist; Conversas, Agendamentos etc. join as their phases land.
const NAV: NavItem[] = [{ href: "/inicio", label: "Início", icon: House }];
const SETTINGS: NavItem[] = [
  { href: "/configuracoes/horarios", label: "Horários", icon: Clock },
  { href: "/configuracoes/servicos", label: "Serviços", icon: Tags },
];

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const { href, label, icon: Icon } = item;
  const active = pathname.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-10 items-center gap-3 rounded-md px-3 text-sm text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        active &&
          "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0 top-2.5 bottom-2.5 w-px rounded-full bg-transparent",
          active && "bg-sidebar-primary",
        )}
      />
      <Icon
        className={cn("size-4", active && "text-sidebar-primary")}
        strokeWidth={1.75}
      />
      <span className="flex-1">{label}</span>
    </Link>
  );
}

export function Sidebar({ businessName }: { businessName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: close the drawer on navigation
  useEffect(() => setOpen(false), [pathname]);

  async function signOut() {
    setLeaving(true);
    try {
      await authClient.signOut();
      await clearCurrentTenant();
    } finally {
      // Even if the API was unreachable, the login page is the safe place.
      router.replace("/entrar");
      router.refresh();
    }
  }

  const nav = (
    <nav aria-label="Principal" className="flex flex-1 flex-col gap-0.5 px-3">
      {NAV.map((item) => (
        <NavLink key={item.href} item={item} pathname={pathname} />
      ))}
      {/* The nav renders twice (rail + mobile drawer), so no ids here. */}
      <p
        aria-hidden="true"
        className="mt-5 mb-1 px-3 text-xs font-medium tracking-wide text-sidebar-muted uppercase"
      >
        Configurações
      </p>
      <ul aria-label="Configurações" className="flex flex-col gap-0.5">
        {SETTINGS.map((item) => (
          <li key={item.href}>
            <NavLink item={item} pathname={pathname} />
          </li>
        ))}
      </ul>
    </nav>
  );

  const footer = (
    <div className="border-t border-sidebar-border px-3 py-3">
      <div className="flex items-center gap-3 px-3 py-2">
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-md bg-sidebar-accent text-xs font-semibold text-sidebar-foreground"
        >
          {businessName
            .split(" ")
            .filter(
              (w) =>
                !["de", "da", "do", "das", "dos", "e"].includes(
                  w.toLowerCase(),
                ),
            )
            .slice(0, 2)
            .map((w) => w[0])
            .join("")}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-sidebar-foreground">
          {businessName}
        </span>
      </div>
      <button
        type="button"
        onClick={signOut}
        disabled={leaving}
        className="flex h-9 w-full items-center gap-3 rounded-md px-3 text-sm text-sidebar-muted transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground disabled:opacity-60"
      >
        {leaving ? (
          <LoaderCircle
            className="size-4 motion-safe:animate-spin"
            strokeWidth={1.75}
          />
        ) : (
          <LogOut className="size-4" strokeWidth={1.75} />
        )}
        Sair
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-sidebar lg:flex">
        <div className="flex h-16 items-center px-6">
          <Link href="/inicio" aria-label="Ruby, início">
            <Wordmark />
          </Link>
        </div>
        {nav}
        {footer}
      </aside>

      {/* Mobile bar + drawer */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-sidebar px-4 lg:hidden">
        <Link href="/inicio" aria-label="Ruby, início">
          <Wordmark />
        </Link>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="menu-mobile"
          className="grid size-10 place-items-center rounded-md text-sidebar-foreground hover:bg-sidebar-accent"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
          <span className="sr-only">{open ? "Fechar menu" : "Abrir menu"}</span>
        </button>
      </header>
      {open && (
        <div
          id="menu-mobile"
          className="fixed inset-x-0 top-14 bottom-0 z-30 flex flex-col bg-sidebar pt-2 lg:hidden"
        >
          {nav}
          {footer}
        </div>
      )}
    </>
  );
}
