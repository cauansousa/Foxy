// How overlay marks reach the chart. Every mark is drawn, but a chart full of
// labels cannot be read: only the newest marks carry their text and never two
// close together on the same side, the others keep just the arrow, and marks
// without a side are small dots. The full text
// of any candle's marks is on the legend line while the pointer (or a tap) is
// on that candle.

import type { OverlayMark, OverlaySide } from "../overlay";

export const LABELLED_MARKS = 6;
/** A label is about this many candles wide at the usual zoom; closer than that on the same side, two labels overlap. */
export const LABEL_GAP_CANDLES = 14;

const positionOf = (m: OverlayMark): "aboveBar" | "belowBar" => (m.side === "down" ? "aboveBar" : "belowBar");

const UP = "#2ebd85";
const DOWN = "#ff6b81";
const NEUTRAL = "rgba(143, 154, 171, 0.55)";
const PROVISIONAL = "#e3a93c";
const SIDE_COLOR: Record<OverlaySide, string> = { up: UP, down: DOWN, none: NEUTRAL };

/** What the chart library needs for one marker, minus the time conversion. */
export interface MarkDrawing {
  openTime: number;
  position: "aboveBar" | "belowBar";
  shape: "arrowUp" | "arrowDown" | "circle";
  color: string;
  size: number;
  text?: string;
}

export const markText = (m: OverlayMark): string => (m.provisional ? `${m.label} (provisório)` : m.label);

/**
 * `marks` in drawing order (ascending by candle). Text goes to the newest
 * marks that have a side, at most `LABELLED_MARKS` of them, and never to two
 * marks on the same side of the candles less than `LABEL_GAP_CANDLES` candles
 * apart: there the newer one keeps the text and the older keeps its arrow
 * (two marks on the very same candle are stacked by the chart, so both may
 * have text). A mark without a side never has text on the chart.
 */
export function drawMarks(marks: readonly OverlayMark[], intervalMs: number, labelled = LABELLED_MARKS): MarkDrawing[] {
  const gap = LABEL_GAP_CANDLES * intervalMs;
  const withText = new Set<number>();
  const taken: Record<MarkDrawing["position"], number[]> = { aboveBar: [], belowBar: [] };
  for (let i = marks.length - 1; i >= 0 && withText.size < labelled; i--) {
    const m = marks[i]!;
    if (m.side === "none") continue;
    const side = taken[positionOf(m)];
    if (side.some((t) => t !== m.openTime && Math.abs(t - m.openTime) < gap)) continue;
    side.push(m.openTime);
    withText.add(i);
  }
  return marks.map((m, i) => ({
    openTime: m.openTime,
    position: positionOf(m),
    shape: m.side === "up" ? "arrowUp" : m.side === "down" ? "arrowDown" : "circle",
    // A mark of the forming candle may still disappear: amber, like the candle itself.
    color: m.provisional ? PROVISIONAL : SIDE_COLOR[m.side],
    size: m.side === "none" ? 0.5 : 1,
    ...(withText.has(i) ? { text: markText(m) } : {}),
  }));
}

/** The full text of every mark on one candle, in the order given. */
export function marksAt(marks: readonly OverlayMark[], openTime: number): string[] {
  return marks.filter((m) => m.openTime === openTime).map(markText);
}
