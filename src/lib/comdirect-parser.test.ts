import { describe, expect, it } from "vitest";
import { parseComdirectCsv } from "./comdirect-parser";

const SAMPLE = `"Umsätze Girokonto";;
"Karte Nr. 1234 56XX XXXX 9999";;
"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Umsatz in EUR";;
"15.01.2024";"15.01.2024";"Lastschrift / Belastung";"REWE MARKT Ref. 12345/1";"-42,50";;
"Umsätze Visa-Karte";;
"Buchungstag";"Valutadatum";"Buchungstext";"Belegnummer";"Verwendungszweck";"Umsatz in EUR";;
"16.01.2024";"16.01.2024";"Kartenverfügung";"REF99";"AMAZON";"-19,99";;
`;

describe("parseComdirectCsv", () => {
  it("parses Girokonto and Visa sections", () => {
    const rows = parseComdirectCsv(SAMPLE);
    expect(rows).toHaveLength(2);

    expect(rows[0]).toMatchObject({
      account: "comdirect",
      subAccount: "Girokonto",
      bookingDate: "2024-01-15",
      bankRef: "12345/1",
      amountMinorUnits: -4250,
      currency: "EUR",
    });

    expect(rows[1]).toMatchObject({
      subAccount: "Visa",
      bookingDate: "2024-01-16",
      bankRef: "REF99",
      amountMinorUnits: -1999,
      cardNumber: "*9999",
    });
  });

  it("skips zero-amount rows", () => {
    const csv = SAMPLE.replace('"-42,50"', '"invalid"');
    const rows = parseComdirectCsv(csv);
    expect(rows.filter((r) => r.subAccount === "Girokonto")).toHaveLength(0);
  });

  it("rejects non-comdirect files", () => {
    expect(() => parseComdirectCsv("foo,bar")).toThrow(/comdirect/);
  });
});
