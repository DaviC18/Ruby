"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

// Lives at the root so it also catches errors thrown by the painel layout
// (requireCurrentTenant when the API is down), which a boundary inside the
// (painel) segment cannot catch.
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">
        Não foi possível carregar esta página
      </h1>
      <p className="mt-2 text-muted-foreground">
        O Ruby não respondeu agora. Seus dados estão salvos. Tente de novo em
        alguns instantes.
      </p>
      <Button className="mt-6 self-start" onClick={() => retry()}>
        Tentar de novo
      </Button>
    </main>
  );
}
