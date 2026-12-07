import type { HeatCell, HeatColumn, HeatGrid, HeatLevel } from "./types";

const MAX_COLUMNS = 1000;
const MAX_CELLS = 2000;
const MAX_LEVELS = 5;
const MAX_TEXT = 60;
const MAX_STATS = 6;

const num = (v: unknown, what: string): number => {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`heat: ${what} is not a number`);
  return v;
};
const positive = (v: unknown, what: string): number => {
  const n = num(v, what);
  if (!(n > 0)) throw new Error(`heat: ${what} must be positive`);
  return n;
};
const text = (v: unknown, what: string): string => {
  if (typeof v !== "string") throw new Error(`heat: ${what} is not text`);
  return v.trim().slice(0, MAX_TEXT);
};

function cells(v: unknown, what: string): HeatCell[] {
  if (!Array.isArray(v) || v.length > MAX_CELLS) throw new Error(`heat: ${what} is not a list of cells`);
  return v.map((c) => {
    if (!Array.isArray(c) || c.length !== 2) throw new Error(`heat: ${what} holds something that is not a cell`);
    const value = num(c[1], `${what} value`);
    if (value < 0) throw new Error(`heat: ${what} holds a negative value`);
    return [positive(c[0], `${what} price`), value] as const;
  });
}

function levels(v: unknown, what: string): HeatLevel[] {
  if (!Array.isArray(v)) throw new Error(`heat: ${what} is not a list`);
  return v.slice(0, MAX_LEVELS).map((l) => {
    const o = l as { price?: unknown; value?: unknown } | null;
    if (typeof o !== "object" || o === null) throw new Error(`heat: ${what} holds something that is not a level`);
    return { price: positive(o.price, `${what} price`), value: num(o.value, `${what} value`) };
  });
}

/** Reads a grid from JSON. Anything out of shape refuses the whole grid: half a map would be read as a whole one. */
export function parseHeat(json: unknown): HeatGrid {
  const o = json as Record<string, unknown> | null;
  if (typeof o !== "object" || o === null) throw new Error("heat: not an object");
  if (!Array.isArray(o.columns) || o.columns.length > MAX_COLUMNS) throw new Error("heat: columns is not a list");
  let previous = -Infinity;
  const columns: HeatColumn[] = o.columns.map((c: unknown) => {
    const col = c as Record<string, unknown> | null;
    if (typeof col !== "object" || col === null) throw new Error("heat: a column is not an object");
    const t = num(col.t, "column time");
    if (!(t > previous)) throw new Error("heat: columns are not in time order");
    previous = t;
    return { t, price: positive(col.price, "column price"), above: cells(col.above, "above"), below: cells(col.below, "below") };
  });
  const n = o.names as { above?: unknown; below?: unknown } | undefined | null;
  if (o.stats !== undefined && o.stats !== null && !Array.isArray(o.stats)) throw new Error("heat: stats is not a list");
  const stats = ((o.stats as unknown[] | undefined | null) ?? []).slice(0, MAX_STATS).map((x) => {
    const st = x as { name?: unknown; value?: unknown } | null;
    if (typeof st !== "object" || st === null) throw new Error("heat: a stat is not an object");
    return { name: text(st.name, "stat name"), value: text(st.value, "stat value") };
  });
  const s = o.strongest as { above?: unknown; below?: unknown } | undefined | null;
  return {
    label: text(o.label, "label"),
    unit: text(o.unit, "unit"),
    band: positive(o.band, "band"),
    columnMs: positive(o.columnMs, "columnMs"),
    columns,
    ...(s ? { strongest: { above: levels(s.above, "strongest above"), below: levels(s.below, "strongest below") } } : {}),
    ...(n ? { names: { above: text(n.above, "name above"), below: text(n.below, "name below") } } : {}),
    ...(o.asOf !== undefined && o.asOf !== null ? { asOf: positive(o.asOf, "asOf") } : {}),
    ...(stats.length > 0 ? { stats } : {}),
  };
}
