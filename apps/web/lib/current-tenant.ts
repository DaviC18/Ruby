import type { TenantDto } from "@ruby/shared";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ApiError } from "./api";
import { PATH_HEADER } from "./path-header";
import { serverApi } from "./server-api";

/** Business the owner is working in; set after creating or picking one. */
export const TENANT_COOKIE = "ruby_tenant";

export async function getCurrentTenantId(): Promise<string | null> {
  return (await cookies()).get(TENANT_COOKIE)?.value ?? null;
}

/**
 * The signed-in owner's current business. proxy.ts only checks that a session
 * cookie exists; this is the real check, done by the API:
 * - no valid session (expired, revoked, forged) -> /entrar?next=<path>
 * - no business yet -> /onboarding
 * The `ruby_tenant` cookie only picks among the owner's own businesses; an id
 * they are not a member of falls back to the first one.
 * Cached per request, so the layout and the page share one API call.
 */
export const requireCurrentTenant = cache(async (): Promise<TenantDto> => {
  let tenants: TenantDto[];
  try {
    tenants = await serverApi<TenantDto[]>("/v1/tenants");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      const path = (await headers()).get(PATH_HEADER) ?? "/inicio";
      redirect(`/entrar?next=${encodeURIComponent(path)}`);
    }
    throw error;
  }
  const currentId = await getCurrentTenantId();
  const tenant = tenants.find((t) => t.id === currentId) ?? tenants[0];
  if (!tenant) redirect("/onboarding");
  return tenant;
});
