// Calls the overlay module and decides what the screen may show. The module is
// not trusted to follow the contract: anything outside it is dropped here, so
// a mistake there cannot draw a fixed mark on a candle that is still moving,
// or a phrase about one.

import { INTERVAL_MS, missingOpenTimes, type Candle, type Interval } from "../marketdata";
import type { OverlayBook, OverlayLevel, OverlayLevels, OverlayLine, OverlayMark, OverlayModule, OverlayPhrase, OverlaySide } from "./contract";

/** 03:00 UTC = midnight in São Paulo (D55). A parameter of the calculation, written on the screen next to the daily figures. */
export const DAY_CUT_UTC_MS = 3 * 60 * 60_000;

const MAX_LINES = 100;
const MAX_NOTICES = 10;
const MAX_PHRASES = 20;
const MAX_TEXT = 300;
const MAX_BLOCK_TITLE = 40;
export const MAX_LEVELS_PER_SIDE = 4;
const MAX_LEVEL_NAMES = 8;

export interface OverlayShown {
  lines: OverlayLine[];
  marks: OverlayMark[];
  phrases: OverlayPhrase[];
  notices: string[];
  /** Undefined when the module sent none that can be shown. */
  levels: OverlayLevels | undefined;
}

export type OverlayView =
  /** Nothing to compute on yet (no candles, or the tick size is still loading). */
  | { kind: "waiting" }
  /** The series has a hole or an unfinished candle in the middle: nothing is computed until it is filled. */
  | { kind: "incomplete" }
  /** Not enough history. */
  | ({ kind: "warming" } & Pick<OverlayShown, "notices">)
  /** The module threw or answered something that is not the contract. */
  | { kind: "failed" }
  | ({ kind: "ok" } & OverlayShown);

export interface RunInput {
  candles: readonly Candle[];
  daily: readonly Candle[];
  interval: Interval;
  tickSize: string | undefined;
  hourly?: readonly Candle[];
  book?: OverlayBook;
}

const SIDES: readonly OverlaySide[] = ["up", "down", "none"];
const side = (v: unknown): OverlaySide => (SIDES.includes(v as OverlaySide) ? (v as OverlaySide) : "none");
const text = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.slice(0, MAX_TEXT) : undefined);
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => typeof x === "object" && x !== null) : []);
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap((x) => text(x) ?? []).slice(0, MAX_NOTICES) : []);

const positive = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;
const distance = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

function level(raw: Record<string, unknown>): OverlayLevel | undefined {
  const names = Array.isArray(raw.names) ? raw.names.flatMap((n) => text(n) ?? []).slice(0, MAX_LEVEL_NAMES) : [];
  if (!positive(raw.price) || names.length === 0 || !distance(raw.distancePct)) return undefined;
  return { price: raw.price, names, distancePct: raw.distancePct, distanceDays: distance(raw.distanceDays) ? raw.distanceDays : null };
}

/**
 * Reads the levels as sent, in the order sent. Nothing is chosen, joined, sorted or measured here: an item that is
 * not the contract is dropped, and so is anything past the fourth of a side.
 */
export function readLevels(raw: unknown): OverlayLevels | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const above: OverlayLevel[] = [];
  const below: OverlayLevel[] = [];
  const out: OverlayLevels = { above, below };
  const add = (to: OverlayLevel[], item: Record<string, unknown>) => {
    const l = level(item);
    if (l && to.length < MAX_LEVELS_PER_SIDE) to.push(l);
  };
  if (Array.isArray(raw)) {
    for (const item of list(raw)) {
      if (item.side !== "above" && item.side !== "below") continue;
      add(item.side === "above" ? above : below, item);
      if (out.openTime === undefined && typeof item.openTime === "number" && Number.isFinite(item.openTime)) out.openTime = item.openTime;
    }
  } else {
    const o = raw as Record<string, unknown>;
    for (const item of list(o.above)) add(above, item);
    for (const item of list(o.below)) add(below, item);
    if (typeof o.openTime === "number" && Number.isFinite(o.openTime)) out.openTime = o.openTime;
    if (positive(o.price)) out.price = o.price;
    if (positive(o.dayRange)) out.dayRange = o.dayRange;
  }
  return above.length + below.length > 0 ? out : undefined;
}

