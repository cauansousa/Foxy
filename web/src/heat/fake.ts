// An invented grid, to build and test the page without any real data or
// method: zones are born at random, stay while the price does not reach them
// and end in the column where it does. The numbers mean nothing.

import type { HeatCell, HeatColumn, HeatGrid, HeatLevel, HeatWindow } from "./types";

export const FAKE_HEAT_LABEL = "inventado · só para testar a tela";
const SPEC: Record<HeatWindow, { columnMs: number; columns: number }> = {
  "24h": { columnMs: 5 * 60_000, columns: 288 },
  "3d": { columnMs: 15 * 60_000, columns: 288 },
  "7d": { columnMs: 30 * 60_000, columns: 336 },
};

function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same grid for the same window and the same `now` (rounded down to a column). */
export function fakeHeat(window: HeatWindow, now: number, seed = 7): HeatGrid {
  const { columnMs, columns: count } = SPEC[window];
  const band = 50;
  const end = Math.floor(now / columnMs) * columnMs;
  // Seeded by the window only, so a reload a few minutes later shows the same shapes shifted, not a new map.
  const rnd = random(seed + count + columnMs / 60_000);
  let price = 50_000;
  const zones = new Map<number, number>();
  const columns: HeatColumn[] = [];
  for (let i = 0; i < count; i++) {
    const before = price;
    price = Math.max(30_000, price + (rnd() - 0.5) * 240 * Math.sqrt(columnMs / 300_000));
    // The price swept everything between where it was and where it is.
    const [lo, hi] = before < price ? [before, price] : [price, before];
    for (const key of [...zones.keys()]) if ((key + 1) * band > lo && key * band < hi) zones.delete(key);
    for (let n = 0; n < 3; n++) {
      if (rnd() < 0.5) continue;
      const far = (0.004 + rnd() * 0.05) * price * (rnd() < 0.5 ? 1 : -1);
      const key = Math.floor((price + far) / band);
      zones.set(key, (zones.get(key) ?? 0) + Math.round(1 + rnd() ** 3 * 60));
    }
    const above: HeatCell[] = [];
    const below: HeatCell[] = [];
    for (const [key, value] of [...zones].sort((a, b) => a[0] - b[0])) (key * band >= price ? above : below).push([key * band, value]);
    columns.push({ t: end - (count - i) * columnMs, price: Math.round(price * 10) / 10, above, below });
  }
  const last = columns[columns.length - 1]!;
  const top = (side: readonly HeatCell[]): HeatLevel[] =>
    [...side]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([p, value]) => ({ price: p, value }))
      .sort((a, b) => Math.abs(a.price - last.price) - Math.abs(b.price - last.price));
  return { label: FAKE_HEAT_LABEL, unit: "unidades inventadas", band, columnMs, columns, asOf: end, strongest: { above: top(last.above), below: top(last.below) }, names: { above: "inventado acima", below: "inventado abaixo" }, stats: [{ name: "origem", value: "números sorteados" }] };
}
