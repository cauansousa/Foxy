// Keeps one candle series (symbol + interval) current: history over REST, the
// forming candle over the stream, and repair over REST after any interruption.
//
// Rules that protect the source's rate limits (an IP that keeps hammering
// Binance after a 429 gets banned):
//  - at most one REST request in flight, and a minimum pause between requests;
//  - REST is asked only at start, when the stream (re)opens, and when the
//    stream reveals a missing or unfinished candle: never on a timer;
//  - failures back off exponentially up to minutes (a blocked request can
//    reach the browser without its status, looking like a network error);
//  - after 429, 418 or 403 the adapter pauses the whole host, for every feed;
//  - stream reconnects back off exponentially up to a ceiling.

import { fetchKlines, HttpError, MAX_KLINES, parseStreamKline, streamUrl, type KlinesQuery } from "./binance";
import { firstDefect, mergeCandles } from "./series";
import { INTERVAL_MS, type Candle, type FeedSnapshot, type FeedStatus, type Interval } from "./types";

/** No data for this long = "stale". */
export const STALE_AFTER_MS = 10_000;
/** A socket that has said nothing for this long is treated as dead and replaced. */
export const SILENT_SOCKET_MS = 30_000;
export const RECONNECT_BASE_MS = 1_000;
export const RECONNECT_MAX_MS = 30_000;
export const REST_MIN_SPACING_MS = 3_000;
export const REST_RETRY_BASE_MS = 2_000;
export const REST_RETRY_MAX_MS = 5 * 60_000;

/** The part of WebSocket the feed uses. */
export interface SocketLike {
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  close(): void;
}

export interface FeedDeps {
  fetchKlines(q: KlinesQuery): Promise<Candle[]>;
  openSocket(url: string): SocketLike;
  /** 0..1, for reconnect jitter. */
  random(): number;
}

export interface FeedOptions {
  symbol: string;
  interval: Interval;
  /** Closed candles to load at start (the forming one comes on top). */
  history?: number;
  onUpdate(snapshot: FeedSnapshot): void;
  deps?: Partial<FeedDeps>;
}

const defaultDeps: FeedDeps = {
  fetchKlines: (q) => fetchKlines(q),
  openSocket: (url) => new WebSocket(url) as unknown as SocketLike,
  random: Math.random,
};

export class CandleFeed {
  private readonly symbol: string;
  private readonly interval: Interval;
  private readonly intervalMs: number;
  private readonly history: number;
  private readonly maxStored: number;
  private readonly onUpdate: (snapshot: FeedSnapshot) => void;
  private readonly deps: FeedDeps;

  private candles: Candle[] = [];
  private historyLoaded = false;
  private lastDataAt: number | null = null;
  private lastStatus: FeedStatus = "loading";
  private running = false;

  private socket: SocketLike | null = null;
  private socketActivityAt = 0;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private restWanted = false;
  private restBusy = false;
  private restFailures = 0;
  private restNotBefore = 0;
  private restTimer: ReturnType<typeof setTimeout> | null = null;

  private tickTimer: ReturnType<typeof setInterval> | null = null;

  constructor(options: FeedOptions) {
    this.symbol = options.symbol;
    this.interval = options.interval;
    this.intervalMs = INTERVAL_MS[options.interval];
    this.history = Math.min(options.history ?? 500, MAX_KLINES - 1);
    this.maxStored = this.history + MAX_KLINES;
    this.onUpdate = options.onUpdate;
    this.deps = { ...defaultDeps, ...options.deps };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.tickTimer = setInterval(() => this.tick(), 1_000);
    this.requestSync();
    this.connect();
  }

