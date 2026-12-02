import { afterEach, describe, expect, it, vi } from "vitest";
import type { Candle } from "../marketdata";
import { dailyIsBehind } from "./daily";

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
});
