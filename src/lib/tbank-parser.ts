import { assertNonEmptyCsv, parseDdMmYyyy, parseRussianAmount, splitCsvLines } from "./csv-utils";
import { tokenizeDelimitedLine } from "./csv-tokenizer";
import type { ImportedTransaction } from "./transaction-types";

export function parseTBankCsv(raw: string): ImportedTransaction[] {
  assertNonEmptyCsv(raw);

  const lines = splitCsvLines(raw, true);

  const headerIdx = lines.findIndex((l) => {
    const fields = tokenizeDelimitedLine(l, ";");
    return (
      fields.length >= 12 &&
      (l.includes("Дата операции") ||
        l.includes("Дата платежа") ||
        l.includes("статус") ||
        /^[^;]*;[^;]*;[^;]*;[^;]*;[^;]*;[^;]*;[^;]*;[^;]*;[^;]*;[^;]*;[^;]*;[^;]*/.test(l))
    );
  });

  const dataStart = headerIdx >= 0 ? headerIdx + 1 : 1;

  const sampleLine = lines[dataStart];
  if (!sampleLine) throw new Error("This does not appear to be a T-Bank CSV export");
  const sampleFields = tokenizeDelimitedLine(sampleLine, ";");
  if (sampleFields.length < 12) throw new Error("This does not appear to be a T-Bank CSV export");

  const results: ImportedTransaction[] = [];

  for (let i = dataStart; i < lines.length; i++) {
    const fields = tokenizeDelimitedLine(lines[i]!, ";");
    if (fields.length < 12) continue;

    const operationDateRaw = fields[0] ?? "";
    const paymentDateRaw = fields[1] ?? "";
    const status = fields[3] ?? "";
    const amountOpRaw = fields[4] ?? "";
    const currencyOp = fields[5] ?? "";
    const description = fields[11] ?? "";
    const category = fields[9] ?? "";

    if (status.toUpperCase() !== "OK") continue;
    if (!operationDateRaw) continue;

    const amountMinorUnits = parseRussianAmount(amountOpRaw);
    if (amountMinorUnits === null || amountMinorUnits === 0) continue;

    const bookingDate = paymentDateRaw.trim()
      ? parseDdMmYyyy(paymentDateRaw)
      : parseDdMmYyyy(operationDateRaw);

    const cardRaw = fields[2] ?? "";

    results.push({
      account: "tbank",
      subAccount: "",
      bookingDate,
      transactionType: category.trim(),
      description: description.trim(),
      bankRef: "",
      cardNumber: cardRaw.trim(),
      amountMinorUnits,
      currency: currencyOp.trim().toUpperCase() || "RUB",
    });
  }

  return results;
}
