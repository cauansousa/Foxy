// Binance spot public market data: no key, no account. This is the only file
// that knows Binance's wire format.

import { INTERVAL_MS, type Candle, type InstrumentMeta, type Interval } from "./types";
import { daysFromHours } from "./days";

export const SOURCE = "binance-spot" as const;

// Market-data-only hosts (documented by Binance for public data).
const REST_BASE = "https://data-api.binance.vision";
const WS_BASE = "wss://data-stream.binance.vision";

/** Most candles Binance returns in one klines call. */
export const MAX_KLINES = 1000;

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Local time (epoch ms) before which this host must not be asked again. */
    readonly retryAt?: number,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** HTTP 429: over the rate limit. */
export const RATE_LIMIT_PAUSE_MS = 2 * 60_000;
/** HTTP 418 (IP banned) or 403 (blocked): first pause; doubles each time it happens again. */
export const BAN_PAUSE_MS = 10 * 60_000;
export const BAN_PAUSE_MAX_MS = 6 * 60 * 60_000;

// One pause for the whole host, shared by every feed and every request on the
// page: Binance escalates the ban for an IP that keeps asking after a 429.
const gate = { pausedUntil: 0, status: 0, bans: 0 };

/** Tests only. */
export function resetRestGate(): void {
  gate.pausedUntil = gate.status = gate.bans = 0;
}

function pauseAfter(status: number, retryAfterSeconds: number | undefined, now: number): number | undefined {
  if (status !== 429 && status !== 418 && status !== 403) return undefined;
  let pause: number;
  if (status === 429) {
    pause = RATE_LIMIT_PAUSE_MS;
  } else {
    pause = Math.min(BAN_PAUSE_MAX_MS, BAN_PAUSE_MS * 2 ** gate.bans);
    gate.bans++;
  }
  // The server's own figure wins when it is longer (the header is often hidden from browsers).
  if (retryAfterSeconds !== undefined) pause = Math.max(pause, retryAfterSeconds * 1000);
  gate.status = status;
  gate.pausedUntil = Math.max(gate.pausedUntil, now + pause);
  return gate.pausedUntil;
}

const DECIMAL = /^\d+(\.\d+)?$/;

/** "59365.64000000" → "59365.64". Rejects anything that is not a plain non-negative decimal. */
export function normalizeDecimal(value: unknown): string {
  if (typeof value !== "string" || !DECIMAL.test(value)) throw new Error(`not a decimal: ${JSON.stringify(value)}`);
  if (!value.includes(".")) return value;
  return value.replace(/0+$/, "").replace(/\.$/, "");
}

function openTimeOf(value: unknown, interval: Interval): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value % INTERVAL_MS[interval] !== 0) {
    throw new Error(`bad open time for ${interval}: ${JSON.stringify(value)}`);
  }
  return value;
}

export interface KlinesQuery {
  symbol: string;
  interval: Interval;
  /** 1..MAX_KLINES. */
  limit: number;
  /** Return candles opening at or after this time (epoch ms). Omitted = the most recent `limit`. */
  startTime?: number;
}

export function klinesUrl(q: KlinesQuery): string {
  const params = new URLSearchParams({ symbol: q.symbol, interval: q.interval, limit: String(q.limit) });
  if (q.startTime !== undefined) params.set("startTime", String(q.startTime));
  return `${REST_BASE}/api/v3/klines?${params}`;
}

export function streamUrl(symbol: string, interval: Interval): string {
  return `${WS_BASE}/ws/${symbol.toLowerCase()}@kline_${interval}`;
}

/**
 * One row of GET /api/v3/klines:
 * [openTime, open, high, low, close, volume, closeTime, ...].
 * REST has no "closed" flag; the caller says whether the candle is closed.
 */
export function parseRestKline(row: unknown, symbol: string, interval: Interval, closed: boolean): Candle {
  if (!Array.isArray(row) || row.length < 7) throw new Error("malformed kline row");
  const openTime = openTimeOf(row[0], interval);
  if (row[6] !== openTime + INTERVAL_MS[interval] - 1) throw new Error("kline close time does not match its interval");
  return {
    source: SOURCE,
    symbol,
    interval,
    openTime,
    open: normalizeDecimal(row[1]),
    high: normalizeDecimal(row[2]),
    low: normalizeDecimal(row[3]),
    close: normalizeDecimal(row[4]),
    volume: normalizeDecimal(row[5]),
    closed,
  };
}

/**
 * A kline stream message. Returns null for anything that is not a kline of
 * the expected symbol and interval; throws when a kline is malformed.
 */
