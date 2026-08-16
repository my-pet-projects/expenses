import { describe, expect, it } from "vitest";
import { parseSberbankLines } from "./sberbank-parser";

describe("parseSberbankLines", () => {
  it("parses grouped PDF text lines", () => {
    const lines = [
      ["07.06.2026", "14:30", "Супермаркеты", "1 234,56", "10 000,00"],
      ["07.06.2026", "123456"],
      ["PYATEROCHKA", "Операция по карте ****2210"],
    ];

    const rows = parseSberbankLines(lines);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      account: "sberbank",
      bookingDate: "2026-06-07",
      transactionType: "Супермаркеты",
      amountMinorUnits: -123456,
      currency: "RUB",
      cardNumber: "*2210",
    });
  });
});
