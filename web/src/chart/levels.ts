// Text of the levels panel. The levels arrive chosen, joined, ordered and
// measured (see overlay/contract.ts); here they only become text.

import type { OverlayLevel } from "../overlay";

const num = (v: number, digits: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Every name of the level, in the order given, none stressed and none counted. */
export function levelNames(level: OverlayLevel): string {
  return level.names.join(" · ");
}

/** "1,23%": the sign is the side of the list the level is in. */
export function levelPct(level: OverlayLevel): string {
  return `${num(level.distancePct, 2)}%`;
}

/** Distance in average daily ranges, "0,45"; a dash when it was not measured. */
export function levelDays(level: OverlayLevel): string {
  return level.distanceDays === null ? "–" : num(level.distanceDays, 2);
}
