// Daily candles for a day that does not start at 00:00 UTC, built from hourly
// ones. The source only publishes days cut at 00:00 UTC, so any other cut is
// put together here. Plain arithmetic on what the source delivered.

import { INTERVAL_MS, type Candle } from "./types";

const HOUR_MS = INTERVAL_MS["1h"];
const DAY_MS = INTERVAL_MS["1d"];
const HOURS = DAY_MS / HOUR_MS;
const VOLUME_DECIMALS = 8;

/** Decimal text → integer of 1e-8 units, so volumes add up exactly. */
function units(text: string): bigint {
  const negative = text.startsWith("-");
  const [whole = "0", frac = ""] = (negative ? text.slice(1) : text).split(".");
  const v = BigInt(whole || "0") * 10n ** BigInt(VOLUME_DECIMALS) + BigInt(frac.padEnd(VOLUME_DECIMALS, "0").slice(0, VOLUME_DECIMALS) || "0");
  return negative ? -v : v;
}

function decimal(v: bigint): string {
  const s = v.toString().padStart(VOLUME_DECIMALS + 1, "0");
  const frac = s.slice(-VOLUME_DECIMALS).replace(/0+$/, "");
  return frac ? `${s.slice(0, -VOLUME_DECIMALS)}.${frac}` : s.slice(0, -VOLUME_DECIMALS);
}

/**
 * Days that start `dayCutUtcMs` after 00:00 UTC, oldest first. A day is
 * returned only when all its 24 hourly candles are there and closed; a day
 * with an hour missing or still forming is left out, never estimated. Each
 * day opens at (multiple of 24h) + dayCutUtcMs.
 */
export function daysFromHours(hourly: readonly Candle[], dayCutUtcMs: number): Candle[] {
  const byDay = new Map<number, Map<number, Candle>>();
  for (const c of hourly) {
    if (!c.closed || c.interval !== "1h" || (c.openTime - dayCutUtcMs) % HOUR_MS !== 0) continue;
    const start = Math.floor((c.openTime - dayCutUtcMs) / DAY_MS) * DAY_MS + dayCutUtcMs;
    let hours = byDay.get(start);
    if (!hours) byDay.set(start, (hours = new Map()));
    hours.set(c.openTime, c);
  }
  const days: Candle[] = [];
  for (const start of [...byDay.keys()].sort((a, b) => a - b)) {
    const hours = byDay.get(start)!;
    if (hours.size !== HOURS) continue;
    const row = [...hours.values()].sort((a, b) => a.openTime - b.openTime);
    const first = row[0]!;
    let high = first.high;
    let low = first.low;
    let volume = 0n;
    for (const c of row) {
      if (Number(c.high) > Number(high)) high = c.high;
      if (Number(c.low) < Number(low)) low = c.low;
      volume += units(c.volume);
    }
    days.push({ source: first.source, symbol: first.symbol, interval: "1d", openTime: start, open: first.open, high, low, close: row[row.length - 1]!.close, volume: decimal(volume), closed: true });
  }
  return days;
}
