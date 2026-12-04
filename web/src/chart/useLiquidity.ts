import { useEffect, useMemo, useState } from "react";
import { LiquidityPoller, type LiquiditySnapshot } from "../liquidity";
import { INTERVAL_MS, type Interval } from "../marketdata";
import type { LiquidityShown } from "./liquidityLayer";

const IDLE: LiquiditySnapshot = { status: "loading", data: null };

export interface LiquidityState extends LiquiditySnapshot {
  /** What the chart paints; undefined when off or nothing is loaded. */
  shown: LiquidityShown | undefined;
}

/**
 * The recorded book for the interval on screen. `on` = drawn on the chart; `needed` = something else reads it (the
 * overlay module). While neither, nothing is asked of the local server.
 */
export function useLiquidity(on: boolean, interval: Interval, floor: number, needed = false): LiquidityState {
  const [state, setState] = useState<{ key: string; value: LiquiditySnapshot }>({ key: "", value: IDLE });
  useEffect(() => {
    if (!on && !needed) return;
    const poller = new LiquidityPoller({ interval, intervalMs: INTERVAL_MS[interval], onUpdate: (value) => setState({ key: interval, value }) });
    // Deferred, like the candle feed, so the development double-mount asks once.
    const timer = setTimeout(() => poller.start(), 0);
    return () => {
      clearTimeout(timer);
      poller.stop();
    };
  }, [on || needed, interval]);

  const snapshot = (on || needed) && state.key === interval ? state.value : IDLE;
  const data = snapshot.data;
  const shown = useMemo(() => (on && data && (data.columns.length > 0 || data.now) ? { data, floor } : undefined), [on, data, floor]);
  return { ...snapshot, shown };
}
