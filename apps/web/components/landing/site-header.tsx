import { cn } from "cn";
import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { wrap } from "./section";

const LINKS = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#funcionalidades", label: "Funcionalidades" },
  { href: "#planos", label: "Planos" },
  { href: "#duvidas", label: "Dúvidas" },
];

// Below lg the header holds only the wordmark; sections and actions move to
// the floating bottom bar (mobile-nav.tsx).
export function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-sidebar-border bg-sidebar">
      <div
        className={`${wrap} flex h-16 items-center justify-center lg:justify-between gap-6`}
      >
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
            className="h-7 w-auto "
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
      </div>
    </header>
  );
}
