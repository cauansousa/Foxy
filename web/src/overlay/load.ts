// Finds the private overlay module, if this machine has one.
//
// Only the local dev server can load it: the glob sits behind
// `import.meta.env.DEV`, which a build replaces by `false`, and behind
// VITE_INDICATORS=1. A build that still reached the folder fails
// (build/indicatorGuard.ts). Without the folder the glob matches nothing and
// the screen says the indicator is not installed.

import type { OverlayModule } from "./contract";

export type Loader = () => Promise<unknown>;

/** The loaders the bundler found: none, or one for the module's entry file. */
export function privateLoaders(): Loader[] {
  if (!import.meta.env.DEV || import.meta.env.VITE_INDICATORS !== "1") return [];
  return Object.values(import.meta.glob("../../../indicators/src/web.ts"));
}

export type Loaded = { kind: "off" } | { kind: "missing" } | { kind: "broken" } | { kind: "ready"; module: OverlayModule };

function isModule(m: unknown): m is OverlayModule {
  const o = m as Partial<OverlayModule> | null;
  return typeof o === "object" && o !== null && typeof o.marker === "string" && o.marker !== "" && typeof o.compute === "function";
}

/** "off" = not asked for; "missing" = asked for, folder not there; "broken" = there, but not the agreed shape. */
export async function loadOverlay(enabled: boolean, loaders: Loader[]): Promise<Loaded> {
  if (!enabled) return { kind: "off" };
  const loader = loaders[0];
  if (!loader) return { kind: "missing" };
  try {
    const m = await loader();
    return isModule(m) ? { kind: "ready", module: { marker: m.marker, compute: m.compute } } : { kind: "broken" };
  } catch {
    return { kind: "broken" };
  }
}

/** On in the dev server with VITE_INDICATORS=1; never in a build. */
export const OVERLAY_ENABLED = import.meta.env.DEV && import.meta.env.VITE_INDICATORS === "1";
