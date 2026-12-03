// Paints the volume profile under the candles, at the left edge, in neutral
// grey: the order book keeps the right edge and the colours.

import type { IPrimitivePaneRenderer, IPrimitivePaneView, ISeriesPrimitive, SeriesAttachedParameter, Time } from "lightweight-charts";
import type { VolumeBand } from "../volume";
import type { Rect } from "./liquidityPlan";
import { planProfile } from "./volumePlan";

type CanvasRenderingTarget2D = Parameters<IPrimitivePaneRenderer["draw"]>[0];

export const VOLUME_COLOR = "rgba(143, 154, 171, 0.2)";
export const VOLUME_CUT_COLOR = "rgba(143, 154, 171, 0.6)";
/** A full bar takes this share of the chart's width, and never more than the cap. */
const SHARE = 0.12;
const MAX_LENGTH = 150;

export interface VolumeShown {
  bands: readonly VolumeBand[];
  band: number;
  /** Quantity a full-length bar stands for. */
  full: number;
}

export class VolumeLayer implements ISeriesPrimitive<Time> {
  private host: SeriesAttachedParameter<Time> | undefined;
  private shown: VolumeShown | undefined;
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
  set(shown: VolumeShown | undefined): void {
    this.shown = shown;
    this.host?.requestUpdate();
  }

  private draw(target: CanvasRenderingTarget2D): void {
    const host = this.host;
    const shown = this.shown;
    const p0 = shown?.bands[0]?.[0];
    if (!host || !shown || p0 === undefined) return;
    // The price axis is linear, so two points give the whole mapping.
    const y0 = host.series.priceToCoordinate(p0);
    const y1 = host.series.priceToCoordinate(p0 + 1000);
    if (y0 === null || y1 === null) return;
    const yOf = (price: number) => y0 + ((price - p0) / 1000) * (y1 - y0);

    target.useBitmapCoordinateSpace(({ context: ctx, mediaSize, horizontalPixelRatio: hr, verticalPixelRatio: vr }) => {
      const fill = (rects: Rect[], color: string) => {
        ctx.fillStyle = color;
        for (const r of rects) {
          const x = Math.round(r.x * hr);
          const y = Math.round(r.y * vr);
          ctx.fillRect(x, y, Math.max(1, Math.round((r.x + r.w) * hr) - x), Math.max(1, Math.round((r.y + r.h) * vr) - y));
        }
      };
      const plan = planProfile(shown.bands, shown.band, shown.full, yOf, 0, Math.min(MAX_LENGTH, mediaSize.width * SHARE), mediaSize.height);
      fill(plan.bars, VOLUME_COLOR);
      fill(plan.cut, VOLUME_CUT_COLOR);
    });
  }
}
