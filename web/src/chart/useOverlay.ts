import { useEffect, useMemo, useState } from "react";
import type { Candle, Interval } from "../marketdata";
import { drawKey, loadOverlay, OVERLAY_ENABLED, privateLoaders, runOverlay, type Loaded, type OverlayView } from "../overlay";

const NO_DAYS: readonly Candle[] = [];

export interface OverlayState {
  /** Whether the private module is there. "loading" only for the moment the dev server takes to hand it over. */
  module: Loaded["kind"] | "loading";
  /** What it says about the current series; undefined while there is no module. */
  view: OverlayView | undefined;
  drawKey: string;
}

interface Input {
  candles: readonly Candle[];
  daily: readonly Candle[] | undefined;
  interval: Interval;
  tickSize: string | undefined;
}

/** Loads the private overlay module once (dev server only) and recomputes it whenever the series changes. */
export function useOverlay({ candles, daily = NO_DAYS, interval, tickSize }: Input): OverlayState {
  const [loaded, setLoaded] = useState<Loaded>();
  useEffect(() => {
    let live = true;
    void loadOverlay(OVERLAY_ENABLED, privateLoaders()).then((l) => live && setLoaded(l));
    return () => {
      live = false;
    };
  }, []);

  const module = loaded?.kind === "ready" ? loaded.module : undefined;
  // The whole series every time: the module keeps no state, so a page open for hours and a fresh one agree.
  const view = useMemo(() => (module ? runOverlay(module, { candles, daily, interval, tickSize }) : undefined), [module, candles, daily, interval, tickSize]);
  return { module: loaded?.kind ?? "loading", view, drawKey: view ? drawKey(view) : "" };
}
