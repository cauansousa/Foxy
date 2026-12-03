// Reads the `/volume` answer of the local server: traded quantity per price
// band, today (since 00:00 UTC) and the last 7 UTC days. Anything that is not
// the agreed shape is refused as a whole.

import type { VolumeBand, VolumeData, VolumeWindow } from "./types";

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const empty = (v: unknown): v is null | undefined | "" => v === null || v === undefined || v === "";

function object(json: unknown): Record<string, unknown> {
  if (typeof json !== "object" || json === null || Array.isArray(json)) throw new Error("not an object");
  return json as Record<string, unknown>;
}

const days = (v: unknown): string[] => (Array.isArray(v) ? v.filter((d): d is string => typeof d === "string").slice(0, 7) : []);

/** `today` (YYYY-MM-DD): given for the window of today, which has no list of its own and is approximate by construction. */
function window(raw: unknown, today?: string): VolumeWindow | null {
  if (raw === null || raw === undefined) return null;
  const w = object(raw);
  // A window with no data yet has no end; that is an answer, not a malformed one.
  const to = empty(w.to) ? null : w.to;
  if (!num(w.from) || (to !== null && (!num(to) || to < w.from))) throw new Error("malformed window range");
  if (!Array.isArray(w.bands)) throw new Error("missing bands");
  const bands: VolumeBand[] = [];
  for (const row of w.bands) {
    if (!Array.isArray(row) || !num(row[0]) || !num(row[1])) throw new Error("malformed band");
    if (row[1] < 0) throw new Error("negative quantity");
    if (row[1] > 0) bands.push([row[0], row[1]]);
  }
  bands.sort((a, b) => a[0] - b[0]);
  const total = num(w.total) && w.total >= 0 ? w.total : bands.reduce((sum, b) => sum + b[1], 0);
  return { from: w.from, to, total, bands, missing: days(w.missing), approx: today !== undefined ? [today] : days(w.approx) };
}

function utcDay(raw: unknown): string {
  const from = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>).from : undefined;
  return num(from) ? new Date(from).toISOString().slice(0, 10) : "";
}

export function parseVolume(json: unknown): VolumeData {
  const body = object(json);
  if (!num(body.band) || body.band <= 0) throw new Error("missing band width");
  if (!empty(body.t) && !num(body.t)) throw new Error("malformed time");
  return { band: body.band, t: num(body.t) ? body.t : null, stale: body.stale === true, day: window(body.day, utcDay(body.day)), week: window(body.week) };
}

/** Quantity traded in the band that holds `price`; 0 when nothing was traded there. */
export function volumeAt(window: VolumeWindow, band: number, price: number): { price: number; qty: number } {
  const start = Math.floor(price / band) * band;
  // Band starts are multiples of the width; compared with a tolerance because they travel as decimals.
  const hit = window.bands.find(([p]) => Math.abs(p - start) < band / 1000);
  return { price: start, qty: hit ? hit[1] : 0 };
}
