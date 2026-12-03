// Geometry of the liquidity drawing, apart from the canvas so it can be
// tested: which rectangles, where, in which colour step. Coordinates are
// whatever the two given functions return (the chart's, in practice).

import { HEAT_LEVELS, NOW_SPAN, wallsOf, type LiquidityColumn, type LiquidityNow } from "../liquidity";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A wall is drawn as a stroke this thick at most, centred on its band, however tall the band is on screen. */
export const WALL_THICKNESS = 3;

export interface HeatPlan {
  /** Two hairlines per column, at the lowest and highest price the book is known for: the data ends there. */
  edges: Rect[];
  /** bids[i] / asks[i] = strokes of colour step i + 1 for resting buy / sell orders. Below the floor nothing is painted. */
  bids: Rect[][];
  asks: Rect[][];
}

/**
 * `xOf` gives the centre of a candle, or null when it is not on the time axis.
 * `yOf` grows downwards. A band that stays above the floor candle after candle
 * gives strokes that touch side by side: one continuous thin line.
 */
export function planHeat(
  columns: readonly LiquidityColumn[],
  band: number,
  floor: number,
  xOf: (openTime: number) => number | null,
  yOf: (price: number) => number,
  columnWidth: number,
  viewWidth: number,
): HeatPlan {
  const steps = (): Rect[][] => Array.from({ length: HEAT_LEVELS }, () => []);
  const plan: HeatPlan = { edges: [], bids: steps(), asks: steps() };
  const half = columnWidth / 2;
  for (const column of columns) {
    const centre = xOf(column.openTime);
    if (centre === null || centre + half < 0 || centre - half > viewWidth) continue;
    const x = centre - half;
    plan.edges.push({ x, y: yOf(column.to), w: columnWidth, h: 1 }, { x, y: yOf(column.from) - 1, w: columnWidth, h: 1 });
    const walls = wallsOf(column, band, floor);
    walls.forEach((wall, i) => {
      // Nothing is painted outside the known range, even for a band that straddles its edge.
      const yTop = yOf(Math.min(wall.to, column.to));
      const yBottom = yOf(Math.max(wall.from, column.from));
      const tall = yBottom - yTop;
      if (!(tall > 0)) return;
      const h = Math.min(tall, WALL_THICKNESS);
      const y = yTop + (tall - h) / 2;
      // A band with a wall on both sides in the same candle: asks take the upper half of the stroke, bids the lower.
      const shared = walls[i - 1]?.from === wall.from || walls[i + 1]?.from === wall.from;
      const rect = !shared ? { x, y, w: columnWidth, h } : { x, y: wall.side === "ask" ? y : y + h / 2, w: columnWidth, h: h / 2 };
      (wall.side === "bid" ? plan.bids : plan.asks)[wall.level - 1]!.push(rect);
    });
  }
  return plan;
}

export interface NowPlan {
  bids: Rect[];
  asks: Rect[];
}

/**
 * Horizontal bars growing leftwards from the right edge. A bar of full length
 * stands for NOW_SPAN times the floor, a quantity written on the screen;
 * larger quantities are cut at full length. So a thin book draws short bars
 * and a thick one long bars. Every band is drawn here, also below the floor.
 */
export function planNow(now: LiquidityNow, band: number, floor: number, yOf: (price: number) => number, rightEdge: number, maxLength: number): NowPlan {
  const full = NOW_SPAN * floor;
  const bars = (side: LiquidityNow["bids"]): Rect[] =>
    side.flatMap(([price, qty]) => {
      const yTop = yOf(Math.min(price + band, now.to));
      const yBottom = yOf(Math.max(price, now.from));
      const w = full > 0 ? Math.min(1, qty / full) * maxLength : 0;
      return yBottom > yTop && w > 0 ? [{ x: rightEdge - w, y: yTop, w, h: yBottom - yTop }] : [];
    });
  return { bids: bars(now.bids), asks: bars(now.asks) };
}
