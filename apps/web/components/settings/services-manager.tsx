"use client";

import { type ServiceDto, serviceInput } from "@ruby/shared";
import { LoaderCircle } from "lucide-react";
import { type FormEvent, useId, useState, useTransition } from "react";
import {
  createService,
  removeService,
  updateService,
} from "@/app/(painel)/configuracoes/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { centsToInput, formatBrl, parseBrlToCents } from "@/lib/money";

type Modality = ServiceDto["modality"];
type Field = "name" | "durationMin" | "price";
type Draft = {
  name: string;
  duration: string;
  price: string;
  modality: Modality;
};

const EMPTY: Draft = {
  name: "",
  duration: "",
  price: "",
  modality: "in_person",
};

const MODALITY_LABEL: Record<Modality, string> = {
  in_person: "Presencial",
  online: "Online",
};

// The shared schema's limits, worded for the owner (Zod's own text is English).
const MESSAGES: Record<Field, string> = {
  name: "Digite o nome do serviço, com 2 a 80 caracteres.",
  durationMin: "A duração deve ser de 5 a 480 minutos.",
  price: "Digite um preço válido, como 40,00.",
};

const SAVE_ERROR = "Não foi possível salvar. Tente de novo.";

// Same order as GET /v1/services.
function sortByName(list: ServiceDto[]): ServiceDto[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

function toDraft(s: ServiceDto): Draft {
  return {
    name: s.name,
    duration: String(s.durationMin),
    price: centsToInput(s.priceBrlCents),
    modality: s.modality,
  };
}

export function ServicesManager({ initial }: { initial: ServiceDto[] }) {
  const id = useId();
  const [services, setServices] = useState(initial);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const editing = services.find((s) => s.id === editingId);

  function reset() {
    setDraft(EMPTY);
    setEditingId(null);
    setErrors({});
    setFormError(null);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const price = parseBrlToCents(draft.price);
    const duration = /^\d+$/.test(draft.duration.trim())
      ? Number(draft.duration)
      : Number.NaN;
    const parsed = serviceInput.safeParse({
      name: draft.name,
      durationMin: duration,
      priceBrlCents: price ?? undefined,
      modality: draft.modality,
    });
    const found: Partial<Record<Field, string>> = {};
    if (price === null) found.price = MESSAGES.price;
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "name" || key === "durationMin") found[key] = MESSAGES[key];
        if (key === "priceBrlCents") found.price = MESSAGES.price;
      }
    }
    setErrors(found);
    if (!parsed.success || Object.keys(found).length > 0) {
      const first = (["name", "durationMin", "price"] as const).find(
        (k) => found[k],
      );
      if (first) document.getElementById(`${id}-${first}`)?.focus();
      return;
    }

    startTransition(async () => {
      const result = editingId
        ? await updateService(editingId, {
            ...parsed.data,
            // Clearing the field removes the price instead of keeping the old one.
            priceBrlCents: parsed.data.priceBrlCents ?? null,
          })
        : await createService(parsed.data);
      if (!result.ok) {
        setFormError(SAVE_ERROR);
        return;
      }
      const saved = result.data;
      setServices((current) =>
        sortByName([...current.filter((s) => s.id !== saved.id), saved]),
      );
      reset();
    });
  }

  function onRemove(serviceId: string) {
    setListError(null);
    startTransition(async () => {
      const result = await removeService(serviceId);
      if (!result.ok) {
        setListError("Não foi possível remover o serviço. Tente de novo.");
        return;
      }
      setServices((current) => current.filter((s) => s.id !== serviceId));
      setConfirmingId(null);
      if (editingId === serviceId) reset();
    });
  }

  const field = (name: Field) => ({
    id: `${id}-${name}`,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${id}-${name}-erro` : undefined,
  });

  const fieldError = (name: Field) =>
    errors[name] && (
      <p id={`${id}-${name}-erro`} className="text-sm text-destructive">
        {errors[name]}
      </p>
    );

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
      <section aria-labelledby={`${id}-lista`}>
        <h2
          id={`${id}-lista`}
          className="border-b-2 border-foreground/70 pb-3 text-lg font-semibold tracking-tight"
        >
          Seus serviços
        </h2>
        {services.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            Nenhum serviço cadastrado ainda.
          </p>
        ) : (
          <ul aria-label="Serviços cadastrados" className="divide-y border-b">
            {services.map((s) => (
              <li key={s.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.name}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      <span className="font-mono tabular-nums">
                        {s.durationMin} min
                        {s.priceBrlCents !== null &&
                          ` · ${formatBrl(s.priceBrlCents)}`}
                      </span>{" "}
                      · {MODALITY_LABEL[s.modality]}
                    </p>
                  </div>
                  {confirmingId !== s.id && (
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="lg"
                        aria-label={`Editar ${s.name}`}
                        onClick={() => {
                          setEditingId(s.id);
                          setDraft(toDraft(s));
                          setErrors({});
                          setFormError(null);
                          document.getElementById(`${id}-name`)?.focus();
                        }}
                      >
                        Editar
                      </Button>
                      <Button
                        variant="ghost"
                        size="lg"
                        aria-label={`Remover ${s.name}`}
                        onClick={() => setConfirmingId(s.id)}
                      >
                        Remover
                      </Button>
                    </div>
                  )}
                </div>
                {confirmingId === s.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md bg-destructive/8 px-3 py-2.5">
                    <p className="flex-1 text-sm">
                      Remover este serviço? Ele deixa de aparecer no menu.
                    </p>
                    <Button
                      variant="destructive"
                      size="lg"
                      disabled={pending}
                      onClick={() => onRemove(s.id)}
                    >
                      Sim, remover
                    </Button>
                    <Button
                      variant="ghost"
                      size="lg"
                      onClick={() => setConfirmingId(null)}
                    >
                      Cancelar
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {listError && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {listError}
          </p>
        )}
      </section>

      <section aria-labelledby={`${id}-form`}>
        <h2
          id={`${id}-form`}
          className="border-b-2 border-foreground/70 pb-3 text-lg font-semibold tracking-tight"
        >
          {editing ? "Editar serviço" : "Novo serviço"}
        </h2>
        <form
          noValidate
          onSubmit={onSubmit}
          className="mt-4 flex flex-col gap-5"
        >
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-name`} className="text-sm font-medium">
              Nome do serviço
            </label>
            <Input
              {...field("name")}
              value={draft.name}
              maxLength={80}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            {fieldError("name")}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label
                htmlFor={`${id}-durationMin`}
                className="text-sm font-medium"
              >
                Duração (min)
              </label>
              <Input
                {...field("durationMin")}
                value={draft.duration}
                inputMode="numeric"
                className="font-mono tabular-nums"
                onChange={(e) =>
                  setDraft({ ...draft, duration: e.target.value })
                }
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor={`${id}-price`} className="text-sm font-medium">
                Preço (R$)
              </label>
              <Input
                {...field("price")}
                value={draft.price}
                inputMode="decimal"
                placeholder="Opcional"
                className="font-mono tabular-nums"
                onChange={(e) => setDraft({ ...draft, price: e.target.value })}
              />
            </div>
          </div>
          {fieldError("durationMin")}
          {fieldError("price")}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Modalidade</legend>
            <div className="flex gap-6">
              {(Object.keys(MODALITY_LABEL) as Modality[]).map((m) => (
                <label key={m} className="flex h-9 items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="modality"
                    value={m}
                    checked={draft.modality === m}
                    onChange={() => setDraft({ ...draft, modality: m })}
                    className="size-4 accent-primary"
                  />
                  {MODALITY_LABEL[m]}
                </label>
              ))}
            </div>
          </fieldset>

          {formError && (
            <p
              role="alert"
              className="rounded-md bg-destructive/8 px-3 py-2.5 text-sm text-destructive"
            >
              {formError}
            </p>
          )}

          <div className="flex flex-col gap-2">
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
              {editing ? "Salvar serviço" : "Adicionar serviço"}
            </Button>
            {editing && (
              <Button
                type="button"
                variant="ghost"
                className="h-11 w-full"
                onClick={reset}
              >
                Cancelar edição
              </Button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
