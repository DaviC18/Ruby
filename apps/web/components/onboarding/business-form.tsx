"use client";

import { DEFAULT_TIMEZONE } from "@ruby/shared";
import { LoaderCircle } from "lucide-react";
import { useActionState, useId } from "react";
import {
  type CreateBusinessState,
  createBusiness,
} from "@/app/onboarding/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Brazil's IANA zones, one per distinct rule set the owner would recognize.
const TIMEZONES = [
  { value: "America/Sao_Paulo", label: "Horário de Brasília" },
  { value: "America/Noronha", label: "Fernando de Noronha" },
  { value: "America/Manaus", label: "Amazonas" },
  { value: "America/Cuiaba", label: "Mato Grosso" },
  { value: "America/Campo_Grande", label: "Mato Grosso do Sul" },
  { value: "America/Porto_Velho", label: "Rondônia" },
  { value: "America/Boa_Vista", label: "Roraima" },
  { value: "America/Rio_Branco", label: "Acre" },
] as const;

export function BusinessForm() {
  const id = useId();
  const [state, action, pending] = useActionState<
    CreateBusinessState,
    FormData
  >(createBusiness, {});
  const errors = state.fieldErrors ?? {};

  return (
    <form action={action} noValidate className="mt-8 flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-name`} className="text-sm font-medium">
          Nome do negócio
        </label>
        <Input
          id={`${id}-name`}
          name="name"
          required
          maxLength={80}
          autoComplete="organization"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? `${id}-name-erro` : undefined}
        />
        {errors.name && (
          <p id={`${id}-name-erro`} className="text-sm text-destructive">
            {errors.name}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-timezone`} className="text-sm font-medium">
          Fuso horário
        </label>
        <select
          id={`${id}-timezone`}
          name="timezone"
          defaultValue={DEFAULT_TIMEZONE}
          aria-invalid={errors.timezone ? true : undefined}
          aria-describedby={errors.timezone ? `${id}-timezone-erro` : undefined}
          className="h-11 w-full rounded-md border border-input bg-card px-3 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 aria-invalid:border-destructive"
        >
          {TIMEZONES.map((tz) => (
            <option key={tz.value} value={tz.value}>
              {tz.label}
            </option>
          ))}
        </select>
        {errors.timezone && (
          <p id={`${id}-timezone-erro`} className="text-sm text-destructive">
            {errors.timezone}
          </p>
        )}
      </div>

      {state.formError && (
        <p
          role="alert"
          className="rounded-md bg-destructive/8 px-3 py-2.5 text-sm text-destructive"
        >
          {state.formError}
        </p>
      )}

      <Button
        type="submit"
        className="h-11 w-full text-base"
        disabled={pending}
      >
        {pending && (
          <LoaderCircle
            className="motion-safe:animate-spin"
            data-icon="inline-start"
          />
        )}
        {pending ? "Criando negócio…" : "Criar negócio"}
      </Button>
    </form>
  );
}
