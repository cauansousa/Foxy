import type { Candle } from "./types";

/**
 * Merges `incoming` into `existing` (both for one symbol and interval) and
 * returns a new array in ascending openTime order.
 *
 * A closed candle is final for the source, so a forming update never replaces
 * a closed candle with the same openTime (updates can arrive out of order
 * when REST and the stream race). Otherwise the incoming candle wins.
 */
export function mergeCandles(existing: readonly Candle[], incoming: readonly Candle[], maxLength = Infinity): Candle[] {
  if (incoming.length === 0 && existing.length <= maxLength) return existing.slice();
  const byTime = new Map<number, Candle>();
  for (const c of existing) byTime.set(c.openTime, c);
  for (const c of incoming) {
    const prev = byTime.get(c.openTime);
    if (prev?.closed && !c.closed) continue;
    byTime.set(c.openTime, c);
  }
  const out = [...byTime.values()].sort((a, b) => a.openTime - b.openTime);
  return out.length > maxLength ? out.slice(out.length - maxLength) : out;
}

/**
 * Where the series stops being trustworthy: the openTime of the first candle
 * that is missing, or that is not closed although a later one exists.
 * `undefined` when every candle but the last is closed and all are contiguous.
 */
export function firstDefect(candles: readonly Candle[], intervalMs: number): number | undefined {
  for (let i = 0; i < candles.length - 1; i++) {
    const c = candles[i]!;
    if (!c.closed) return c.openTime;
    if (candles[i + 1]!.openTime !== c.openTime + intervalMs) return c.openTime + intervalMs;
  }
  return undefined;
}

/** openTimes that should exist between the first and last candle but do not. */
export function missingOpenTimes(candles: readonly Candle[], intervalMs: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < candles.length - 1; i++) {
    for (let t = candles[i]!.openTime + intervalMs; t < candles[i + 1]!.openTime; t += intervalMs) out.push(t);
  }
  return out;
}
