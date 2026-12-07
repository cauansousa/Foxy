import { describe, expect, it } from "vitest";
import { fetchCompleteDays, resetRestGate } from "./binance";
import { daysFromHours } from "./days";
import type { Candle } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const CUT = 3 * HOUR;
const D0 = Date.UTC(2026, 10, 28); // 00:00 UTC
// Invented prices: hour i of the series opens at 100 + i and closes at 101 + i.
const hour = (i: number, extra: Partial<Candle> = {}): Candle => ({ source: "binance-spot", symbol: "BTCUSDT", interval: "1h", openTime: D0 + i * HOUR, open: String(100 + i), high: String(102 + i), low: String(99 + i), close: String(101 + i), volume: "0.1", closed: true, ...extra });
const hours = (from: number, to: number) => Array.from({ length: to - from }, (_, k) => hour(from + k));

describe("daysFromHours", () => {
  it("builds each day from its 24 hours, starting at the cut", () => {
    // Hours 3..50 = two whole days at a 03:00 cut (3..26 and 27..50).
    const days = daysFromHours(hours(3, 51), CUT);
    expect(days.map((d) => d.openTime)).toEqual([D0 + CUT, D0 + CUT + DAY]);
    expect(days[0]).toEqual({ source: "binance-spot", symbol: "BTCUSDT", interval: "1d", openTime: D0 + CUT, open: "103", high: "128", low: "102", close: "127", volume: "2.4", closed: true });
    expect(days.every((d) => (d.openTime - CUT) % DAY === 0)).toBe(true);
  });

  it("leaves out a day with an hour missing, forming or not yet there", () => {
    const missing = hours(3, 51).filter((c) => c.openTime !== D0 + 10 * HOUR);
    expect(daysFromHours(missing, CUT).map((d) => d.openTime)).toEqual([D0 + CUT + DAY]);
    const forming = hours(3, 51).map((c) => (c.openTime === D0 + 50 * HOUR ? { ...c, closed: false } : c));
    expect(daysFromHours(forming, CUT).map((d) => d.openTime)).toEqual([D0 + CUT]);
    // The hours before the first cut and after the last whole day belong to days that are not whole.
    expect(daysFromHours(hours(0, 60), CUT).map((d) => d.openTime)).toEqual([D0 + CUT, D0 + CUT + DAY]);
  });

  it("with a cut of 0 gives the same days as the UTC calendar", () => {
    expect(daysFromHours(hours(0, 48), 0).map((d) => d.openTime)).toEqual([D0, D0 + DAY]);
  });

  it("takes the extremes by value, keeps the text, and adds volumes exactly", () => {
    const row = hours(3, 27).map((c, k) => ({ ...c, high: k === 5 ? "1000.5" : "9.99", low: k === 7 ? "0.10" : "5", volume: "0.1" }));
    const [day] = daysFromHours(row, CUT);
    expect(day?.high).toBe("1000.5");
    expect(day?.low).toBe("0.10");
    expect(day?.volume).toBe("2.4");
  });

  it("does not depend on the order or on repeated rows", () => {
    const row = hours(3, 27);
    expect(daysFromHours([...row].reverse().concat(row[0]!), CUT)).toEqual(daysFromHours(row, CUT));
  });
});

describe("fetchCompleteDays with a cut", () => {
  const ok = (body: unknown) => async () => ({ ok: true, status: 200, json: async () => body }) as unknown as Response;
  it("asks hourly candles once and returns the last whole days at the cut", async () => {
    resetRestGate();
    const rows = hours(0, 100).map((c) => [c.openTime, c.open, c.high, c.low, c.close, c.volume, c.openTime + HOUR - 1]);
    let asked = "";
    const fetchImpl = async (url: string) => ((asked = url), ok(rows)());
    const days = await fetchCompleteDays("BTCUSDT", 2, CUT, fetchImpl as never);
    expect(asked).toContain("interval=1h");
    expect(asked).toContain("limit=72");
    // Hours 3..98 hold four whole days and row 99 is forming; the last two are returned.
    expect(days.map((d) => d.openTime)).toEqual([D0 + CUT + 2 * DAY, D0 + CUT + 3 * DAY]);
    await expect(fetchCompleteDays("BTCUSDT", 60, CUT, fetchImpl as never)).rejects.toThrow();
  });
});
