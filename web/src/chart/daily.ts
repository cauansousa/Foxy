// When to ask the source for the daily candles again. Decided by the data
// (the newest candle the feed delivered), never by the machine's clock: a
// clock ten minutes fast would ask before the day really ended, get the same
// days back and then keep yesterday's figures for a whole day.

import { INTERVAL_MS, type Candle } from "../marketdata";

const DAY_MS = INTERVAL_MS["1d"];

/**
 * True when `daily` does not end with the day right before the day of the
 * newest candle (days cut at 00:00 UTC), or was never loaded.
 */
export function dailyIsBehind(daily: readonly Candle[] | undefined, newestOpenTime: number | undefined): boolean {
  if (daily === undefined) return true;
  if (newestOpenTime === undefined) return false;
  const previousDay = Math.floor(newestOpenTime / DAY_MS) * DAY_MS - DAY_MS;
  const last = daily[daily.length - 1];
  return last === undefined || last.openTime < previousDay;
}
