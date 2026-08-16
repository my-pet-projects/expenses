import { syntheticBankRef } from "./dedup-key";
import { assertNonEmptyCsv, splitCsvLines, parseRussianAmount } from "./csv-utils";
import { tokenizeDelimitedLine } from "./csv-tokenizer";
import type { ImportedTransaction } from "./transaction-types";

function parseIsoDatetime(raw: string): string {
  return raw.trim().slice(0, 10);
}

export function parseRevolutCsv(raw: string): ImportedTransaction[] {
  assertNonEmptyCsv(raw);

  const lines = splitCsvLines(raw, true);

  const headerIdx = lines.findIndex((l) => l.startsWith("Type,") || l.startsWith('"Type",'));
  if (headerIdx === -1) throw new Error("This does not appear to be a Revolut CSV export");

  const results: ImportedTransaction[] = [];

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const fields = tokenizeDelimitedLine(lines[i]!, ",");
    if (fields.length < 9) continue;

    const type = fields[0] ?? "";
    const product = (fields[1] ?? "").trim();
    const startedDate = fields[2] ?? "";
    const completedDate = fields[3] ?? "";
    const description = fields[4] ?? "";
    const amountRaw = fields[5] ?? "";
    const currency = fields[7] ?? "EUR";
    const state = fields[8] ?? "";

    if (state.toUpperCase() !== "COMPLETED") continue;

    const amountMinorUnits = parseRussianAmount(amountRaw);
    if (!amountMinorUnits) continue;
    const bookingDate = completedDate ? parseIsoDatetime(completedDate) : parseIsoDatetime(startedDate);

    results.push({
      account: "revolut",
      subAccount: product,
      bookingDate,
      transactionType: type.trim(),
      description: description.trim(),
      bankRef: syntheticBankRef([startedDate, completedDate, amountRaw, description.trim()]),
      cardNumber: "",
      amountMinorUnits,
      currency: currency.trim().toUpperCase(),
    });
  }

  return results;
}
