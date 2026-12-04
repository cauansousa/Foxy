import { useEffect, useMemo, useState } from "react";
import { VolumePoller, type VolumeSnapshot, type VolumeWindowName } from "../volume";
import type { VolumeShown } from "./volumeLayer";

const IDLE: VolumeSnapshot = { status: "loading", data: null };

export interface VolumeState extends VolumeSnapshot {
  /** What the chart paints; undefined when off or the chosen window has nothing. */
  shown: VolumeShown | undefined;
}

/** The volume profile of the chosen window. While off, nothing is asked of the local server. */
export function useVolume(on: boolean, window: VolumeWindowName, full: number): VolumeState {
  const [snapshot, setSnapshot] = useState<VolumeSnapshot>(IDLE);
  useEffect(() => {
    if (!on) return;
    const poller = new VolumePoller({ onUpdate: setSnapshot });
    // Deferred, like the candle feed, so the development double-mount asks once.
    const timer = setTimeout(() => poller.start(), 0);
    return () => {
      clearTimeout(timer);
      poller.stop();
      setSnapshot(IDLE);
    };
  }, [on]);

  const data = on ? snapshot.data : null;
  const chosen = data?.[window];
  const shown = useMemo(() => (data && chosen && chosen.bands.length > 0 ? { bands: chosen.bands, band: data.band, full } : undefined), [data, chosen, full]);
  return { status: on ? snapshot.status : "loading", data, shown };
}
