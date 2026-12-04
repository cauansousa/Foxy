import { describe, expect, it } from "vitest";
import { HEAT_LEVELS, type LiquidityColumn } from "../liquidity";
import { planHeat, planNow, WALL_THICKNESS } from "./liquidityPlan";

const STEP = 300_000;
const T0 = Date.UTC(2026, 11, 2, 12, 0, 0);
const FLOOR = 10;
// A made-up screen: candle i is centred at x = 100 + 10 i, and price p sits at y = 2000 - p (a 10 USDT band is 10 px tall).
const xOf = (t: number) => 100 + ((t - T0) / STEP) * 10;
const yOf = (p: number) => 2000 - p;
const col = (i: number, bids: [number, number][], from = 995, to = 1045, asks: [number, number][] = []): LiquidityColumn => ({ openTime: T0 + i * STEP, coverage: 1, from, to, bids, asks, closed: true, near: null });
const strokes = (plan: ReturnType<typeof planHeat>) => [...plan.bids.flat(), ...plan.asks.flat()];

describe("planHeat", () => {
  it("a band under the floor is not painted at all: no block, no background", () => {
    const plan = planHeat([col(0, [[1000, 9.9], [1010, 0.5], [1020, 3]])], 10, FLOOR, xOf, yOf, 10, 1000);
    expect(strokes(plan)).toEqual([]);
  });

  it("a wall is a thin stroke centred on its band, coloured by its absolute quantity", () => {
    const plan = planHeat([col(0, [[1000, 10], [1020, 400]])], 10, FLOOR, xOf, yOf, 10, 1000);
    expect(plan.bids[0]).toEqual([{ x: 95, y: 990 + (10 - WALL_THICKNESS) / 2, w: 10, h: WALL_THICKNESS }]);
    expect(plan.bids[HEAT_LEVELS - 1]).toEqual([{ x: 95, y: 970 + (10 - WALL_THICKNESS) / 2, w: 10, h: WALL_THICKNESS }]);
    expect(strokes(plan)).toHaveLength(2);
  });

  it("resting buy orders and resting sell orders go to different colours", () => {
    const plan = planHeat([col(0, [[1000, 15]], 995, 1045, [[1030, 15]])], 10, FLOOR, xOf, yOf, 10, 1000);
    expect(plan.bids.flat()).toEqual([{ x: 95, y: 990 + (10 - WALL_THICKNESS) / 2, w: 10, h: WALL_THICKNESS }]);
    expect(plan.asks.flat()).toEqual([{ x: 95, y: 960 + (10 - WALL_THICKNESS) / 2, w: 10, h: WALL_THICKNESS }]);
  });

  it("each side is held against the floor on its own: two small sides do not add up to a wall", () => {
    const plan = planHeat([col(0, [[1000, 6]], 995, 1045, [[1000, 6]])], 10, FLOOR, xOf, yOf, 10, 1000);
    expect(strokes(plan)).toEqual([]);
  });

  it("a band with a wall on both sides in one candle shows both: sell on the upper half of the stroke, buy on the lower", () => {
    const plan = planHeat([col(0, [[1000, 15]], 995, 1045, [[1000, 15]])], 10, FLOOR, xOf, yOf, 10, 1000);
    const y = 990 + (10 - WALL_THICKNESS) / 2;
    expect(plan.asks.flat()).toEqual([{ x: 95, y, w: 10, h: WALL_THICKNESS / 2 }]);
    expect(plan.bids.flat()).toEqual([{ x: 95, y: y + WALL_THICKNESS / 2, w: 10, h: WALL_THICKNESS / 2 }]);
  });

  it("a wall that stays candle after candle is one continuous line: strokes touch side by side at the same height", () => {
    const plan = planHeat([0, 1, 2, 3].map((i) => col(i, [[1000, 15]])), 10, FLOOR, xOf, yOf, 10, 1000);
    const line = strokes(plan);
    expect(line).toHaveLength(4);
    for (let i = 1; i < line.length; i++) {
      expect(line[i]!.x).toBe(line[i - 1]!.x + line[i - 1]!.w);
      expect(line[i]!.y).toBe(line[0]!.y);
    }
  });

  it("zoomed out, a stroke is never taller than its band", () => {
    const flat = (p: number) => 500 - p / 10; // a band is 1 px tall
    const plan = planHeat([col(0, [[1000, 15]])], 10, FLOOR, xOf, flat, 10, 1000);
    expect(strokes(plan)[0]!.h).toBeCloseTo(1);
  });

  it("the drawing ends where the data ends: nothing above or below the known range, and a hairline marks each end", () => {
    // Bands 990 and 1040 straddle the edges of a range known from 995 to 1045.
    const plan = planHeat([col(0, [[990, 50], [1040, 50]])], 10, FLOOR, xOf, yOf, 10, 1000);
    expect(plan.edges).toEqual([{ x: 95, y: yOf(1045), w: 10, h: 1 }, { x: 95, y: yOf(995) - 1, w: 10, h: 1 }]);
    for (const r of strokes(plan)) {
      expect(r.y).toBeGreaterThanOrEqual(yOf(1045));
      expect(r.y + r.h).toBeLessThanOrEqual(yOf(995));
    }
    expect(strokes(plan)).toHaveLength(2);
  });

  it("a candle with no recorded column gets nothing", () => {
    const plan = planHeat([col(0, [[1000, 50]]), col(2, [[1000, 50]])], 10, FLOOR, xOf, yOf, 10, 1000);
    expect(strokes(plan).map((r) => r.x)).toEqual([95, 115]); // nothing at x = 105
    expect(plan.edges.map((r) => r.x)).toEqual([95, 95, 115, 115]);
  });

  it("skips columns outside the view or not on the time axis", () => {
    const plan = planHeat([col(-50, [[1000, 50]]), col(0, [[1000, 50]]), col(500, [[1000, 50]])], 10, FLOOR, (t) => (t === T0 ? null : xOf(t)), yOf, 10, 1000);
    expect(plan.edges).toEqual([]);
    expect(strokes(plan)).toEqual([]);
  });
});

