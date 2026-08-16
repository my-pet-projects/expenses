import { describe, expect, it } from "vitest";
import { monthRange, monthRangeFromParts } from "./dates";

describe("monthRange", () => {
  it("returns inclusive start and exclusive end", () => {
    expect(monthRange("2026-08")).toEqual({ start: "2026-08-01", end: "2026-09-01" });
    expect(monthRange("2026-12")).toEqual({ start: "2026-12-01", end: "2027-01-01" });
  });

  it("matches monthRangeFromParts", () => {
    expect(monthRangeFromParts(2026, 8)).toEqual(monthRange("2026-08"));
  });
});
