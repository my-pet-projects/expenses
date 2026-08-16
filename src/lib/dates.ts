// end is exclusive — use with gte(start) and lt(end)
export function monthRange(isoMonth: string): { start: string; end: string } {
  const [y, m] = isoMonth.split("-").map(Number) as [number, number];
  const nextMonth = m === 12 ? 1 : m + 1;
  const nextYear = m === 12 ? y + 1 : y;
  return {
    start: `${isoMonth}-01`,
    end: `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`,
  };
}

export function monthRangeFromParts(year: number, month: number): { start: string; end: string } {
  const mm = String(month).padStart(2, "0");
  return monthRange(`${year}-${mm}`);
}
