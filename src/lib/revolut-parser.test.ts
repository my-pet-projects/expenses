import { describe, expect, it } from "vitest";
import { parseRevolutCsv } from "./revolut-parser";

const HEADER = "Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\n";
const ROW = 'Card Payment,Current,2024-01-10 10:00:00,2024-01-10 10:01:00,"Coffee Shop",-5.50,0.00,EUR,COMPLETED,100.00\n';

describe("parseRevolutCsv", () => {
  it("parses completed rows with lowercase account", () => {
    const rows = parseRevolutCsv(HEADER + ROW);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      account: "revolut",
      subAccount: "Current",
      bookingDate: "2024-01-10",
      amountMinorUnits: -550,
      currency: "EUR",
      cardNumber: "",
    });
    expect(rows[0]!.bankRef).toMatch(/^syn:/);
  });

  it("skips non-completed rows", () => {
    const pending = ROW.replace("COMPLETED", "PENDING");
    expect(parseRevolutCsv(HEADER + pending)).toHaveLength(0);
  });
});
