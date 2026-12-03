// Paints the recorded order book under the candles: a thin stroke for every
// price band that holds at least the floor during a candle (a wall that stays
// becomes one continuous line) and, at the right edge, the book as it rests now.

import type { IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesPrimitive, SeriesAttachedParameter, Time, UTCTimestamp } from "lightweight-charts";
import { HEAT_LEVELS, type LiquidityData } from "../liquidity";
import { planHeat, planNow, type Rect } from "./liquidityPlan";
import { toChartTime } from "./time";

type CanvasRenderingTarget2D = Parameters<IPrimitivePaneRenderer["draw"]>[0];

const EDGE = "rgba(143, 154, 171, 0.16)";
const BID = "rgba(46, 189, 133, 0.45)";
const ASK = "rgba(255, 107, 129, 0.45)";
const NOW_MAX_LENGTH = 110;

/** Same colours as the bars of the present book: green for resting buy orders, red for resting sell orders; stronger = more quantity. Never opaque. */
const ramp = (rgb: string): readonly string[] => Array.from({ length: HEAT_LEVELS }, (_, i) => `rgba(${rgb}, ${(0.3 + (0.55 * i) / (HEAT_LEVELS - 1)).toFixed(2)})`);
export const BID_COLORS = ramp("46, 189, 133");
export const ASK_COLORS = ramp("255, 107, 129");

export interface LiquidityShown {
  data: LiquidityData;
  /** Quantity (base asset per band) from which a band is painted at all. */
  floor: number;
}

export class LiquidityLayer implements ISeriesPrimitive<Time> {
  private host: SeriesAttachedParameter<Time> | undefined;
  private shown: LiquidityShown | undefined;
  private readonly view: IPrimitivePaneView = {
    zOrder: () => "bottom",
    renderer: (): IPrimitivePaneRenderer | null => (this.shown && this.host ? { draw: (target) => this.draw(target) } : null),
  };

  attached(param: SeriesAttachedParameter<Time>): void {
    this.host = param;
  }

  detached(): void {
    this.host = undefined;
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return [this.view];
  }

  /** undefined = draw nothing. */
  set(shown: LiquidityShown | undefined): void {
    this.shown = shown;
    this.host?.requestUpdate();
  }

  private draw(target: CanvasRenderingTarget2D): void {
    const host = this.host;
    const shown = this.shown;
    if (!host || !shown) return;
    const { data, floor } = shown;
    const timeScale = host.chart.timeScale();
    // The price axis is linear, so two points give the whole mapping without asking the chart per band.
    const p0 = data.columns[0]?.from ?? data.now?.from;
    if (p0 === undefined) return;
    const y0 = host.series.priceToCoordinate(p0);
    const y1 = host.series.priceToCoordinate(p0 + 1000);
    if (y0 === null || y1 === null) return;
    const yOf = (price: number) => y0 + ((price - p0) / 1000) * (y1 - y0);
    const xOf = (openTime: number) => timeScale.timeToCoordinate(toChartTime(openTime) as UTCTimestamp);

    target.useBitmapCoordinateSpace(({ context: ctx, mediaSize, horizontalPixelRatio: hr, verticalPixelRatio: vr }) => {
      const fill = (rects: Rect[], color: string) => {
        if (rects.length === 0) return;
        ctx.fillStyle = color;
        for (const r of rects) {
          const x = Math.round(r.x * hr);
          const y = Math.round(r.y * vr);
          ctx.fillRect(x, y, Math.max(1, Math.round((r.x + r.w) * hr) - x), Math.max(1, Math.round((r.y + r.h) * vr) - y));
        }
      };
      const plan = planHeat(data.columns, data.band, floor, xOf, yOf, timeScale.options().barSpacing, mediaSize.width);
      fill(plan.edges, EDGE);
      plan.bids.forEach((rects, i) => fill(rects, BID_COLORS[i]!));
      plan.asks.forEach((rects, i) => fill(rects, ASK_COLORS[i]!));
      if (data.now) {
        const now = planNow(data.now, data.band, floor, yOf, mediaSize.width, NOW_MAX_LENGTH);
        fill(now.bids, BID);
        fill(now.asks, ASK);
      }
    });
  }
}
