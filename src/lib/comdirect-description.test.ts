import { describe, expect, it } from "vitest";
import { normalizeComdirectDescription } from "./comdirect-description";

describe("normalizeComdirectDescription", () => {
  it("shortens direct debit with Auftraggeber + Buchungstext", () => {
    expect(
      normalizeComdirectDescription(
        "Auftraggeber: Example Energy AG Buchungstext: 123456789012 Strom Rechnung DS-Info : example.com/privacy Ref. REF001/1",
        "Lastschrift / Belastung",
        "Girokonto",
      ),
    ).toBe("Example Energy AG — Strom Rechnung");
  });

  it("drops municipal reference codes", () => {
    expect(
      normalizeComdirectDescription(
        "Auftraggeber: Example City Treasury Buchungstext: ADRNR:99999 OBJ:12345 KIGA VERANL. 2026 Ref. REF002/2",
        "Lastschrift / Belastung",
        "Girokonto",
      ),
    ).toBe("Example City Treasury — KIGA VERANL. 2026");
  });

  it("formats visa card fee", () => {
    expect(
      normalizeComdirectDescription(
        " Buchungstext: Entgelt Visa-Kreditkarte Zeitraum: 01.06.2026 bis 30.06.2026 Ref. REF003/3",
        "Kontoführungsentgelt",
        "Girokonto",
      ),
    ).toBe("Visa card fee (Jun 2026)");
  });

  it("extracts merchant from card payment on giro", () => {
    expect(
      normalizeComdirectDescription(
        " Buchungstext: WWW.AMAZON.* EXAMPLE01, LUXEMBOURG LU Karte Nr. 1234 56XX XXXX 9999 Kartenzahlung comdirect Visa-Debitkarte 2026-08-11 07:22:00 Ref. REF004/4",
        "Kartenverfügung",
        "Girokonto",
      ),
    ).toBe("Amazon EXAMPLE01");
  });

  it("keeps visa section merchant names trimmed", () => {
    expect(
      normalizeComdirectDescription(" Example Supermarket ", "Kartenumsatz", "Visa"),
    ).toBe("Example Supermarket");
  });

  it("labels visa statement and transfers", () => {
    expect(
      normalizeComdirectDescription(" Visa-Kartenabrechnung ", "Visa-Kartenabrechnung", "Visa"),
    ).toBe("Visa monthly statement");
    expect(
      normalizeComdirectDescription(" Uebertrag auf Visa-Karte ", "Uebertrag auf Visa-Karte", "Visa"),
    ).toBe("Transfer to Visa card");
  });
});
