import { describe, expect, it } from "vitest";
import { dedupKey, syntheticBankRef } from "./dedup-key";
import type { ImportedTransaction } from "./transaction-types";

const sample: ImportedTransaction = {
  account: "comdirect",
  subAccount: "Girokonto",
  bookingDate: "2024-01-15",
  transactionType: "Lastschrift",
  description: "REWE",
  bankRef: "ABC123",
  cardNumber: "",
  amountMinorUnits: -4250,
  currency: "EUR",
};

describe("dedupKey", () => {
  it("uses bankRef when present", () => {
    expect(dedupKey(sample)).toBe("ref:comdirect:ABC123");
  });

  it("uses fingerprint when bankRef empty", () => {
    expect(dedupKey({ ...sample, bankRef: "" })).toBe(
      "fp:comdirect:EUR:2024-01-15|-4250|REWE",
    );
  });

  it("differentiates accounts with same fingerprint fields", () => {
    const revolut = { ...sample, account: "revolut", bankRef: "" };
    expect(dedupKey(revolut)).not.toBe(dedupKey({ ...sample, bankRef: "" }));
  });
});

describe("syntheticBankRef", () => {
  it("returns stable hash for same input", () => {
    const a = syntheticBankRef(["2024-01-01", "2024-01-02", "-10.00", "Coffee"]);
    const b = syntheticBankRef(["2024-01-01", "2024-01-02", "-10.00", "Coffee"]);
    expect(a).toBe(b);
    expect(a.startsWith("syn:")).toBe(true);
  });
});
