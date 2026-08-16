import {
  assertNonEmptyCsv,
  validTransactionAmount,
  parseDdMmYyyy,
  parseGermanAmount,
  splitCsvLines,
} from "./csv-utils";
import { tokenizeDelimitedLine } from "./csv-tokenizer";
import { normalizeComdirectDescription } from "./comdirect-description";
import type { ImportedTransaction } from "./transaction-types";

export function parseComdirectCsv(raw: string): ImportedTransaction[] {
  assertNonEmptyCsv(raw);

  const lines = splitCsvLines(raw);

  const isComdirectExport =
    raw.includes("Buchungstag") ||
    /Ums.tze/.test(raw);
  if (!isComdirectExport) {
    throw new Error("This does not appear to be a comdirect CSV export");
  }

  const cardMatch = /Karte Nr\.\s+[\dX]{4}\s+[\dX]{4}\s+[\dX]{4}\s+(\d{4})/.exec(raw);
  const globalCardNumber = cardMatch ? `*${cardMatch[1]}` : "";

  const results: ImportedTransaction[] = [];
  let currentAccount: "Girokonto" | "Visa" | null = null;
  let inSection = false;
  let pendingBookingDate = "";

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/Ums.tze Girokonto/.test(line)) {
      currentAccount = "Girokonto";
      inSection = false;
      pendingBookingDate = "";
      continue;
    }
    if (/Ums.tze Visa-Karte/.test(line)) {
      currentAccount = "Visa";
      inSection = false;
      pendingBookingDate = "";
      continue;
    }
    if (/Ums.tze Tagesgeld/.test(line)) {
      currentAccount = null;
      inSection = false;
      pendingBookingDate = "";
      continue;
    }

    if (!currentAccount) continue;

    if (line.startsWith('"Buchungstag"')) {
      inSection = true;
      continue;
    }

    if (!inSection) continue;

    if (
      line.startsWith('"Kontostand"') ||
      line.startsWith('"Keine Umsätze"') ||
      line === ";"
    ) {
      continue;
    }

    const fields = tokenizeDelimitedLine(line, ";");

    if (currentAccount === "Visa") {
      if (fields.length === 1 && /^\d{2}\.\d{2}\.\d{4}$/.test(fields[0] ?? "")) {
        pendingBookingDate = fields[0] ?? "";
        continue;
      }

      let bookingDate: string;
      let offset = 0;
      if (fields[0]?.trim() === "neu" && pendingBookingDate) {
        bookingDate = pendingBookingDate;
        offset = 1;
        pendingBookingDate = "";
      } else {
        bookingDate = fields[0] ?? "";
        pendingBookingDate = "";
      }

      const transactionType = fields[2 + offset] ?? "";
      const bankRef = (fields[3 + offset] ?? "").trim();
      const description = fields[4 + offset] ?? "";
      const amountRaw = fields[5 + offset] ?? "";

      if (bookingDate.trim() === "offen") continue;
      const amountMinorUnits = validTransactionAmount(bookingDate, amountRaw, parseGermanAmount(amountRaw));
      if (amountMinorUnits === null) continue;

      results.push({
        account: "comdirect",
        subAccount: "Visa",
        bookingDate: parseDdMmYyyy(bookingDate),
        transactionType: transactionType.trim(),
        bankRef,
        cardNumber: globalCardNumber,
        description: normalizeComdirectDescription(description.trim(), transactionType.trim(), "Visa"),
        amountMinorUnits,
        currency: "EUR",
      });
    } else {
      const bookingDate = fields[0] ?? "";
      const transactionType = fields[2] ?? "";
      const description = (fields[3] ?? "").trim();
      const amountRaw = fields[4] ?? "";

      if (bookingDate.trim() === "offen") continue;
      const amountMinorUnits = validTransactionAmount(bookingDate, amountRaw, parseGermanAmount(amountRaw));
      if (amountMinorUnits === null) continue;

      const txType = transactionType.trim();
      const refMatch = /Ref\.\s+(\S+)$/.exec(description);

      results.push({
        account: "comdirect",
        subAccount: "Girokonto",
        bookingDate: parseDdMmYyyy(bookingDate),
        transactionType: txType,
        bankRef: refMatch?.[1] ?? "",
        cardNumber: globalCardNumber,
        description: normalizeComdirectDescription(description, txType, "Girokonto"),
        amountMinorUnits,
        currency: "EUR",
      });
    }
  }

  return results;
}
