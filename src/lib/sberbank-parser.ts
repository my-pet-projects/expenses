import type { ImportedTransaction } from "./transaction-types";
import { parseDdMmYyyy, parseRussianAmount } from "./csv-utils";

const CREDIT_CATEGORIES = new Set([
  "Внесение наличных",
  "Перевод на карту",
  "Перевод СБП",
  "Возврат, отмена операции",
  "Пополнение",
  "Зачисление",
]);

export async function extractSberbankPdfText(buffer: ArrayBuffer): Promise<string[][]> {
  const pdfjsLib = await import("pdfjs-dist");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (pdfjsLib as any).GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pageResults = await Promise.all(
    Array.from({ length: pdf.numPages }, async (_, idx) => {
      const page = await pdf.getPage(idx + 1);
      const content = await page.getTextContent();

      const byY = new Map<number, string[]>();
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const y = Math.round(((item as { transform: number[] }).transform[5]) ?? 0);
        if (!byY.has(y)) byY.set(y, []);
        byY.get(y)!.push(item.str.trim());
      }

      return [...byY.entries()].sort((a, b) => b[0] - a[0]).map(([, tokens]) => tokens);
    }),
  );

  return pageResults.flat();
}

export function parseSberbankLines(lines: string[][]): ImportedTransaction[] {
  const results: ImportedTransaction[] = [];

  // Each transaction spans 2–3 PDF rows; penultimate amount is the tx, last is balance.
  const DATE_RE = /^\d{2}\.\d{2}\.\d{4}$/;
  const TIME_RE = /^\d{2}:\d{2}$/;
  const AMOUNT_RE = /^[\+\-]?[\d\s]+,\d{2}$/;

  let i = 0;
  while (i < lines.length) {
    const tokens = lines[i]!;

    const dateToken = tokens.find((t) => DATE_RE.test(t));
    const timeToken = tokens.find((t) => TIME_RE.test(t));

    if (!dateToken || !timeToken) {
      i++;
      continue;
    }

    const firstAmountIdx = tokens.findIndex((t) => AMOUNT_RE.test(t));
    if (firstAmountIdx < 0) {
      i++;
      continue;
    }
    const amountTokens = tokens.slice(firstAmountIdx).filter((t) => AMOUNT_RE.test(t));

    const rawAmount = amountTokens.length >= 2
      ? amountTokens[amountTokens.length - 2]!
      : amountTokens[0]!;
    const isCredit = rawAmount.startsWith("+");

    const timeIdx = tokens.indexOf(timeToken);
    const category = tokens
      .slice(timeIdx + 1, firstAmountIdx)
      .join(" ")
      .trim();

    let processingDate = dateToken;
    let description = "";
    let cardNumber = "";
    let j = i + 1;

    if (j < lines.length) {
      const nextTokens = lines[j]!;
      const nextDate = nextTokens.find((t) => DATE_RE.test(t));
      if (nextDate) {
        processingDate = nextDate;
        j++;
      }
    }

    if (j < lines.length) {
      const descTokens = lines[j]!;
      const descText = descTokens.join(" ");
      if (
        descText.includes("Операция по карте") ||
        (descText && !DATE_RE.test(descTokens[0] ?? ""))
      ) {
        const cardMatch = /Операция по карте \*{4}(\d{4})/.exec(descText);
        if (cardMatch) cardNumber = `*${cardMatch[1]}`;
        description = cardMatch
          ? descText.slice(0, cardMatch.index) + descText.slice(cardMatch.index + cardMatch[0].length)
          : descText;
        description = description.trim();
        j++;
      }
    }

    const amountMinorUnits = parseRussianAmount(rawAmount) ?? 0;
    const signedAmountCents = isCredit || CREDIT_CATEGORIES.has(category)
      ? Math.abs(amountMinorUnits)
      : -Math.abs(amountMinorUnits);

    if (amountMinorUnits > 0) {
      results.push({
        account: "sberbank",
        subAccount: "",
        bookingDate: parseDdMmYyyy(processingDate),
        transactionType: category,
        description: description || category,
        bankRef: "",
        cardNumber,
        amountMinorUnits: signedAmountCents,
        currency: "RUB",
      });
    }

    i = j;
  }

  return results;
}
