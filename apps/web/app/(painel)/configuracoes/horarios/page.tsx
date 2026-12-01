import type { BusinessHoursInput } from "@ruby/shared";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BusinessHoursForm } from "@/components/settings/business-hours-form";
import { requireCurrentTenant } from "@/lib/current-tenant";
import { serverApi } from "@/lib/server-api";

export const metadata: Metadata = { title: "Horários · Ruby" };

export default function HorariosPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Horários de funcionamento
      </h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        O Ruby só oferece horários dentro destes intervalos. Use dois intervalos
        no mesmo dia para a pausa do almoço.
      </p>
      <Suspense
        fallback={
          <div className="h-[34rem] animate-pulse rounded-md bg-muted" />
        }
      >
        <Hours />
      </Suspense>
    </main>
  );
}

async function Hours() {
  const tenant = await requireCurrentTenant();
  const hours = await serverApi<BusinessHoursInput>("/v1/business-hours", {
    tenantId: tenant.id,
  });
  return <BusinessHoursForm initial={hours} />;
}
