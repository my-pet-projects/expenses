import type { ImportedTransaction } from "./transaction-types";

type DedupFields = Pick<ImportedTransaction, "account" | "bankRef" | "bookingDate" | "amountMinorUnits" | "description" | "currency">;

export function dedupKey(t: DedupFields): string {
  if (t.bankRef) return `ref:${t.account}:${t.bankRef}`;
  return `fp:${t.account}:${t.currency}:${t.bookingDate}|${t.amountMinorUnits}|${t.description}`;
}

export function syntheticBankRef(parts: string[]): string {
  const raw = parts.join("|");
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
  }
  return `syn:${Math.abs(hash).toString(36)}`;
}
