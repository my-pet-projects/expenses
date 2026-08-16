export function normalizeCsvText(raw: string): string {
  return raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function assertNonEmptyCsv(raw: string): void {
  if (!raw || raw.trim().length === 0) throw new Error("File is empty");
}

export function splitCsvLines(raw: string, filterEmpty = false): string[] {
  const lines = normalizeCsvText(raw).split("\n");
  return filterEmpty ? lines.filter((l) => l.trim()) : lines;
}

export function parseDdMmYyyy(raw: string): string {
  const trimmed = raw.trim().slice(0, 10);
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function toMinorUnits(normalized: string): number | null {
  const value = parseFloat(normalized);
  if (isNaN(value)) return null;
  return Math.round(value * 100);
}

export function parseGermanAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return toMinorUnits(trimmed.replace(/\./g, "").replace(",", "."));
}

export function parseRussianAmount(raw: string): number | null {
  const normalized = raw.trim().replace(/\s/g, "").replace(",", ".").replace(/^\+/, "");
  if (!normalized) return null;
  return toMinorUnits(normalized);
}

export function validTransactionAmount(
  bookingDate: string,
  amountRaw: string,
  amountMinorUnits: number | null,
): number | null {
  if (!bookingDate || !amountRaw) return null;
  if (amountMinorUnits === null || amountMinorUnits === 0) return null;
  return amountMinorUnits;
}
