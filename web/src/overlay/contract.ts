// The only thing `web/` knows about what is drawn over the candles: lines with
// a label, marks on candles and ready-made phrases. What computes them lives
// outside this repository's tracked files and is loaded only by the local dev
// server (see load.ts). Nothing here may describe how any of it is calculated.

import type { Candle, Interval } from "../marketdata";

export interface OverlayInput {
  /** Ascending, no holes. Every candle is closed except possibly the last one (the forming candle). */
  candles: readonly Candle[];
  /** Complete days as the source reports them (1d candles, all closed), ascending. May be empty. */
  daily: readonly Candle[];
  interval: Interval;
  /** Smallest price step of the instrument, decimal text as the source reports it. */
  tickSize: string;
  /** Where a day starts, in ms after 00:00 UTC. */
  dayCutUtcMs: number;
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
}

export interface OverlayModule {
  /** A fixed text that identifies the module; the build check looks for it. */
  marker: string;
  /** Pure: same input, same output; keeps nothing between calls. */
  compute(input: OverlayInput): OverlayOutput;
}