  stop(): void {
    this.running = false;
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.restTimer) clearTimeout(this.restTimer);
    this.tickTimer = this.reconnectTimer = this.restTimer = null;
    this.discardSocket();
  }

  snapshot(): FeedSnapshot {
    return { candles: this.candles, status: this.status(), lastDataAt: this.lastDataAt };
  }

  // ---------------------------------------------------------------- status

  private status(): FeedStatus {
    const fresh = this.lastDataAt !== null && Date.now() - this.lastDataAt <= STALE_AFTER_MS;
    if (this.candles.length === 0) return this.restFailures > 0 ? "no-data" : "loading";
    return fresh ? "live" : "stale";
  }

  private emit(): void {
    if (!this.running) return;
    const snapshot = this.snapshot();
    this.lastStatus = snapshot.status;
    this.onUpdate(snapshot);
  }

  private tick(): void {
    if (this.socket && Date.now() - this.socketActivityAt > SILENT_SOCKET_MS) {
      // Network gone without a close event: the browser may keep the socket "open" for minutes.
      this.discardSocket();
      this.scheduleReconnect();
    }
    if (this.status() !== this.lastStatus) this.emit();
  }

  // ---------------------------------------------------------------- stream

  private connect(): void {
    if (!this.running || this.socket) return;
    let socket: SocketLike;
    try {
      socket = this.deps.openSocket(streamUrl(this.symbol, this.interval));
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.socket = socket;
    this.socketActivityAt = Date.now();
    socket.onopen = () => {
      if (socket !== this.socket) return;
      this.socketActivityAt = Date.now();
      // Whatever closed while we were not listening is fetched once, now that nothing more can be missed.
      this.requestSync();
    };
    socket.onmessage = (event) => {
      if (socket !== this.socket) return;
      this.socketActivityAt = Date.now();
      if (typeof event.data !== "string") return;
      let candle: Candle | null;
      try {
        candle = parseStreamKline(event.data, this.symbol, this.interval);
      } catch {
        return; // a malformed message is dropped, never guessed at
      }
      if (!candle) return;
      // Only a connection that delivers resets the backoff; one that opens and drops does not.
      this.reconnectAttempt = 0;
      this.onStreamCandle(candle);
    };
    const lost = () => {
      if (socket !== this.socket) return;
      this.discardSocket();
      this.scheduleReconnect();
    };
    socket.onclose = lost;
    socket.onerror = lost;
  }

  private discardSocket(): void {
    const socket = this.socket;
    if (!socket) return;
    this.socket = null;
    socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
    try {
      socket.close();
    } catch {
      /* already closed */
    }
  }

  private scheduleReconnect(): void {
    if (!this.running || this.reconnectTimer) return;
    const base = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** this.reconnectAttempt);
    const delay = base * (0.8 + 0.4 * this.deps.random());
    this.reconnectAttempt++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private onStreamCandle(candle: Candle): void {
    const last = this.candles[this.candles.length - 1];
    this.candles = mergeCandles(this.candles, [candle], this.maxStored);
    this.lastDataAt = Date.now();
    // A new candle started but the one before it is unfinished or absent: the stream skipped something.
    if (this.historyLoaded && last && candle.openTime > last.openTime && (!last.closed || candle.openTime !== last.openTime + this.intervalMs)) {
      this.requestSync();
    }
    this.emit();
  }

  // ---------------------------------------------------------------- REST

  private requestSync(): void {
    this.restWanted = true;
    this.pump();
  }

  private pump(): void {
    if (!this.running || this.restBusy || !this.restWanted || this.restTimer) return;
    const wait = this.restNotBefore - Date.now();
    if (wait > 0) {
      this.restTimer = setTimeout(() => {
        this.restTimer = null;
        this.pump();
      }, wait);
      return;
    }
    this.restWanted = false;
    this.restBusy = true;
    this.sync()
      .then(() => {
        this.restFailures = 0;
        this.restNotBefore = Date.now() + REST_MIN_SPACING_MS;
        if (this.running) this.lastDataAt = Date.now();
      })
      .catch((err: unknown) => {
        this.restFailures++;
        const backoff = Math.min(REST_RETRY_MAX_MS, REST_RETRY_BASE_MS * 2 ** (this.restFailures - 1));
        // The adapter knows when the host may be asked again (rate limit, ban).
        const hostPause = err instanceof HttpError && err.retryAt !== undefined ? err.retryAt : 0;
        this.restNotBefore = Math.max(Date.now() + backoff, hostPause);
        this.restWanted = true;
      })
      .finally(() => {
        this.restBusy = false;
        this.emit();
        this.pump();
      });
  }

  /** Exactly one request. */
  private async sync(): Promise<void> {
    const latest = { symbol: this.symbol, interval: this.interval, limit: this.history + 1 };
    const last = this.candles[this.candles.length - 1];
    if (!this.historyLoaded || !last) {
      const rows = await this.deps.fetchKlines(latest);
      if (!this.running) return;
      this.candles = mergeCandles(this.candles, rows, this.maxStored);
      this.historyLoaded = true;
      return;
    }
    // Refetch from the first missing or unfinished candle; with none, just the last one.
    const from = firstDefect(this.candles, this.intervalMs) ?? last.openTime;
    const needed = Math.floor((Date.now() - from) / this.intervalMs) + 1;
    if (needed > MAX_KLINES) {
      // Away for longer than one request covers: start over rather than keep a series with a hole in it.
      const rows = await this.deps.fetchKlines(latest);
      if (!this.running || rows.length === 0) return;
      const firstNew = rows[0]!.openTime;
      this.candles = mergeCandles(rows, this.candles.filter((c) => c.openTime > firstNew), this.maxStored);
      return;
    }
    const rows = await this.deps.fetchKlines({ symbol: this.symbol, interval: this.interval, limit: MAX_KLINES, startTime: from });
    if (!this.running) return;
    this.candles = mergeCandles(this.candles, rows, this.maxStored);
  }
}
