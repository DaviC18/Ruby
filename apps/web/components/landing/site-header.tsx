"use client";

import { cn } from "cn";
import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { wrap } from "./section";

const LINKS = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#funcionalidades", label: "Funcionalidades" },
  { href: "#planos", label: "Planos" },
  { href: "#duvidas", label: "Dúvidas" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className={`${wrap} flex h-16 items-center justify-between gap-6`}>
        <Link
          href="/"
          aria-label="Ruby, início"
          className="flex min-h-11 items-center gap-2.5"
        >
          <Image
            src="/ruby-mark.png"
            alt=""
            width={56}
            height={96}
            priority
            className="h-7 w-auto"
          />
          <span translate="no" className="text-lg font-semibold tracking-tight">
            Ruby
          </span>
        </Link>

        <nav aria-label="Seções" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link
            href="/entrar"
            className={cn(
              buttonVariants({ variant: "ghost", size: "lg" }),
              "h-10 rounded-full px-4",
            )}
          >
            Entrar
          </Link>
          <Link
            href="/cadastro"
            className={cn(
              buttonVariants({ size: "lg" }),
              "h-10 rounded-full px-4",
            )}
          >
            Criar conta grátis
          </Link>
        </div>

        <button
          type="button"
          className="grid size-11 place-items-center rounded-md lg:hidden"
          aria-expanded={open}
          aria-controls="menu-celular"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? (
            <X className="size-5" aria-hidden="true" />
          ) : (
            <Menu className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {open && (
        <div
          id="menu-celular"
          className="fixed inset-x-0 top-16 bottom-0 overflow-y-auto bg-background lg:hidden"
        >
          <nav aria-label="Seções" className={`${wrap} py-6`}>
            <ul className="divide-y border-b">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-14 items-center text-lg"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-8 grid gap-3">
              <Link
                href="/cadastro"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 rounded-full text-base",
                )}
              >
                Criar conta grátis
              </Link>
              <Link
                href="/entrar"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-12 rounded-full text-base",
                )}
              >
                Entrar
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