/** True when every candle but the last is closed and no open time is missing. */
export function isUsable(candles: readonly Candle[], intervalMs: number): boolean {
  for (let i = 0; i < candles.length - 1; i++) if (!candles[i]!.closed) return false;
  return missingOpenTimes(candles, intervalMs).length === 0;
}

export function runOverlay(module: OverlayModule, input: RunInput): OverlayView {
  const { candles, daily, interval, tickSize, hourly, book } = input;
  if (candles.length === 0 || tickSize === undefined) return { kind: "waiting" };
  if (!isUsable(candles, INTERVAL_MS[interval])) return { kind: "incomplete" };

  let out: Record<string, unknown>;
  try {
    const raw: unknown = module.compute({ candles, daily, interval, tickSize, dayCutUtcMs: DAY_CUT_UTC_MS, ...(hourly && { hourly }), ...(book && { book }) });
    if (typeof raw !== "object" || raw === null) return { kind: "failed" };
    out = raw as Record<string, unknown>;
  } catch {
    return { kind: "failed" };
  }

  const notices = texts(out.notices);
  if (out.status === "incomplete") return { kind: "incomplete" };
  if (out.status === "warming") return { kind: "warming", notices };
  if (out.status !== "ok") return { kind: "failed" };

  const byTime = new Map(candles.map((c) => [c.openTime, c]));
  const last = candles[candles.length - 1]!;

  const lines: OverlayLine[] = [];
  for (const l of list(out.lines)) {
    const label = text(l.label);
    const to = l.to === null ? null : l.to;
    if (typeof l.price !== "number" || !Number.isFinite(l.price) || label === undefined) continue;
    if (typeof l.from !== "number" || (to !== null && typeof to !== "number")) continue;
    // Only what applies to the present candle is drawn.
    if (l.from > last.openTime || (to !== null && to <= last.openTime)) continue;
    lines.push({ price: l.price, label, from: l.from, to, side: side(l.side) });
    if (lines.length === MAX_LINES) break;
  }

  const marks: OverlayMark[] = [];
  for (const m of list(out.marks)) {
    const candle = typeof m.openTime === "number" ? byTime.get(m.openTime) : undefined;
    const label = text(m.label);
    if (!candle || label === undefined) continue;
    // A candle that is still forming can only carry a provisional mark; a closed one only a fixed mark.
    marks.push({ openTime: candle.openTime, side: side(m.side), label, provisional: !candle.closed });
  }
  marks.sort((a, b) => a.openTime - b.openTime);

  const phrases: OverlayPhrase[] = [];
  const blocks = new Set<string>();
  for (const p of list(out.phrases)) {
    const candle = typeof p.openTime === "number" ? byTime.get(p.openTime) : undefined;
    const body = text(p.text);
    // Phrases only describe closed candles.
    if (!candle || !candle.closed || body === undefined) continue;
    const block = text(p.block)?.trim().slice(0, MAX_BLOCK_TITLE);
    if (block !== undefined) {
      // One line per block.
      if (blocks.has(block)) continue;
      blocks.add(block);
    }
    phrases.push({ openTime: candle.openTime, text: body, ...(block !== undefined && { block }) });
    if (phrases.length === MAX_PHRASES) break;
  }

  return { kind: "ok", lines, marks, phrases, notices, levels: readLevels(out.levels) };
}

/** Changes only when what is drawn changes, so the chart is not redrawn on every tick. */
export function drawKey(view: OverlayView): string {
  return view.kind === "ok" ? JSON.stringify([view.lines, view.marks]) : "";
}