describe("planNow", () => {
  const now = { t: T0, from: 995, to: 1045, bids: [[1000, 5]] as const, asks: [[1020, 10], [1040, 2.5]] as const };

  it("bar length is the absolute quantity against twice the floor, growing left from the edge; small bands are drawn too", () => {
    const plan = planNow(now, 10, FLOOR, yOf, 800, 100);
    expect(plan.bids).toEqual([{ x: 775, y: 990, w: 25, h: 10 }]);
    expect(plan.asks).toEqual([{ x: 750, y: 970, w: 50, h: 10 }, { x: 787.5, y: 955, w: 12.5, h: 5 }]); // last one cut at 1045
  });

  it("a thin book draws shorter bars than a thick one: the scale does not follow the book", () => {
    const thin = { ...now, bids: [[1000, 2]] as const, asks: [] };
    const thick = { ...now, bids: [[1000, 16]] as const, asks: [] };
    expect(planNow(thin, 10, FLOOR, yOf, 800, 100).bids[0]!.w).toBe(10);
    expect(planNow(thick, 10, FLOOR, yOf, 800, 100).bids[0]!.w).toBe(80);
  });

  it("a quantity above the scale is cut at full length", () => {
    expect(planNow({ ...now, bids: [[1000, 999]] as const, asks: [] }, 10, FLOOR, yOf, 800, 100).bids[0]!.w).toBe(100);
  });

  it("an empty book draws nothing", () => {
    expect(planNow({ t: T0, from: 995, to: 1045, bids: [], asks: [] }, 10, FLOOR, yOf, 800, 100)).toEqual({ bids: [], asks: [] });
  });
});
