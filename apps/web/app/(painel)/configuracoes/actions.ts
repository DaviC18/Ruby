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

// Each service action returns only what changed and the client merges it, so a
// failed follow-up read can never report a saved service as an error (and get
// it created twice on retry).

export async function createService(
  input: unknown,
): Promise<ActionResult<ServiceDto>> {
  const parsed = serviceInput.safeParse(input);
  if (!parsed.success) return { ok: false };
  return run((tenantId) =>
    serverApi<ServiceDto>("/v1/services", {
      method: "POST",
      tenantId,
      body: JSON.stringify(parsed.data),
    }),
  );
}

export async function updateService(
  id: string,
  patch: ServicePatchInput,
): Promise<ActionResult<ServiceDto>> {
  const parsed = servicePatchInput.safeParse(patch);
  if (!parsed.success) return { ok: false };
  return run((tenantId) =>
    serverApi<ServiceDto>(`/v1/services/${encodeURIComponent(id)}`, {
      method: "PATCH",
      tenantId,
      body: JSON.stringify(parsed.data),
    }),
  );
}

export async function removeService(id: string): Promise<ActionResult<null>> {
  return run(async (tenantId) => {
    await serverApi(`/v1/services/${encodeURIComponent(id)}`, {
      method: "DELETE",
      tenantId,
    });
    return null;
  });
}
