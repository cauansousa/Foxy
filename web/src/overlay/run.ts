// Calls the overlay module and decides what the screen may show. The module is
// not trusted to follow the contract: anything outside it is dropped here, so
// a mistake there cannot draw a fixed mark on a candle that is still moving,
// or a phrase about one.

import { INTERVAL_MS, missingOpenTimes, type Candle, type Interval } from "../marketdata";
import type { OverlayLine, OverlayMark, OverlayModule, OverlayPhrase, OverlaySide } from "./contract";

/** 00:00 UTC. A parameter of the calculation, written on the screen next to the levels. */
export const DAY_CUT_UTC_MS = 0;

const MAX_LINES = 100;
const MAX_NOTICES = 10;
const MAX_PHRASES = 20;
const MAX_TEXT = 300;

export interface OverlayShown {
  lines: OverlayLine[];
  marks: OverlayMark[];
  phrases: OverlayPhrase[];
  notices: string[];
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
}

const SIDES: readonly OverlaySide[] = ["up", "down", "none"];
const side = (v: unknown): OverlaySide => (SIDES.includes(v as OverlaySide) ? (v as OverlaySide) : "none");
const text = (v: unknown): string | undefined => (typeof v === "string" && v.trim() !== "" ? v.slice(0, MAX_TEXT) : undefined);
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => typeof x === "object" && x !== null) : []);
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap((x) => text(x) ?? []).slice(0, MAX_NOTICES) : []);

/** True when every candle but the last is closed and no open time is missing. */
export function isUsable(candles: readonly Candle[], intervalMs: number): boolean {
  for (let i = 0; i < candles.length - 1; i++) if (!candles[i]!.closed) return false;
  return missingOpenTimes(candles, intervalMs).length === 0;
}

export function runOverlay(module: OverlayModule, input: RunInput): OverlayView {
  const { candles, daily, interval, tickSize } = input;
  if (candles.length === 0 || tickSize === undefined) return { kind: "waiting" };
  if (!isUsable(candles, INTERVAL_MS[interval])) return { kind: "incomplete" };

  let out: Record<string, unknown>;
  try {
    const raw: unknown = module.compute({ candles, daily, interval, tickSize, dayCutUtcMs: DAY_CUT_UTC_MS });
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
  for (const p of list(out.phrases)) {
    const candle = typeof p.openTime === "number" ? byTime.get(p.openTime) : undefined;
    const body = text(p.text);
    // Phrases only describe closed candles.
    if (!candle || !candle.closed || body === undefined) continue;
    phrases.push({ openTime: candle.openTime, text: body });
    if (phrases.length === MAX_PHRASES) break;
  }

  return { kind: "ok", lines, marks, phrases, notices };
}

/** Changes only when what is drawn changes, so the chart is not redrawn on every tick. */
export function drawKey(view: OverlayView): string {
  return view.kind === "ok" ? JSON.stringify([view.lines, view.marks]) : "";
}
