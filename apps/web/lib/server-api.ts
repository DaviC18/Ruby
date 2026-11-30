import { cookies } from "next/headers";
import { API_URL, ApiError } from "./api";

/**
 * API call from the Next server (Server Components and Server Functions).
 * Forwards the visitor's cookies so the API sees their Better Auth session.
 */
export async function serverApi<T>(
  path: string,
  init: RequestInit & { tenantId?: string } = {},
): Promise<T> {
  const { tenantId, headers, ...rest } = init;
  const cookie = (await cookies()).toString();
  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    cache: "no-store",
    headers: {
      // Fastify rejects an empty body sent as JSON, so only label real bodies.
      ...(rest.body ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
      ...(tenantId ? { "x-tenant-id": tenantId } : {}),
      ...headers,
    },
  });
  const body = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}
