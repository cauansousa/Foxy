// Geometry of the volume profile, apart from the canvas so it can be tested:
// one horizontal bar per price band, growing rightwards from the left edge.

import type { VolumeBand } from "../volume";
import type { Rect } from "./liquidityPlan";

/** Quantities (base asset per band) a full-length bar may stand for. The one in use is written on the screen. */
export const VOLUME_FULLS = [50, 100, 250, 500, 1000, 2500, 5000, 10000] as const;
export const DEFAULT_VOLUME_FULL = { day: 500, week: 1000 } as const;
/** Width of the mark at the tip of a bar that was cut at full length. */
export const CUT_MARK = 2;

export interface ProfilePlan {
  bars: Rect[];
  /** A small mark at the tip of every bar whose quantity is larger than a full bar. */
  cut: Rect[];
}

/**
 * The scale is absolute: a bar of `maxLength` stands for `full`, whatever the
 * largest band of the window is, so five minutes of trading draw five minutes'
 * worth of bars. Larger quantities are cut at full length and marked.
 * `yOf` grows downwards. Bands outside the view are left out. Zoomed out, a
 * pixel row that holds several bands shows the largest of them.
 */
export function planProfile(bands: readonly VolumeBand[], band: number, full: number, yOf: (price: number) => number, leftEdge: number, maxLength: number, viewHeight: number): ProfilePlan {
  const plan: ProfilePlan = { bars: [], cut: [] };
  if (!(full > 0) || !(maxLength > 0)) return plan;
  // When several bands fall on the same pixel row (zoomed out), the row shows the largest of them, once:
  // bars painted over each other would add up their transparency and look like more volume.
  const rows = new Map<number, { w: number; cut: boolean }>();
  for (const [price, qty] of bands) {
    const yTop = yOf(price + band);
    const yBottom = yOf(price);
    if (!(yBottom > yTop) || yBottom < 0 || yTop > viewHeight) continue;
    const tall = yBottom - yTop;
    const w = Math.min(1, qty / full) * maxLength;
    if (!(w > 0)) continue;
    if (tall < 1) {
      const row = Math.floor(yTop);
      const seen = rows.get(row);
      if (!seen || w > seen.w) rows.set(row, { w, cut: qty > full || seen?.cut === true });
      else if (qty > full) seen.cut = true;
      continue;
    }
    // One pixel between neighbours when there is room, so bands can be told apart.
    const h = tall >= 3 ? tall - 1 : tall;
    plan.bars.push({ x: leftEdge, y: yTop, w, h });
    if (qty > full) plan.cut.push({ x: leftEdge + maxLength - CUT_MARK, y: yTop, w: CUT_MARK, h });
  }
  for (const [row, { w, cut }] of rows) {
    plan.bars.push({ x: leftEdge, y: row, w, h: 1 });
    if (cut) plan.cut.push({ x: leftEdge + maxLength - CUT_MARK, y: row, w: CUT_MARK, h: 1 });
  }
  return plan;
}
