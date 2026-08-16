export function formatMoney(minorUnits: number, currency: string, options?: { maximumFractionDigits?: number }) {
  return (minorUnits / 100).toLocaleString("de-DE", {
    style: "currency",
    currency,
    currencyDisplay: currency === "EUR" ? "symbol" : "code",
    maximumFractionDigits: options?.maximumFractionDigits,
  });
}

export function formatDate(iso: string) {
  if (!iso || !iso.includes("-")) return iso ?? "";
  const date = new Date(iso + "T00:00:00");
  if (isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("de-DE", { day: "2-digit", month: "short", year: "numeric" });
}

function parseIsoMonth(iso: string): [number, number] {
  const [y, m] = iso.split("-");
  return [Number(y), Number(m)];
}

export function formatMonthLabel(iso: string) {
  const [year, month] = parseIsoMonth(iso);
  return formatMonthFromParts(year, month);
}

export function formatMonthFromParts(year: number, month: number) {
  return new Date(year, month - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export function formatMonthShort(iso: string) {
  const [year, month] = parseIsoMonth(iso);
  return new Date(year, month - 1, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
  });
}
