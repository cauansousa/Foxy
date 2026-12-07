import { describe, expect, it } from "vitest";
import { fakeHeat, HEAT_STALE_MS, heatIsStale, heatMax, heatStep, HEAT_STEPS, parseHeat, planHeat, readHeat, signedPct, sumSides, type HeatGrid } from ".";

const grid: HeatGrid = {
  label: "x",
  unit: "u",
  band: 10,
  columnMs: 1000,
  columns: [
    { t: 0, price: 100, above: [[110, 40], [150, 100]], below: [[80, 20]] },
    { t: 1000, price: 105, above: [[150, 100]], below: [[80, 20], [100, 5]] },
  ],
};

describe("heatStep", () => {
  it("is relative to the largest cell and cut by the floor", () => {
    expect(heatMax(grid)).toBe(100);
    expect(heatStep(100, 100, 0)).toBe(HEAT_STEPS);
    expect(heatStep(1, 100, 0)).toBe(1);
    expect(heatStep(4, 100, 0.05)).toBe(0);
    expect(heatStep(5, 100, 0.05)).toBe(1);
    expect(heatStep(0, 100, 0)).toBe(0);
    expect(heatStep(10, 0, 0)).toBe(0);
  });
});

describe("planHeat", () => {
  it("paints every cell at or above the floor, on its side", () => {
    const plan = planHeat(grid, 200, 400, 0);
    expect(plan.rects.filter((r) => r.side === "above").length).toBe(3);
    expect(plan.rects.filter((r) => r.side === "below").length).toBe(3);
    expect(plan.line.length).toBe(2);
    expect(plan.lastPrice).toBe(105);
    expect(plan.low).toBeLessThan(80);
    expect(plan.high).toBeGreaterThan(160);
  });
  it("hides what is below the floor and shrinks the price range to what is left", () => {
    const plan = planHeat(grid, 200, 400, 0.4);
    expect(plan.rects.every((r) => r.side === "above")).toBe(true);
    expect(plan.rects.length).toBe(3);
    expect(plan.low).toBeGreaterThan(80);
  });
  it("shows the strongest band when several share a pixel row", () => {
    const plan = planHeat(grid, 2, 3, 0);
    const steps = plan.rects.filter((r) => r.x === 0 && r.side === "above").map((r) => r.step);
    expect(Math.max(...steps)).toBe(HEAT_STEPS);
    // No two rectangles of the same column and side on the same row.
    const seen = new Set<string>();
    for (const r of plan.rects) for (let y = r.y; y < r.y + r.h; y++) {
      const k = `${r.x}/${r.side}/${y}`;
      expect(seen.has(k)).toBe(false);
      seen.add(k);
    }
  });
  it("with a reach, the axis is the prices travelled plus that much, whatever lies beyond, and the scale stays", () => {
    const plan = planHeat(grid, 200, 400, 0, 0.1);
    expect(plan.low).toBeCloseTo(90);
    expect(plan.high).toBeCloseTo(115.5);
    expect(plan.max).toBe(100);
    // 150 (the strongest) and 80 are off the picture; 110 and 100 are in it.
    expect(plan.rects.map((r) => r.side).sort()).toEqual(["above", "below"]);
    for (const r of plan.rects) {
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.y + r.h).toBeLessThanOrEqual(400);
    }
    expect(plan.rects.every((r) => r.step < HEAT_STEPS)).toBe(true);
  });
  it("is empty for an empty grid", () => {
    expect(planHeat({ ...grid, columns: [] }, 100, 100, 0).rects).toEqual([]);
  });
});

describe("readHeat and sumSides", () => {
  it("reads one cell", () => {
    expect(readHeat(grid, 500, 155)).toEqual({ t: 0, price: 150, side: "above", value: 100 });
    expect(readHeat(grid, 1500, 84)).toEqual({ t: 1000, price: 80, side: "below", value: 20 });
    expect(readHeat(grid, 1500, 130)).toEqual({ t: 1000, price: 130, side: "above", value: 0 });
    expect(readHeat(grid, 5000, 130)).toBeUndefined();
  });
  it("adds up the last column by distance", () => {
    const sums = sumSides(grid)!;
    expect(sums.above.within).toEqual([0, 0, 0]);
    // The band 100-110 holds the price: distance 0. The band 80-90 ends 14.3% away.
    expect(sums.below.within).toEqual([5, 5, 5]);
  });
});

describe("parseHeat", () => {
  it("accepts what fakeHeat makes, through JSON", () => {
    const made = fakeHeat("24h", 1_700_000_000_000);
    expect(parseHeat(JSON.parse(JSON.stringify(made)))).toEqual(made);
  });
  it("refuses the whole grid when a piece is out of shape", () => {
    const bad = (change: (g: Record<string, unknown>) => void) => {
      const g = JSON.parse(JSON.stringify(grid)) as Record<string, unknown>;
      change(g);
      return () => parseHeat(g);
    };
    expect(bad((g) => (g.band = 0))).toThrow();
    expect(bad((g) => ((g.columns as { t: number }[])[1]!.t = 0))).toThrow();
    expect(bad((g) => ((g.columns as { above: unknown }[])[0]!.above = [[1, -2]]))).toThrow();
    expect(bad((g) => (g.label = 3))).toThrow();
    expect(() => parseHeat(null)).toThrow();
  });
});

describe("fakeHeat", () => {
  it("is the same for the same window and time, and a swept zone ends", () => {
    const a = fakeHeat("3d", 1_700_000_000_000);
    expect(fakeHeat("3d", 1_700_000_000_000)).toEqual(a);
    expect(a.columns.length).toBe(288);
    for (const c of a.columns) {
      for (const [p] of c.above) expect(p).toBeGreaterThanOrEqual(c.price - a.band);
      for (const [p] of c.below) expect(p).toBeLessThan(c.price);
    }
  });
});

describe("signedPct", () => {
  it("writes the sign", () => {
    expect(signedPct(0.416)).toBe("+0,42%");
    expect(signedPct(-0.15)).toBe("−0,15%");
  });
});

describe("heatIsStale", () => {
  it("goes by asOf when the grid carries it", () => {
    const g = { ...grid, asOf: 1_000_000 };
    expect(heatIsStale(g, 1_000_000 + HEAT_STALE_MS)).toBe(false);
    expect(heatIsStale(g, 1_000_000 + HEAT_STALE_MS + 1)).toBe(true);
  });
  it("goes by the end of the last column otherwise, and an empty grid is stale", () => {
    expect(heatIsStale(grid, 2000 + HEAT_STALE_MS + 1000)).toBe(false);
    expect(heatIsStale(grid, 2000 + HEAT_STALE_MS + 1001)).toBe(true);
    expect(heatIsStale({ ...grid, columns: [] }, 0)).toBe(true);
  });
  it("refuses an asOf that is not a time", () => {
    expect(() => parseHeat({ ...grid, asOf: "ontem" })).toThrow();
    expect(parseHeat(JSON.parse(JSON.stringify({ ...grid, asOf: 5 }))).asOf).toBe(5);
  });
});
