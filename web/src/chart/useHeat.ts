import { useEffect, useState } from "react";
import { fakeHeat, parseHeat, type HeatGrid, type HeatWindow } from "../heat";

/** Where the grid comes from: files on this machine through the dev server, or invented numbers to try the page. */
export type HeatSource = "files" | "fake";

export const HEAT_POLL_MS = 60_000;

/**
 * Which source this page uses, or undefined for none (the view is then not offered at all).
 * Invented data only when the address asks for it by name; files only on the dev server with VITE_HEAT=1.
 */
export function heatSource(search: string, dev: boolean, flag: string | undefined): HeatSource | undefined {
  if (!dev) return undefined;
  if (new URLSearchParams(search).get("mapa") === "inventado") return "fake";
  return flag === "1" ? "files" : undefined;
}

export interface HeatState {
  status: "loading" | "ok" | "unavailable";
  grid: HeatGrid | undefined;
}

export function useHeat(source: HeatSource, window: HeatWindow): HeatState {
  const [state, setState] = useState<HeatState>({ status: "loading", grid: undefined });
  useEffect(() => {
    let live = true;
    setState({ status: "loading", grid: undefined });
    const load = () => {
      if (source === "fake") return setState({ status: "ok", grid: fakeHeat(window, Date.now()) });
      fetch(`/mapa-dados/${window}.json`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then(parseHeat)
        .then(
          (grid) => live && setState({ status: "ok", grid }),
          // What was already shown stays, marked as not updated.
          () => live && setState((s) => ({ status: "unavailable", grid: s.grid })),
        );
    };
    // Deferred, like the feed, so the development double-mount asks once.
    const first = setTimeout(load, 0);
    const id = setInterval(load, HEAT_POLL_MS);
    return () => {
      live = false;
      clearTimeout(first);
      clearInterval(id);
    };
  }, [source, window]);
  return state;
}
