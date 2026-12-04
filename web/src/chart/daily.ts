// When to ask the source for the daily candles again. Decided by the data
// (the newest candle the feed delivered), never by the machine's clock: a
// clock ten minutes fast would ask before the day really ended, get the same
// days back and then keep yesterday's figures for a whole day.

import { INTERVAL_MS, type Candle } from "../marketdata";

const DAY_MS = INTERVAL_MS["1d"];

/**
 * True when `daily` does not end with the day right before the day of the
 * newest candle, or was never loaded. Days start `dayCutUtcMs` after 00:00 UTC.
 */
export function dailyIsBehind(daily: readonly Candle[] | undefined, newestOpenTime: number | undefined, dayCutUtcMs = 0): boolean {
  if (daily === undefined) return true;
  if (newestOpenTime === undefined) return false;
  const previousDay = Math.floor((newestOpenTime - dayCutUtcMs) / DAY_MS) * DAY_MS + dayCutUtcMs - DAY_MS;
  const last = daily[daily.length - 1];
  return last === undefined || last.openTime < previousDay;
}

const HOUR_MS = INTERVAL_MS["1h"];

/**
 * True when `hourly` does not end with the hour right before the hour of the
 * newest candle, or was never loaded. Decided by the data, like the days.
 */
export function hoursAreBehind(hourly: readonly Candle[] | undefined, newestOpenTime: number | undefined): boolean {
  if (hourly === undefined) return true;
  if (newestOpenTime === undefined) return false;
  const previousHour = Math.floor(newestOpenTime / HOUR_MS) * HOUR_MS - HOUR_MS;
  const last = hourly[hourly.length - 1];
  return last === undefined || last.openTime < previousHour;
}
