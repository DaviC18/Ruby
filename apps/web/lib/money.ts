/**
 * Parses a price typed in reais ("40", "40,00", "1.234,5", "R$ 40,00") into
 * cents. Empty -> undefined (no price). Anything else -> null (invalid).
 */
export function parseBrlToCents(raw: string): number | undefined | null {
  const text = raw.replace(/R\$/i, "").replace(/\s/g, "");
  if (text === "") return undefined;
  // Brazilian format: "." groups thousands, "," separates cents.
  const match = text.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/);
  if (!match) return null;
  const reais = Number((match[1] ?? "0").replaceAll(".", ""));
  const cents = Number((match[2] ?? "0").padEnd(2, "0"));
  const total = reais * 100 + cents;
  return Number.isSafeInteger(total) ? total : null;
}

const reaisFmt = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 4000 -> "R$ 40,00" (plain space, so it reads and matches as typed). */
export function formatBrl(cents: number): string {
  return `R$ ${reaisFmt.format(cents / 100)}`;
}

/** 4000 -> "40,00", for putting a price back in the form. */
export function centsToInput(cents: number | null): string {
  return cents === null ? "" : reaisFmt.format(cents / 100);
}
