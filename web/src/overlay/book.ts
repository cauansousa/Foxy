// Which part of the recorded order book the overlay module may see: only
// columns that are final. A column is final when its candle is closed in the
// series on screen and the recorder itself said it will not change any more.
// The forming candle's column still changes and the book "as of now" cannot be
// had again after a reload, so neither is handed over; a module that only sees
// final columns says the same thing live and after reloading.

import type { Candle } from "../marketdata";
import type { OverlayBook, OverlayBookColumn } from "./contract";

export const MAX_BOOK_COLUMNS = 500;

export interface RecordedColumn extends Omit<OverlayBookColumn, "near"> {
  /** The recorder's word that the column will not change any more. */
  closed: boolean;
  near: OverlayBookColumn["near"] | null;
}

export interface RecordedBook {
  band: number;
  columns: readonly RecordedColumn[];
}

export function closedBook(recorded: RecordedBook | null | undefined, candles: readonly Candle[]): OverlayBook | undefined {
  if (!recorded) return undefined;
  const closed = new Set<number>();
  for (const c of candles) if (c.closed) closed.add(c.openTime);
  const columns: OverlayBookColumn[] = [];
  for (const c of recorded.columns) {
    if (!c.closed || !closed.has(c.openTime)) continue;
    const { closed: _final, near, ...rest } = c;
    columns.push(near ? { ...rest, near } : rest);
  }
  return { band: recorded.band, columns: columns.slice(-MAX_BOOK_COLUMNS) };
}
