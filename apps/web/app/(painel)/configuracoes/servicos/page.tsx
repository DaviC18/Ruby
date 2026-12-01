import type { ServiceDto } from "@ruby/shared";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ServicesManager } from "@/components/settings/services-manager";
import { requireCurrentTenant } from "@/lib/current-tenant";
import { serverApi } from "@/lib/server-api";

export const metadata: Metadata = { title: "Serviços · Ruby" };

export default function ServicosPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Serviços
      </h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        O que seus clientes podem agendar pelo WhatsApp, com duração e preço.
      </p>
      <Suspense
        fallback={<div className="h-80 animate-pulse rounded-md bg-muted" />}
      >
        <Services />
      </Suspense>
    </main>
  );
}

async function Services() {
  const tenant = await requireCurrentTenant();
  const services = await serverApi<ServiceDto[]>("/v1/services", {
    tenantId: tenant.id,
  });
  return <ServicesManager initial={services} />;
}
