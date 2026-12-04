// Reads the answers of the local order-book server. Anything that is not the
// agreed shape is refused as a whole: a half-understood book must not be drawn.

import type { Band, LiquidityColumn, LiquidityData, LiquidityNear, LiquidityNow } from "./types";

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function bands(v: unknown, from: number, to: number, band: number): Band[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new Error("bands are not a list");
  const out: Band[] = [];
  for (const row of v) {
    if (!Array.isArray(row) || !num(row[0]) || !num(row[1])) throw new Error("malformed band");
    const [price, qty] = row as [number, number];
    if (qty < 0) throw new Error("negative quantity");
    // Outside the known range there is no data; a band there is not drawn even if it was sent.
    if (qty > 0 && price + band > from && price < to) out.push([price, qty]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

function object(json: unknown): Record<string, unknown> {
  if (typeof json !== "object" || json === null || Array.isArray(json)) throw new Error("not an object");
  return json as Record<string, unknown>;
}

function range(o: Record<string, unknown>): { from: number; to: number } {
  if (!num(o.lo) || !num(o.hi) || o.hi <= o.lo) throw new Error("missing known price range");
  return { from: o.lo, to: o.hi };
}

/** Absent or null = not measured. A malformed one refuses the answer, like the rest. */
function near(v: unknown): LiquidityNear | null {
  if (v === undefined || v === null) return null;
  const n = object(v);
  if (!num(n.pct) || n.pct <= 0 || !num(n.coverage) || n.coverage < 0 || n.coverage > 1 || !num(n.bids) || n.bids < 0 || !num(n.asks) || n.asks < 0) throw new Error("malformed near totals");
  return { pct: n.pct, coverage: n.coverage, bids: n.bids, asks: n.asks };
}

/**
 * `/liquidity` answer: one column per candle (stamped with the candle's open
 * time, which must sit on the interval) and the book as of its last window,
 * or null when that window is too old to be called "now".
 */
export function parseLiquidity(json: unknown, intervalMs: number): LiquidityData {
  const body = object(json);
  const band = body.band;
  if (!num(band) || band <= 0) throw new Error("missing band width");
  if (!Array.isArray(body.columns)) throw new Error("missing columns");
  const columns: LiquidityColumn[] = [];
  for (const raw of body.columns) {
    const c = object(raw);
    if (!num(c.t) || c.t % intervalMs !== 0) throw new Error("column not aligned to the candle interval");
    if (!num(c.coverage) || c.coverage < 0 || c.coverage > 1) throw new Error("malformed coverage");
    const { from, to } = range(c);
    columns.push({ openTime: c.t, coverage: c.coverage, from, to, bids: bands(c.bids, from, to, band), asks: bands(c.asks, from, to, band), closed: c.closed === true, near: near(c.near) });
  }
  columns.sort((a, b) => a.openTime - b.openTime);
  let now: LiquidityNow | null = null;
  if (body.now !== null && body.now !== undefined) {
    const n = object(body.now);
    if (!num(n.t)) throw new Error("malformed now");
    const { from, to } = range(n);
    now = { t: n.t, from, to, bids: bands(n.bids, from, to, band), asks: bands(n.asks, from, to, band) };
  }
  return { band, columns, now };
}

/** Newer columns replace older ones with the same candle; the oldest are dropped beyond `max`. */
export function mergeColumns(existing: readonly LiquidityColumn[], incoming: readonly LiquidityColumn[], max: number): LiquidityColumn[] {
  if (incoming.length === 0) return existing.length > max ? existing.slice(-max) : (existing as LiquidityColumn[]);
  const byTime = new Map(existing.map((c) => [c.openTime, c]));
  for (const c of incoming) byTime.set(c.openTime, c);
  return [...byTime.values()].sort((a, b) => a.openTime - b.openTime).slice(-max);
}
