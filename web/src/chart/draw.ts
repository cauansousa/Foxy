// Decides how a new list of candles reaches the chart: touch only the last
// bar when nothing else changed, redraw everything otherwise. Kept apart from
// the component so it can be tested without a canvas.

import type { UTCTimestamp } from "lightweight-charts";
import { INTERVAL_MS, type Candle, type Interval } from "../marketdata";
import { toChartTime } from "./time";

const FORMING = "#e3a93c";
const FORMING_FILL = "rgba(227, 169, 60, 0.18)";

export type Point =
  | { time: UTCTimestamp }
  | { time: UTCTimestamp; open: number; high: number; low: number; close: number; color?: string; borderColor?: string; wickColor?: string };

/** The forming candle is drawn hollow in amber: its values still change. */
export function toPoint(c: Candle): Point {
  const time = toChartTime(c.openTime) as UTCTimestamp;
  const ohlc = { time, open: Number(c.open), high: Number(c.high), low: Number(c.low), close: Number(c.close) };
  return c.closed ? ohlc : { ...ohlc, color: FORMING_FILL, borderColor: FORMING, wickColor: FORMING };
}

/** A missing candle becomes an empty slot on the time axis, never a drawn bar. */
export function toPoints(candles: readonly Candle[], intervalMs: number): Point[] {
  const out: Point[] = [];
  let prev: Candle | undefined;
  for (const c of candles) {
    if (prev) for (let t = prev.openTime + intervalMs; t < c.openTime; t += intervalMs) out.push({ time: toChartTime(t) as UTCTimestamp });
    out.push(toPoint(c));
    prev = c;
  }
  return out;
}

/** The two calls of the chart series that drawing needs. `update` only accepts the last bar or a newer one. */
export interface SeriesLike {
  setData(points: Point[]): void;
  update(point: Point): void;
}

export interface Drawn {
  interval: Interval;
  candles: readonly Candle[];
}

/** "new" = a different series (first load, other interval, history shifted): the view should jump to the present. */
export type DrawResult = "none" | "last" | "appended" | "redrawn" | "new";

function sameExceptLast(a: readonly Candle[], b: readonly Candle[], count: number): boolean {
  // The feed keeps the same object for a candle it did not replace, so identity is enough;
  // a replaced candle with equal values only costs a redraw.
  for (let i = 0; i < count; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * Brings the series from what was drawn (`before`) to `candles`.
 *
 * Only the last bar may be updated in place. If any other candle changed
 * (REST corrected a candle the stream had left stale, a hole was filled), the
 * whole series is redrawn: what is on screen must always equal `candles`.
 */
export function draw(series: SeriesLike, before: Drawn | undefined, candles: readonly Candle[], interval: Interval): DrawResult {
  const n = candles.length;
  if (n === 0) {
    series.setData([]);
    return before && before.candles.length > 0 ? "redrawn" : "none";
  }
  const step = INTERVAL_MS[interval];
  const old = before?.candles ?? [];
  const m = old.length;
  if (!before || before.interval !== interval || m === 0 || old[0]!.openTime !== candles[0]!.openTime) {
    series.setData(toPoints(candles, step));
    return "new";
  }
  if (n === m && candles[n - 1]!.openTime === old[m - 1]!.openTime && sameExceptLast(old, candles, n - 1)) {
    if (candles[n - 1] === old[m - 1]) return "none";
    // The usual case: the forming candle moved.
    series.update(toPoint(candles[n - 1]!));
    return "last";
  }
  if (
    n === m + 1 &&
    candles[n - 2]!.openTime === old[m - 1]!.openTime &&
    candles[n - 1]!.openTime === old[m - 1]!.openTime + step &&
    sameExceptLast(old, candles, m - 1)
  ) {
    // A candle closed and the next one started.
    series.update(toPoint(candles[n - 2]!));
    series.update(toPoint(candles[n - 1]!));
    return "appended";
  }
  series.setData(toPoints(candles, step));
  return "redrawn";
}

/** How long to wait before asking again for something that failed to load. */
export function retryDelayMs(attempt: number, error: unknown, now: number): number {
  const backoff = Math.min(5 * 60_000, 5_000 * 2 ** attempt);
  const retryAt = (error as { retryAt?: unknown } | null)?.retryAt;
  // The adapter says when a paused host may be asked again.
  return typeof retryAt === "number" ? Math.max(backoff, retryAt - now) : backoff;
}
