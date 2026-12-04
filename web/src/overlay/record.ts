// One line of the reader's log: what the blocks said about one closed candle,
// taken from the same view the screen draws. Kept by a process that is always
// on (scripts/reader-log.mjs), not by the page.

import type { Interval } from "../marketdata";
import type { OverlayView } from "./run";

export interface ReaderVersion {
  version: string;
  thresholdsSha256: string;
}

export interface ReaderRecord {
  /** When the line was written, epoch ms. */
  at: number;
  interval: Interval;
  /** Open time (epoch ms) of the closed candle the blocks describe. */
  openTime: number;
  version: string;
  thresholdsSha256: string;
  /** True when the final book column of that candle was in the input. */
  bookColumn: boolean;
  /** Title and text exactly as shown, in the order shown. */
  blocks: { block: string; text: string }[];
}

/** undefined when the view shows no block (nothing to record). */
export function readerRecord(view: OverlayView, interval: Interval, reader: ReaderVersion, bookColumn: boolean, at: number): ReaderRecord | undefined {
  if (view.kind !== "ok") return undefined;
  const shown = view.phrases.filter((p): p is typeof p & { block: string } => p.block !== undefined);
  const first = shown[0];
  if (!first) return undefined;
  return { at, interval, openTime: first.openTime, version: reader.version, thresholdsSha256: reader.thresholdsSha256, bookColumn, blocks: shown.map((p) => ({ block: p.block, text: p.text })) };
}

/** A stretch of closed candles the process did not read (it was off, paused or offline). Marked, never filled in later. */
export interface ReaderGap {
  at: number;
  interval: Interval;
  gap: true;
  /** Open times (epoch ms) of the first and the last candle that were not read. */
  firstMissing: number;
  lastMissing: number;
  candles: number;
}

/** The gap between the last candle read before and the one read now; undefined when they are neighbours or nothing was read before. */
export function readerGap(interval: Interval, intervalMs: number, previousOpenTime: number | undefined, openTime: number, at: number): ReaderGap | undefined {
  if (previousOpenTime === undefined || !(previousOpenTime > 0) || openTime - previousOpenTime <= intervalMs) return undefined;
  const firstMissing = previousOpenTime + intervalMs;
  const lastMissing = openTime - intervalMs;
  return { at, interval, gap: true, firstMissing, lastMissing, candles: Math.round((lastMissing - firstMissing) / intervalMs) + 1 };
}
