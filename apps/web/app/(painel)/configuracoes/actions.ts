"use server";

import {
  type BusinessHoursInput,
  businessHoursInput,
  type ServiceDto,
  type ServicePatchInput,
  serviceInput,
  servicePatchInput,
} from "@ruby/shared";
import { requireCurrentTenant } from "@/lib/current-tenant";
import { serverApi } from "@/lib/server-api";

// Every action re-checks the session and the business through the API
// (requireCurrentTenant); proxy.ts alone is not enough for Server Functions.

export type ActionResult<T> = { ok: true; data: T } | { ok: false };

async function run<T>(work: (tenantId: string) => Promise<T>) {
  const tenant = await requireCurrentTenant();
  try {
    return { ok: true, data: await work(tenant.id) } as ActionResult<T>;
  } catch {
    return { ok: false } as ActionResult<T>;
  }
}

export async function saveBusinessHours(
  input: BusinessHoursInput,
): Promise<ActionResult<BusinessHoursInput>> {
  const parsed = businessHoursInput.safeParse(input);
  if (!parsed.success) return { ok: false };
  return run((tenantId) =>
    serverApi<BusinessHoursInput>("/v1/business-hours", {
      method: "PUT",
      tenantId,
      body: JSON.stringify(parsed.data),
    }),
  );
}

const listServices = (tenantId: string) =>
  serverApi<ServiceDto[]>("/v1/services", { tenantId });

export async function createService(
  input: unknown,
): Promise<ActionResult<ServiceDto[]>> {
  const parsed = serviceInput.safeParse(input);
  if (!parsed.success) return { ok: false };
  return run(async (tenantId) => {
    await serverApi("/v1/services", {
      method: "POST",
      tenantId,
      body: JSON.stringify(parsed.data),
    });
    return listServices(tenantId);
  });
}

export async function updateService(
  id: string,
  patch: ServicePatchInput,
): Promise<ActionResult<ServiceDto[]>> {
  const parsed = servicePatchInput.safeParse(patch);
  if (!parsed.success) return { ok: false };
  return run(async (tenantId) => {
    await serverApi(`/v1/services/${encodeURIComponent(id)}`, {
      method: "PATCH",
      tenantId,
      body: JSON.stringify(parsed.data),
    });
    return listServices(tenantId);
  });
}

export async function removeService(
  id: string,
): Promise<ActionResult<ServiceDto[]>> {
  return run(async (tenantId) => {
    await serverApi(`/v1/services/${encodeURIComponent(id)}`, {
      method: "DELETE",
      tenantId,
    });
    return listServices(tenantId);
  });
}
