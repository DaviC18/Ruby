"use client";

import { type BusinessHoursInput, businessHoursInput } from "@ruby/shared";
import { LoaderCircle, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";
import { saveBusinessHours } from "@/app/(painel)/configuracoes/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Interval = { open: string; close: string };
type DayState = { open: boolean; intervals: Interval[] };
type Week = Record<number, DayState>;
type DayErrors = { day?: string; intervals: Record<number, string> };

// weekday follows JS Date#getDay: 0 = domingo. The week starts on Monday here.
const DAYS = [
  { weekday: 1, name: "Segunda" },
  { weekday: 2, name: "Terça" },
  { weekday: 3, name: "Quarta" },
  { weekday: 4, name: "Quinta" },
  { weekday: 5, name: "Sexta" },
  { weekday: 6, name: "Sábado" },
  { weekday: 0, name: "Domingo" },
] as const;

const DEFAULT_INTERVAL: Interval = { open: "09:00", close: "18:00" };

function toWeek(hours: BusinessHoursInput): Week {
  const week: Week = {};
  for (const { weekday } of DAYS)
    week[weekday] = { open: false, intervals: [] };
  for (const d of hours.days) {
    if (d.intervals.length)
      week[d.weekday] = { open: true, intervals: d.intervals };
  }
  return week;
}

function toInput(week: Week): BusinessHoursInput {
  const days = Object.entries(week)
    .filter(([, d]) => d.open && d.intervals.length > 0)
    .map(([weekday, d]) => ({
      weekday: Number(weekday),
      intervals: d.intervals,
    }))
    .sort((a, b) => a.weekday - b.weekday);
  return { days };
}

/** Maps Zod issues (paths into `days[]`) back onto the weekday they belong to. */
function toErrors(input: BusinessHoursInput): Record<number, DayErrors> | null {
  const parsed = businessHoursInput.safeParse(input);
  if (parsed.success) return null;
  const errors: Record<number, DayErrors> = {};
  for (const issue of parsed.error.issues) {
    const [, dayIndex, field, intervalIndex] = issue.path;
    const weekday = input.days[Number(dayIndex)]?.weekday;
    if (weekday === undefined) continue;
    errors[weekday] ??= { intervals: {} };
    if (field === "intervals" && typeof intervalIndex === "number") {
      errors[weekday].intervals[intervalIndex] ??= issue.message;
    } else {
      errors[weekday].day ??= issue.message;
    }
  }
  return errors;
}

const timeInput =
  "h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 font-mono text-base tabular-nums outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/15";

export function BusinessHoursForm({
  initial,
}: {
  initial: BusinessHoursInput;
}) {
  const [week, setWeek] = useState(() => toWeek(initial));
  const [errors, setErrors] = useState<Record<number, DayErrors>>({});
  const [status, setStatus] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function update(weekday: number, change: (d: DayState) => DayState) {
    setWeek((w) => ({
      ...w,
      [weekday]: change(w[weekday] ?? { open: false, intervals: [] }),
    }));
    setStatus("");
  }

  function onSave() {
    const input = toInput(week);
    const found = toErrors(input);
    setErrors(found ?? {});
    setFormError(null);
    setStatus("");
    if (found) {
      // Errors render on the next paint; then focus the first invalid field.
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLInputElement>('form input[aria-invalid="true"]')
          ?.focus(),
      );
      return;
    }
    startTransition(async () => {
      const result = await saveBusinessHours(input);
      if (result.ok) {
        setWeek(toWeek(result.data));
        setStatus("Horários salvos.");
      } else {
        setFormError("Não foi possível salvar os horários. Tente de novo.");
      }
    });
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <div className="divide-y border-y">
        {DAYS.map(({ weekday, name }) => {
          const d = week[weekday] ?? { open: false, intervals: [] };
          const dayErrors = errors[weekday];
          return (
            <fieldset
              key={weekday}
              className="grid gap-3 py-4 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6"
            >
              <legend className="sr-only">{name}</legend>
              <label className="flex h-11 items-center gap-3 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={d.open}
                  aria-label={`Aberto ${name}`}
                  onChange={(e) => {
                    const open = e.target.checked;
                    update(weekday, (prev) => ({
                      open,
                      intervals:
                        open && prev.intervals.length === 0
                          ? [{ ...DEFAULT_INTERVAL }]
                          : prev.intervals,
                    }));
                  }}
                  className="size-4 accent-primary"
                />
                <span aria-hidden="true">{name}</span>
              </label>

              {d.open ? (
                <div className="flex flex-col gap-2">
                  {d.intervals.map((interval, i) => {
                    const error = dayErrors?.intervals[i];
                    const errorId = `horario-${weekday}-${i}-erro`;
                    return (
                      // biome-ignore lint/suspicious/noArrayIndexKey: intervals have no id; order is the identity
                      <div key={i} className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-2">
                          <input
                            type="time"
                            value={interval.open}
                            aria-label={`Abre, intervalo ${i + 1}`}
                            aria-invalid={error ? true : undefined}
                            aria-describedby={error ? errorId : undefined}
                            onChange={(e) =>
                              update(weekday, (prev) => ({
                                ...prev,
                                intervals: prev.intervals.map((iv, j) =>
                                  j === i
                                    ? { ...iv, open: e.target.value }
                                    : iv,
                                ),
                              }))
                            }
                            className={timeInput}
                          />
                          <span className="shrink-0 text-sm text-muted-foreground">
                            às
                          </span>
                          <input
                            type="time"
                            value={interval.close}
                            aria-label={`Fecha, intervalo ${i + 1}`}
                            aria-invalid={error ? true : undefined}
                            aria-describedby={error ? errorId : undefined}
                            onChange={(e) =>
                              update(weekday, (prev) => ({
                                ...prev,
                                intervals: prev.intervals.map((iv, j) =>
                                  j === i
                                    ? { ...iv, close: e.target.value }
                                    : iv,
                                ),
                              }))
                            }
                            className={timeInput}
                          />
                          <button
                            type="button"
                            aria-label={`Remover intervalo ${i + 1}`}
                            disabled={d.intervals.length === 1}
                            onClick={() =>
                              update(weekday, (prev) => ({
                                ...prev,
                                intervals: prev.intervals.filter(
                                  (_, j) => j !== i,
                                ),
                              }))
                            }
                            className={cn(
                              "grid size-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground",
                              d.intervals.length === 1 && "invisible",
                            )}
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                        {error && (
                          <p id={errorId} className="text-sm text-destructive">
                            {error}
                          </p>
                        )}
                      </div>
                    );
                  })}
                  {dayErrors?.day && (
                    <p className="text-sm text-destructive">{dayErrors.day}</p>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      update(weekday, (prev) => ({
                        ...prev,
                        intervals: [...prev.intervals, { open: "", close: "" }],
                      }))
                    }
                    className="flex h-9 items-center gap-2 self-start rounded-md px-2 text-sm font-medium text-link hover:bg-muted"
                  >
                    <Plus className="size-4" />
                    Adicionar intervalo
                  </button>
                </div>
              ) : (
                <p className="flex h-11 items-center text-sm text-muted-foreground">
                  Fechado
                </p>
              )}
            </fieldset>
          );
        })}
      </div>

      {formError && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-destructive/8 px-3 py-2.5 text-sm text-destructive"
        >
          {formError}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Button
          type="submit"
          size="lg"
          className="h-11 px-6"
          disabled={pending}
        >
          {pending && (
            <LoaderCircle
              className="motion-safe:animate-spin"
              data-icon="inline-start"
            />
          )}
          {pending ? "Salvando…" : "Salvar horários"}
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {status}
        </p>
      </div>
    </form>
  );
}