export function parseStreamKline(text: string, symbol: string, interval: Interval): Candle | null {
  let msg: unknown;
  try {
    msg = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof msg !== "object" || msg === null || (msg as { e?: unknown }).e !== "kline") return null;
  const k = (msg as { k?: Record<string, unknown> }).k;
  if (typeof k !== "object" || k === null) throw new Error("kline message without k");
  if (k.s !== symbol || k.i !== interval) return null;
  if (typeof k.x !== "boolean") throw new Error("kline message without closed flag");
  return {
    source: SOURCE,
    symbol,
    interval,
    openTime: openTimeOf(k.t, interval),
    open: normalizeDecimal(k.o),
    high: normalizeDecimal(k.h),
    low: normalizeDecimal(k.l),
    close: normalizeDecimal(k.c),
    volume: normalizeDecimal(k.v),
    closed: k.x,
  };
}

type FetchLike = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; headers?: { get(name: string): string | null } }>;

async function getJson(url: string, fetchImpl: FetchLike, now: () => number): Promise<unknown> {
  if (now() < gate.pausedUntil) {
    // No request is made while the host is paused.
    throw new HttpError(gate.status, `Binance em pausa após HTTP ${gate.status}`, gate.pausedUntil);
  }
  const res = await fetchImpl(url);
  if (!res.ok) {
    const header = Number(res.headers?.get("retry-after"));
    const retryAfter = Number.isFinite(header) && header > 0 ? header : undefined;
    throw new HttpError(res.status, `Binance respondeu HTTP ${res.status}`, pauseAfter(res.status, retryAfter, now()));
  }
  gate.bans = 0;
  return res.json();
}

/**
 * Candles in ascending order. One HTTP request.
 *
 * Binance always ends the answer with the candle in progress, so the last row
 * is reported as forming and every row before it as closed. This does not
 * depend on the local clock. In the instant after a close, before the next
 * candle has its first trade, the last row is really a closed candle: it is
 * still reported as forming, and the stream (or the next request) closes it.
 * Callers must ask for a range that reaches the present, i.e. not let `limit`
 * cut the answer short.
 */
export async function fetchKlines(q: KlinesQuery, fetchImpl: FetchLike = fetch, now: () => number = Date.now): Promise<Candle[]> {
  const body = await getJson(klinesUrl(q), fetchImpl, now);
  if (!Array.isArray(body)) throw new Error("unexpected klines response");
  return body.map((row, i) => parseRestKline(row, q.symbol, q.interval, i < body.length - 1));
}

export async function fetchInstrumentMeta(symbol: string, fetchImpl: FetchLike = fetch, now: () => number = Date.now): Promise<InstrumentMeta> {
  const body = (await getJson(`${REST_BASE}/api/v3/exchangeInfo?symbol=${encodeURIComponent(symbol)}`, fetchImpl, now)) as {
    symbols?: { symbol?: unknown; filters?: { filterType?: unknown; tickSize?: unknown }[] }[];
  };
  const info = body.symbols?.find((s) => s.symbol === symbol);
  const filter = info?.filters?.find((f) => f.filterType === "PRICE_FILTER");
  if (!filter) throw new Error(`no price filter for ${symbol}`);
  return { source: SOURCE, symbol, tickSize: normalizeDecimal(filter.tickSize) };
}

/**
 * The last `days` complete days, oldest first, each starting `dayCutUtcMs`
 * after 00:00 UTC. With a cut of 0 these are the source's own daily candles;
 * with any other cut they are put together from hourly candles (see days.ts).
 * One HTTP request either way.
 */
export async function fetchCompleteDays(symbol: string, days: number, dayCutUtcMs = 0, fetchImpl: FetchLike = fetch, now: () => number = Date.now): Promise<Candle[]> {
  if (dayCutUtcMs === 0) {
    const candles = await fetchKlines({ symbol, interval: "1d", limit: days + 1 }, fetchImpl, now);
    return candles.filter((c) => c.closed).slice(-days);
  }
  // The day in progress holds up to 24 rows (the forming hour included); the rest are whole days.
  const limit = (days + 1) * 24;
  if (limit > MAX_KLINES) throw new Error(`at most ${Math.floor(MAX_KLINES / 24) - 1} days with a cut other than 00:00 UTC`);
  const hourly = await fetchKlines({ symbol, interval: "1h", limit }, fetchImpl, now);
  return daysFromHours(hourly, dayCutUtcMs).slice(-days);
}

/** The last closed 1-hour candles, oldest first; at most `hours` of them. One HTTP request. */
export async function fetchClosedHours(symbol: string, hours: number, fetchImpl: FetchLike = fetch, now: () => number = Date.now): Promise<Candle[]> {
  if (hours + 1 > MAX_KLINES) throw new Error(`at most ${MAX_KLINES - 1} hours in one request`);
  const hourly = await fetchKlines({ symbol, interval: "1h", limit: hours + 1 }, fetchImpl, now);
  return hourly.filter((c) => c.closed).slice(-hours);
}
