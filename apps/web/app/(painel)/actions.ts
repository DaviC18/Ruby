"use server";

import { cookies } from "next/headers";
import { TENANT_COOKIE } from "@/lib/current-tenant";

/** Called on sign-out, so the next owner on this browser starts clean. */
export async function clearCurrentTenant(): Promise<void> {
  (await cookies()).delete(TENANT_COOKIE);
}
