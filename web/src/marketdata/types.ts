// The single candle format every consumer (chart now, indicators later) reads.
// Nothing outside this folder knows which exchange the data came from, and
// nothing in this folder imports from the trading side of the app.

export type Source = "binance-spot";

export type Interval = "5m" | "1h" | "1d";

export const INTERVAL_MS: Record<Interval, number> = {
  "5m": 5 * 60_000,
  "1h": 60 * 60_000,
  "1d": 24 * 60 * 60_000,
};

export interface Candle {
  source: Source;
  /** As the source names it, e.g. "BTCUSDT". */
  symbol: string;
  interval: Interval;
  /** Start of the candle, epoch milliseconds UTC. Daily candles start at the day cut in use (00:00 UTC at the source; see days.ts for another cut). */
  openTime: number;
  /** Prices and volume are decimal text exactly as traded, without trailing zeros. */
  open: string;
  high: string;
  low: string;
  close: string;
  /** Base-asset volume. */
  volume: string;
  /** False while the candle is still forming: its values change until it closes. */
  closed: boolean;
}

export interface InstrumentMeta {
  source: Source;
  symbol: string;
  /** Smallest price step, decimal text. */
  tickSize: string;
}

export type FeedStatus =
  /** Nothing loaded yet. */
  | "loading"
  /** Data is arriving. */
  | "live"
  /** There are candles, but the source has been silent for too long. */
  | "stale"
  /** No candles and the source cannot be reached. */
  | "no-data";

export interface FeedSnapshot {
  /** Ascending by openTime. A missing candle is simply absent: nothing is invented or interpolated. */
  candles: readonly Candle[];
  status: FeedStatus;
  /** Local time (epoch ms) at which the source last delivered anything; null before the first delivery. */
  lastDataAt: number | null;
}
