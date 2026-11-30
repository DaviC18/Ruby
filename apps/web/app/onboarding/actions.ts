"use server";

import { createTenantInput, type TenantDto } from "@ruby/shared";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api";
import { TENANT_COOKIE } from "@/lib/current-tenant";
import { serverApi } from "@/lib/server-api";

export type CreateBusinessState = {
  fieldErrors?: Partial<Record<"name" | "timezone", string>>;
  formError?: string;
};

const NAME_ERROR = "Digite o nome do negócio, com 2 a 80 caracteres.";
const TIMEZONE_ERROR = "Escolha um fuso horário da lista.";

export async function createBusiness(
  _prev: CreateBusinessState,
  formData: FormData,
): Promise<CreateBusinessState> {
  const parsed = createTenantInput.safeParse({
    name: formData.get("name"),
    timezone: formData.get("timezone") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: CreateBusinessState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === "name") fieldErrors.name = NAME_ERROR;
      if (issue.path[0] === "timezone") fieldErrors.timezone = TIMEZONE_ERROR;
    }
    return { fieldErrors };
  }

  // The API checks the session itself; proxy.ts only saw a cookie.
  let tenant: TenantDto;
  try {
    tenant = await serverApi<TenantDto>("/v1/tenants", {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/entrar?next=%2Fonboarding");
    }
    return { formError: "Não foi possível criar o negócio. Tente de novo." };
  }

  (await cookies()).set(TENANT_COOKIE, tenant.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect("/configuracoes/horarios");
}
