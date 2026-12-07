import { describe, expect, it } from "vitest";
import { decimalsOf, formatClock, formatCountdown, formatDateTime, formatPrice, formatUtcDay, saoPauloOffsetMs, toChartTime } from "./time";

describe("São Paulo time", () => {
  const noonUtc = Date.UTC(2026, 11, 2, 12, 0, 0);
  it("is three hours behind UTC", () => {
    expect(saoPauloOffsetMs(noonUtc)).toBe(-3 * 3_600_000);
    expect(toChartTime(noonUtc)).toBe(Date.UTC(2026, 11, 2, 9, 0, 0) / 1000);
  });
  it("uses the offset in force at the time (daylight saving existed until 2019)", () => {
    expect(saoPauloOffsetMs(Date.UTC(2018, 11, 2, 12, 0, 0))).toBe(-2 * 3_600_000);
  });
  it("formats clock and date", () => {
    expect(formatClock(noonUtc)).toBe("09:00:00");
    expect(formatDateTime(Date.UTC(2026, 11, 2, 1, 5, 0))).toMatch(/^01\/12,? 22:05$/);
  });
  it("names a daily candle by its UTC day", () => {
    expect(formatUtcDay(Date.UTC(2026, 11, 2))).toBe("02/12/2026");
  });
});

describe("display helpers", () => {
  it("counts down", () => {
    expect(formatCountdown(252_000)).toBe("04:12");
    expect(formatCountdown(3_852_000)).toBe("1:04:12");
    expect(formatCountdown(-5)).toBe("00:00");
  });
  it("formats prices with the instrument's decimals", () => {
    expect(decimalsOf("0.01")).toBe(2);
    expect(decimalsOf("1")).toBe(0);
    expect(formatPrice("59365.6", 2).replace(/\s/g, "")).toBe("59.365,60");
  });
});
