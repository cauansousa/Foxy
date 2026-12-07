// From a grid to what is painted and read. The scale is relative to the
// window: the largest cell of the grid is full strength. A floor, chosen on
// the page as a fraction of that largest cell, hides everything weaker.

import type { HeatCell, HeatGrid } from "./types";

export const HEAT_STEPS = 8;
/** Floors offered on the page, as fractions of the largest cell of the window. */
export const HEAT_FLOORS = [0, 0.05, 0.1, 0.2, 0.4] as const;
export const DEFAULT_HEAT_FLOOR = 0.05;
/**
 * How far above the highest and below the lowest price of the window the vertical axis goes, as fractions
 * of the price; 0 = as far as there is anything painted. Cells beyond it are simply off the picture.
 */
export const HEAT_REACHES = [0.03, 0.05, 0.1, 0.2, 0] as const;
export const DEFAULT_HEAT_REACH = 0.1;
/** Distances (percent of the price) at which the page adds up what lies on each side. */
export const SUM_DISTANCES = [1, 3, 5] as const;

export type HeatSide = "above" | "below";

/** The largest value in the grid; 0 when it is empty. */
export function heatMax(grid: HeatGrid): number {
  let max = 0;
  for (const c of grid.columns) for (const side of [c.above, c.below]) for (const [, v] of side) if (v > max) max = v;
  return max;
}

/** 0 = not painted (below the floor, or nothing); 1..HEAT_STEPS grows linearly from the floor to the largest cell. */
export function heatStep(value: number, max: number, floor: number): number {
  if (!(max > 0) || !(value > 0) || value < floor * max) return 0;
  const t = floor >= 1 ? 1 : (value / max - floor) / (1 - floor);
  return Math.max(1, Math.min(HEAT_STEPS, Math.ceil(t * HEAT_STEPS)));
}

export interface HeatRect {
  x: number;
  y: number;
  w: number;
  h: number;
  side: HeatSide;
  step: number;
}

export interface HeatPlan {
  max: number;
  /** Lowest and highest price on the vertical axis. */
  low: number;
  high: number;
  from: number;
  to: number;
  rects: HeatRect[];
  /** The price, one point per column, at the column's right edge. */
  line: { x: number; y: number }[];
  lastPrice: number | undefined;
}

/**
 * Lays the grid on a `width` x `height` area. With `reach` 0 the vertical range is the prices travelled plus
 * every painted cell, with a small margin; otherwise it is the prices travelled plus `reach` of the price on
 * each side, and what lies beyond is not drawn. The colour scale does not depend on it: full strength is
 * always the largest cell of the whole grid. When several bands share a pixel row, the row shows the strongest.
 */
export function planHeat(grid: HeatGrid, width: number, height: number, floor: number, reach = 0): HeatPlan {
  const max = heatMax(grid);
  const cols = grid.columns;
  const empty: HeatPlan = { max, low: 0, high: 0, from: 0, to: 0, rects: [], line: [], lastPrice: undefined };
  if (cols.length === 0 || !(width > 0) || !(height > 0)) return empty;
  let low = Infinity;
  let high = -Infinity;
  for (const c of cols) {
    low = Math.min(low, c.price);
    high = Math.max(high, c.price);
  }
  if (reach > 0) {
    low *= 1 - reach;
    high *= 1 + reach;
  } else {
    for (const c of cols) {
      for (const side of [c.above, c.below]) {
        for (const [p, v] of side) {
          if (heatStep(v, max, floor) === 0) continue;
          low = Math.min(low, p);
          high = Math.max(high, p + grid.band);
        }
      }
    }
    const pad = Math.max((high - low) * 0.04, grid.band);
    low -= pad;
    high += pad;
  }
  const from = cols[0]!.t;
  const to = cols[cols.length - 1]!.t + grid.columnMs;
  const xOf = (t: number) => ((t - from) / (to - from)) * width;
  const yOf = (p: number) => ((high - p) / (high - low)) * height;

  const rects: HeatRect[] = [];
  for (const c of cols) {
    const x = Math.floor(xOf(c.t));
    const w = Math.max(1, Math.ceil(xOf(c.t + grid.columnMs)) - x);
    for (const side of ["above", "below"] as const) {
      // Pixel row -> strongest step that falls on it.
      const rows = new Map<number, number>();
      for (const [p, v] of c[side]) {
        const step = heatStep(v, max, floor);
        if (step === 0) continue;
        if (p >= high || p + grid.band <= low) continue;
        const top = Math.max(0, Math.floor(yOf(p + grid.band)));
        const bottom = Math.min(Math.ceil(height), Math.max(top + 1, Math.floor(yOf(p))));
        for (let y = top; y < bottom; y++) if ((rows.get(y) ?? 0) < step) rows.set(y, step);
      }
      // Runs of equal step become one rectangle.
      const ys = [...rows.keys()].sort((a, b) => a - b);
      let start = 0;
      for (let i = 1; i <= ys.length; i++) {
        if (i < ys.length && ys[i] === ys[i - 1]! + 1 && rows.get(ys[i]!) === rows.get(ys[start]!)) continue;
        rects.push({ x, y: ys[start]!, w, h: ys[i - 1]! - ys[start]! + 1, side, step: rows.get(ys[start]!)! });
        start = i;
      }
    }
  }
  const line = cols.map((c) => ({ x: xOf(c.t + grid.columnMs), y: yOf(c.price) }));
  return { max, low, high, from, to, rects, line, lastPrice: cols[cols.length - 1]!.price };
}

