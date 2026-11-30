// Leaving a position without the operator (Exchange.requestExit / fillExit /
// forceExit): the timeline of a request and the inputs of the form.

import { EXIT_DELAY_SECONDS, EXIT_REQUEST_LIFETIME_SECONDS, FORCED_EXIT_DELAY_SECONDS } from "@shared";

/**
 * - waiting:   filed, nothing can happen yet
 * - takeable:  any account may take the position over (fillExit)
 * - forceable: the trader may also close against an account on the other side (forceExit)
 * - expired:   the request ran out; a new one is needed
 */
export type ExitPhase = "waiting" | "takeable" | "forceable" | "expired";

export interface ExitTimeline {
  phase: ExitPhase;
  takeableAt: bigint;
  forceableAt: bigint;
  /** Last second at which the request can still be used. */
  expiresAt: bigint;
}

/** Where a request filed at `requestedAt` stands at `now` (both unix seconds), by the contract's rules. */
export function exitTimeline(requestedAt: bigint, now: bigint): ExitTimeline {
  const takeableAt = requestedAt + EXIT_DELAY_SECONDS;
  const forceableAt = requestedAt + FORCED_EXIT_DELAY_SECONDS;
  const expiresAt = requestedAt + EXIT_REQUEST_LIFETIME_SECONDS;
  const phase: ExitPhase = now > expiresAt ? "expired" : now >= forceableAt ? "forceable" : now >= takeableAt ? "takeable" : "waiting";
  return { phase, takeableAt, forceableAt, expiresAt };
}

/** "2 d 3 h", "3 h 12 min", "9 min 20 s", "45 s"; "agora" for zero or less. */
export function formatCountdown(seconds: bigint): string {
  if (seconds <= 0n) return "agora";
  const d = seconds / 86_400n;
  const h = (seconds % 86_400n) / 3_600n;
  const m = (seconds % 3_600n) / 60n;
  const s = seconds % 60n;
  if (d > 0n) return h > 0n ? `${d} d ${h} h` : `${d} d`;
  if (h > 0n) return m > 0n ? `${h} h ${m} min` : `${h} h`;
  if (m > 0n) return s > 0n ? `${m} min ${s} s` : `${m} min`;
  return `${s} s`;
}

export type SlippageInput = { ok: true; bps: number } | { ok: false; error: string };

/**
 * The discount against the index a trader offers to whoever takes the position,
 * typed as a percentage ("0", "0,5", "1.25"); at most `maxBps` (the fill price band),
 * in whole basis points.
 */
export function parseSlippagePercent(input: string, maxBps: bigint): SlippageInput {
  const text = input.trim().replace(",", ".");
  if (text === "") return { ok: false, error: "Informe o desconto (0 para nenhum)." };
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return { ok: false, error: "Use um percentual com até duas casas, por exemplo 0,5." };
  const [whole, fraction = ""] = text.split(".");
  const bps = BigInt(whole!) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (bps > maxBps) return { ok: false, error: `O desconto máximo é ${formatBpsPercent(maxBps)}%.` };
  return { ok: true, bps: Number(bps) };
}

/** 150 -> "1,5"; 500 -> "5"; 25 -> "0,25". */
export function formatBpsPercent(bps: bigint | number): string {
  const value = BigInt(bps);
  const fraction = (value % 100n).toString().padStart(2, "0").replace(/0+$/, "");
  return fraction ? `${value / 100n},${fraction}` : `${value / 100n}`;
}

/** True if a position of signed size `other` is on the opposite side of one of signed size `mine`. */
export function isOppositeSide(mine: bigint, other: bigint): boolean {
  return mine !== 0n && other !== 0n && mine > 0n !== other > 0n;
}
