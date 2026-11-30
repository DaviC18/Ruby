import type { Metadata } from "next";

export const metadata: Metadata = { title: "Horários · Ruby" };

// TODO(fase 1, task 10): business hours editor.
export default function HorariosPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Horários de funcionamento
      </h1>
      <p className="mt-2 text-muted-foreground">
        Em breve você cadastra aqui os dias e horários em que atende.
      </p>
    </main>
  );
}
