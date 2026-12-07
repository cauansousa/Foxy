import { describe, expect, it } from "vitest";
import { firstDefect, mergeCandles, missingOpenTimes } from "./series";
import type { Candle } from "./types";

const STEP = 300_000;
const c = (i: number, closed = true, close = "1"): Candle => ({
  source: "binance-spot",
  symbol: "BTCUSDT",
  interval: "5m",
  openTime: i * STEP,
  open: "1",
  high: "1",
  low: "1",
  close,
  volume: "1",
  closed,
});

describe("mergeCandles", () => {
  it("keeps ascending order and replaces by open time", () => {
    const out = mergeCandles([c(1), c(3, false)], [c(2), c(3, false, "9")]);
    expect(out.map((x) => x.openTime / STEP)).toEqual([1, 2, 3]);
    expect(out[2]!.close).toBe("9");
  });
  it("never lets a forming update reopen a closed candle", () => {
    const out = mergeCandles([c(1, true, "5")], [c(1, false, "4")]);
    expect(out[0]).toMatchObject({ closed: true, close: "5" });
  });
  it("lets a closed candle replace anything", () => {
    expect(mergeCandles([c(1, false, "4")], [c(1, true, "5")])[0]).toMatchObject({ closed: true, close: "5" });
    expect(mergeCandles([c(1, true, "4")], [c(1, true, "5")])[0]!.close).toBe("5");
  });
  it("drops the oldest beyond the cap and does not mutate its input", () => {
    const existing = [c(1), c(2)];
    expect(mergeCandles(existing, [c(3)], 2).map((x) => x.openTime / STEP)).toEqual([2, 3]);
    expect(existing).toHaveLength(2);
  });
});

describe("defects", () => {
  it("finds none in a contiguous series whose last candle is forming", () => {
    expect(firstDefect([c(1), c(2), c(3, false)], STEP)).toBeUndefined();
    expect(missingOpenTimes([c(1), c(2), c(3, false)], STEP)).toEqual([]);
  });
  it("points at the first missing candle", () => {
    expect(firstDefect([c(1), c(2), c(5), c(6)], STEP)).toBe(3 * STEP);
    expect(missingOpenTimes([c(1), c(2), c(5), c(7)], STEP)).toEqual([3 * STEP, 4 * STEP, 6 * STEP]);
  });
  it("points at a candle left unfinished behind a newer one", () => {
    expect(firstDefect([c(1), c(2, false), c(3, false)], STEP)).toBe(2 * STEP);
  });
});
