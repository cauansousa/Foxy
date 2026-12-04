// Order-book liquidity as recorded on this machine (harness/tools/orderbook):
// quantity resting in the book per fixed price band, over time. Plain data, in
// the instrument's base asset; nothing here ranks, scores or interprets it.

/** [first price of the band, quantity resting in it]. */
export type Band = readonly [price: number, qty: number];

/** The book over one candle of the chart. */
export interface LiquidityColumn {
  /** Open time (epoch ms UTC) of the candle this column covers. */
  openTime: number;
  /** Fraction of the candle during which the book was followed, 0..1. Below 1: a hole, or the candle is still forming. */
  coverage: number;
  /** The book is only known between these prices; outside them there is no data (not "no orders"). */
  from: number;
  to: number;
  /** Average quantity over the candle, per band, inside [from, to]. Bands not listed hold nothing. */
  bids: readonly Band[];
  asks: readonly Band[];
  /** The server's word that the candle ended and this column will not change any more. */
  closed: boolean;
  /** Totals resting near the price, or null when the distance never fitted the known range. */
  near: LiquidityNear | null;
}

/** What rested within a fixed distance of the price, each side, averaged over the candle. */
export interface LiquidityNear {
  /** The distance, in percent of the price, the same on both sides. */
  pct: number;
  /** Fraction of the candle during which that distance fitted inside the known range, 0..1. */
  coverage: number;
  /** Base asset. */
  bids: number;
  asks: number;
}

/** The book as of its last recorded window. */
export interface LiquidityNow {
  /** End of the window (epoch ms UTC). Quantities are the ones resting at that moment. */
  t: number;
  from: number;
  to: number;
  bids: readonly Band[];
  asks: readonly Band[];
}

export interface LiquidityData {
  /** Width of a band, in the quote asset. */
  band: number;
  columns: readonly LiquidityColumn[];
  now: LiquidityNow | null;
}