/** What the grid holds at a time and a price; undefined outside the grid. */
export function readHeat(grid: HeatGrid, t: number, price: number): { t: number; price: number; side: HeatSide; value: number } | undefined {
  const col = grid.columns.find((c) => t >= c.t && t < c.t + grid.columnMs);
  if (!col) return undefined;
  const key = Math.floor(price / grid.band);
  const of = (side: readonly HeatCell[]) => side.find((b) => Math.round(b[0] / grid.band) === key)?.[1];
  const above = of(col.above);
  const below = of(col.below);
  const side: HeatSide = above !== undefined ? "above" : below !== undefined ? "below" : price >= col.price ? "above" : "below";
  return { t: col.t, price: key * grid.band, side, value: above ?? below ?? 0 };
}

export interface SideSums {
  /** Added up from the price out to each distance of SUM_DISTANCES, in that order. */
  within: number[];
}

/**
 * Sums of the last column on each side of its price, out to fixed distances only. Plain additions: every
 * listed cell within the distance counts, whatever the floor. There is no grand total of a side on purpose.
 */
export function sumSides(grid: HeatGrid): Record<HeatSide, SideSums> | undefined {
  const col = grid.columns[grid.columns.length - 1];
  if (!col) return undefined;
  const of = (side: readonly HeatCell[], sign: 1 | -1): SideSums => {
    const within = SUM_DISTANCES.map(() => 0);
    for (const [p, v] of side) {
      // Distance of the band's nearest edge.
      const edge = sign === 1 ? p : p + grid.band;
      const pct = ((edge - col.price) * sign * 100) / col.price;
      SUM_DISTANCES.forEach((d, i) => {
        if (pct <= d) within[i]! += v;
      });
    }
    return { within };
  };
  return { above: of(col.above, 1), below: of(col.below, -1) };
}

/** Distance of a price from the last price, in percent; positive above. */
export function distancePct(price: number, from: number): number {
  return ((price - from) / from) * 100;
}

/** "1,2 mi", "340 mil", "12": short quantities for narrow screens. */
export function shortQty(v: number): string {
  const f = (n: number, digits: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: digits });
  if (v >= 1e9) return `${f(v / 1e9, 2)} bi`;
  if (v >= 1e6) return `${f(v / 1e6, 1)} mi`;
  if (v >= 1e4) return `${f(v / 1e3, 0)} mil`;
  return f(v, v < 10 ? 2 : 0);
}

/** "+0,42%" / "−0,15%". */
export function signedPct(pct: number): string {
  const text = Math.abs(pct).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${pct < 0 ? "−" : "+"}${text}%`;
}

/** Past this age the last column is no longer read out as "now". */
export const HEAT_STALE_MS = 15 * 60_000;

/**
 * Whether the grid is too old to be read as the present. With `asOf`, that instant decides; a grid that
 * does not carry it is judged by the end of its last column, with one column of slack.
 */
export function heatIsStale(grid: HeatGrid, now: number): boolean {
  if (grid.asOf !== undefined) return now - grid.asOf > HEAT_STALE_MS;
  const last = grid.columns[grid.columns.length - 1];
  return last === undefined || now - (last.t + grid.columnMs) > HEAT_STALE_MS + grid.columnMs;
}
