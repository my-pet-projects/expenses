import { describe, expect, it } from "vitest";
import { parseTBankCsv } from "./tbank-parser";

const HEADER =
  "Дата операции;Дата платежа;Номер карты;Статус;Сумма операции;Валюта операции;Сумма платежа;Валюта платежа;Кэшбэк;Категория;MCC;Описание;Бonus;Округление;Сумма операции с округлением\n";
const ROW =
  "04.01.2024 22:54:00;04.01.2024;*1234;OK;-1 234,56;RUB;;;;Супермаркет;;PYATEROCHKA;;;;\n";

describe("parseTBankCsv", () => {
  it("parses OK rows with lowercase account", () => {
    const rows = parseTBankCsv(HEADER + ROW);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      account: "tbank",
      bookingDate: "2024-01-04",
      amountMinorUnits: -123456,
      currency: "RUB",
      transactionType: "Супермаркет",
    });
  });

  it("skips FAILED rows", () => {
    const failed = ROW.replace(";OK;", ";FAILED;");
    expect(parseTBankCsv(HEADER + failed)).toHaveLength(0);
  });
});
