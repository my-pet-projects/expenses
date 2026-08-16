import type { ImportedTransaction } from "./transaction-types";
import { parseComdirectCsv } from "./comdirect-parser";
import { parseRevolutCsv } from "./revolut-parser";
import { parseTBankCsv } from "./tbank-parser";
import { splitCsvLines } from "./csv-utils";

export type BankFormat = "comdirect" | "revolut" | "tbank" | "unknown";

function detectFormat(raw: string): BankFormat {
  if (/Ums.tze Girokonto/.test(raw) || /Ums.tze Visa-Karte/.test(raw)) return "comdirect";
  if (/^Type,Product,Started Date/m.test(raw) || /^"?Type"?,"?Product"?/m.test(raw)) return "revolut";
  if (raw.includes("Дата операции") || raw.includes("Дата платежа")) return "tbank";
  const semicolonLines = splitCsvLines(raw, true).filter((l) => l.split(";").length >= 12);
  if (semicolonLines.length > 3 && /;"OK";|;"FAILED";/.test(raw)) return "tbank";
  return "unknown";
}

export function parseAnyCsv(raw: string): { transactions: ImportedTransaction[]; format: BankFormat } {
  const format = detectFormat(raw);

  switch (format) {
    case "comdirect":
      return { format, transactions: parseComdirectCsv(raw) };
    case "revolut":
      return { format, transactions: parseRevolutCsv(raw) };
    case "tbank":
      return { format, transactions: parseTBankCsv(raw) };
    default:
      throw new Error(
        "Unrecognised file format. Supported: comdirect CSV, Revolut CSV, T-Bank CSV, Sberbank PDF.",
      );
  }
}
