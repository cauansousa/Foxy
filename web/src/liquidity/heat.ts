// Turns quantities into what is painted. The scale is absolute: one quantity,
// one colour step, whatever the column and whatever else is loaded. Only
// bands that reach a floor are painted; the floor is shown on the screen.

import type { Band, LiquidityColumn } from "./types";

export const HEAT_LEVELS = 8;
/** The colour grows from the floor up to this many times the floor; above that it stays at the last step. */
export const HEAT_SPAN = 4;
/** A bar of the present book at full length stands for this many times the floor. */
export const NOW_SPAN = 2;
/** Floors offered on the page, in the base asset per band. */
export const FLOORS = [5, 10, 20, 50] as const;
export const DEFAULT_FLOOR = 10;

/**
 * 0 = below the floor, not painted at all. From the floor on, 1..HEAT_LEVELS
 * grows linearly with the absolute quantity up to HEAT_SPAN times the floor.
 * The floor is a number chosen on the page, the same for every column and
 * whatever is loaded.
 */
export function levelOf(qty: number, floor: number): number {
  if (!(floor > 0) || !(qty >= floor)) return 0;
  const t = (qty - floor) / ((HEAT_SPAN - 1) * floor);
  return Math.min(HEAT_LEVELS, 1 + Math.floor(t * (HEAT_LEVELS - 1)));
}

/** One band of one column that reaches the floor: prices [from, to). */
export interface Run {
  from: number;
  to: number;
  level: number;
}

/** Quantity per band with both sides added: over a candle the price moves, so a band can hold bids and asks. */
export function totals(column: LiquidityColumn, band: number): Map<number, number> {
  const out = new Map<number, number>();
  for (const side of [column.bids, column.asks]) {
    for (const [price, qty] of side) {
      const key = Math.round(price / band);
      out.set(key, (out.get(key) ?? 0) + qty);
    }
  }
  return out;
}

/** The bands of a column that reach the floor, lowest price first. */
export function wallsOf(column: LiquidityColumn, band: number, floor: number): Run[] {
  const runs: Run[] = [];
  for (const [key, qty] of [...totals(column, band)].sort((x, y) => x[0] - y[0])) {
    const level = levelOf(qty, floor);
    if (level > 0) runs.push({ from: key * band, to: (key + 1) * band, level });
  }
  return runs;
}

export interface BandReading {
  /** First price of the band. */
  price: number;
  bid: number;
  ask: number;
}

/** What a column holds in the band that contains `price`; undefined where the column has no data. */
export function readBand(column: LiquidityColumn, band: number, price: number): BandReading | undefined {
  if (price < column.from || price >= column.to) return undefined;
  const key = Math.floor(price / band);
  const of = (side: readonly Band[]) => side.find((b) => Math.round(b[0] / band) === key)?.[1] ?? 0;
  return { price: key * band, bid: of(column.bids), ask: of(column.asks) };
}
