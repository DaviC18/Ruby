import type { Metadata } from "next";

export const metadata: Metadata = { title: "Serviços · Ruby" };

// TODO(fase 1, task 10): services list and form.
export default function ServicosPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Serviços
      </h1>
      <p className="mt-2 text-muted-foreground">
        Em breve você cadastra aqui o que oferece, com duração e preço.
      </p>
    </main>
  );
}
