// The only thing `web/` knows about what is drawn over the candles: lines with
// a label, marks on candles and ready-made phrases. What computes them lives
// outside this repository's tracked files and is loaded only by the local dev
// server (see load.ts). Nothing here may describe how any of it is calculated.

import type { Candle, Interval } from "../marketdata";

export interface OverlayInput {
  /** Ascending, no holes. Every candle is closed except possibly the last one (the forming candle). */
  candles: readonly Candle[];
  /**
   * Complete days, all closed, ascending; may be empty. Each starts at a multiple of 24h plus `dayCutUtcMs` and
   * carries the high, low and close of those 24 hours.
   */
  daily: readonly Candle[];
  interval: Interval;
  /** Smallest price step of the instrument, decimal text as the source reports it. */
  tickSize: string;
  /** Where a day starts, in ms after 00:00 UTC. */
  dayCutUtcMs: number;
  /**
   * Optional. Closed 1-hour candles of the same instrument, ascending, about a month back. Refreshed when an
   * hour ends, so the newest hours may be missing for a moment; the module must not assume they are there.
   */
  hourly?: readonly Candle[];
  /** Optional. The recorded order book over the closed candles of `candles`. Absent when the local recorder is not answering. */
  book?: OverlayBook;
}

/** [first price of the band, quantity resting in it, in the base asset]. */
export type OverlayBookBand = readonly [price: number, qty: number];

/** The order book over one closed candle. Plain recorded data. */
export interface OverlayBookColumn {
  /** Open time (epoch ms) of the candle. */
  openTime: number;
  /** Fraction of the candle during which the book was followed, 0..1. */
  coverage: number;
  /** The book was known between these two prices for the whole candle; outside them there is no data (not "no orders"). */
  from: number;
  to: number;
  /** Average quantity over the candle, per band. Bands not listed held nothing. */
  bids: readonly OverlayBookBand[];
  asks: readonly OverlayBookBand[];
  /**
   * Optional. What rested within `pct` percent of the price on each side, averaged over the candle, in the base
   * asset, as the recorder measured it; `coverage` = fraction of the candle during which that distance fitted
   * inside the known range. Absent when it never fitted.
   */
  near?: { pct: number; coverage: number; bids: number; asks: number };
}

export interface OverlayBook {
  /** Width of a price band, in the quote asset. */
  band: number;
  /**
   * Ascending, at most the 500 newest, and only columns that are final: the candle is closed in `candles` and the
   * recorder said the column will not change any more. Never the forming candle, never the book "as of now". The
   * column of the last closed candle arrives some seconds after it closes; until then it is simply not in the list.
   */
  columns: readonly OverlayBookColumn[];
}

/** Only picks a colour. */
export type OverlaySide = "up" | "down" | "none";

export interface OverlayLine {
  price: number;
  /** Shown as is, between quotes. */
  label: string;
  /** Open time (epoch ms) of the first candle the line applies to. */
  from: number;
  /** Open time (epoch ms) where it stops applying (exclusive); null = still applies. */
  to: number | null;
  side: OverlaySide;
}

export interface OverlayMark {
  /** Open time (epoch ms) of the candle the mark sits on. One candle may carry several marks; all are drawn, in the order given. */
  openTime: number;
  side: OverlaySide;
  label: string;
  /** True when it comes from the forming candle and may still disappear. */
  provisional: boolean;
}

export interface OverlayPhrase {
  /** Open time (epoch ms) of the closed candle the phrase describes. The screen writes the hour. */
  openTime: number;
  text: string;
  /**
   * Optional title of the block the phrase belongs to, shown as is. Phrases with a block are listed apart, one
   * line per block: of two phrases with the same block only the first is shown.
   */
  block?: string;
}

/** A price above or below the last closed candle, already chosen, joined and measured by the module. */
export interface OverlayLevel {
  price: number;
  /** One name, or several when the module joined levels that sit together. All are shown, as given, none stressed. */
  names: string[];
  /** Distance from the reference close, in percent, positive (1.23 = 1,23%). */
  distancePct: number;
  /** The same distance in average daily ranges, positive; null when the module could not measure it. */
  distanceDays: number | null;
}

/**
 * Up to 4 levels per side, each side ordered from the nearest to the farthest. The screen only lists them: it does
 * not choose, join, sort or measure. The module may also answer a flat list where each item carries
 * `side: "above" | "below"` and `openTime`; both forms are read (see run.ts).
 */
export interface OverlayLevels {
  /** Open time (epoch ms) of the closed candle whose close the distances are measured from. */
  openTime?: number;
  /** That close. */
  price?: number;
  /** Average range of one day, in the unit of the price. */
  dayRange?: number;
  above: OverlayLevel[];
  below: OverlayLevel[];
}

/** "warming" = not enough history yet; "incomplete" = the series cannot be used as given. */
export type OverlayStatus = "ok" | "warming" | "incomplete";

export interface OverlayOutput {
  status: OverlayStatus;
  lines: OverlayLine[];
  marks: OverlayMark[];
  phrases: OverlayPhrase[];
  /** Extra remarks from the module, shown as is. */
  notices: string[];
  /** Optional. Absent or empty = the screen says there are no levels. */
  levels?: OverlayLevels;
}

export interface OverlayModule {
  /** A fixed text that identifies the module; the build check looks for it. */
  marker: string;
  /** Pure: same input, same output; keeps nothing between calls. */
  compute(input: OverlayInput): OverlayOutput;
}
