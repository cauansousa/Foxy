import { afterEach, describe, expect, it, vi } from "vitest";
import type { Candle } from "../marketdata";
import { dailyIsBehind, hoursAreBehind } from "./daily";

const DAY = 86_400_000;
const D = Date.UTC(2026, 11, 2); // 00:00 UTC of "today" at the source
const day = (openTime: number): Candle => ({ source: "binance-spot", symbol: "BTCUSDT", interval: "1d", openTime, open: "1", high: "2", low: "1", close: "2", volume: "1", closed: true });
const upToYesterday = [day(D - 3 * DAY), day(D - 2 * DAY), day(D - DAY)];

afterEach(() => vi.useRealTimers());

describe("dailyIsBehind", () => {
  it("asks when nothing was loaded yet, even before the feed has candles", () => {
    expect(dailyIsBehind(undefined, undefined)).toBe(true);
    expect(dailyIsBehind([], D + 5 * 60_000)).toBe(true);
  });

  it("is satisfied while the newest candle belongs to the day after the last daily one", () => {
    expect(dailyIsBehind(upToYesterday, undefined)).toBe(false);
    expect(dailyIsBehind(upToYesterday, D)).toBe(false);
    expect(dailyIsBehind(upToYesterday, D + DAY - 5 * 60_000)).toBe(false);
  });

  it("asks again as soon as the feed delivers the first candle of a new day", () => {
    expect(dailyIsBehind(upToYesterday, D + DAY)).toBe(true);
    expect(dailyIsBehind([...upToYesterday, day(D)], D + DAY)).toBe(false);
  });

  it("does not depend on the local clock (right, 10 min fast, 10 min slow)", () => {
    vi.useFakeTimers();
    for (const skew of [0, 600_000, -600_000]) {
      // Local clock around the real cut; the answer follows only the candle the source delivered.
      vi.setSystemTime(D + DAY - 5 * 60_000 + skew);
      expect(dailyIsBehind(upToYesterday, D + DAY - 5 * 60_000)).toBe(false);
      vi.setSystemTime(D + DAY + 1_000 + skew);
      expect(dailyIsBehind(upToYesterday, D + DAY)).toBe(true);
    }
  });

  it("follows the day cut it is given (03:00 UTC)", () => {
    const CUT = 3 * 3_600_000;
    const days = [day(D - 2 * DAY + CUT), day(D - DAY + CUT)]; // last whole day ends at D + CUT
    // Between 00:00 and 03:00 UTC the newest candle still belongs to the day that started at D - DAY + CUT.
    expect(dailyIsBehind(days.slice(0, 1), D + CUT - 5 * 60_000, CUT)).toBe(false);
    expect(dailyIsBehind(days.slice(0, 1), D + CUT, CUT)).toBe(true);
    expect(dailyIsBehind(days, D + CUT, CUT)).toBe(false);
    expect(dailyIsBehind(days, D + DAY + CUT - 5 * 60_000, CUT)).toBe(false);
    expect(dailyIsBehind(days, D + DAY + CUT, CUT)).toBe(true);
  });
});

describe("hoursAreBehind", () => {
  const HOUR = 3_600_000;
  const hour = (openTime: number): Candle => ({ ...day(openTime), interval: "1h" });
  const upTo11 = [hour(D + 10 * HOUR), hour(D + 11 * HOUR)];
  it("asks when nothing was loaded, and again with the first candle of each new hour", () => {
    expect(hoursAreBehind(undefined, undefined)).toBe(true);
    expect(hoursAreBehind([], D)).toBe(true);
    expect(hoursAreBehind(upTo11, undefined)).toBe(false);
    expect(hoursAreBehind(upTo11, D + 12 * HOUR)).toBe(false);
    expect(hoursAreBehind(upTo11, D + 13 * HOUR - 5 * 60_000)).toBe(false);
    expect(hoursAreBehind(upTo11, D + 13 * HOUR)).toBe(true);
    expect(hoursAreBehind([...upTo11, hour(D + 12 * HOUR)], D + 13 * HOUR)).toBe(false);
  });
});
