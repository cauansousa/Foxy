import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError, type KlinesQuery } from "./binance";
import { CandleFeed, RECONNECT_MAX_MS, type SocketLike } from "./feed";
import { firstDefect, missingOpenTimes } from "./series";
import type { Candle, FeedSnapshot } from "./types";

const STEP = 300_000;
const T0 = Date.UTC(2026, 11, 2, 12, 0, 0); // a 5-minute boundary

class FakeSocket implements SocketLike {
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  constructor(readonly openedAt: number) {}
  close() {
    this.closed = true;
  }
  open() {
    this.onopen?.();
  }
  drop() {
    this.onclose?.();
  }
  kline(openTime: number, close: string, x: boolean) {
    this.onmessage?.({
      data: JSON.stringify({ e: "kline", s: "BTCUSDT", k: { t: openTime, s: "BTCUSDT", i: "5m", o: "100", h: "110", l: "90", c: close, v: "1", x } }),
    });
  }
}

/** The "exchange": every candle that exists, as REST would return it right now. */
function exchangeCandle(openTime: number, now: number): Candle {
  const closed = openTime + STEP - 1 < now;
  // The close price encodes the candle, so a wrong or invented candle is detectable.
  return { source: "binance-spot", symbol: "BTCUSDT", interval: "5m", openTime, open: "100", high: "110", low: "90", close: closed ? String(openTime / STEP) : "forming", volume: "1", closed };
}

function harness(options: { history?: number; absent?: Set<number> } = {}) {
  const sockets: FakeSocket[] = [];
  const restCalls: { at: number; q: KlinesQuery }[] = [];
  const snapshots: FeedSnapshot[] = [];
  let restError: Error | null = null;
  const feed = new CandleFeed({
    symbol: "BTCUSDT",
    interval: "5m",
    history: options.history ?? 20,
    onUpdate: (s) => snapshots.push(s),
    deps: {
      random: () => 0.5, // no jitter: delay = base
      openSocket: () => {
        const s = new FakeSocket(Date.now());
        sockets.push(s);
        return s;
      },
      fetchKlines: async (q) => {
        const now = Date.now();
        restCalls.push({ at: now, q });
        if (restError) throw restError;
        const current = Math.floor(now / STEP) * STEP;
        const out: Candle[] = [];
        const first = q.startTime ?? current - (q.limit - 1) * STEP;
        for (let t = first; t <= current && out.length < q.limit; t += STEP) {
          if (!options.absent?.has(t)) out.push(exchangeCandle(t, now));
        }
        return out;
      },
    },
  });
  return {
    feed,
    sockets,
    restCalls,
    snapshots,
    failRest: (err: Error | null) => (restError = err),
    last: () => snapshots[snapshots.length - 1]!,
    socket: () => sockets[sockets.length - 1]!,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0 + 60_000); // one minute into a candle
});
afterEach(() => {
  vi.useRealTimers();
});

describe("CandleFeed", () => {
  it("loads history in one request: N closed candles plus the forming one", async () => {
    const h = harness({ history: 500 });
    h.feed.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(h.restCalls).toHaveLength(1);
    expect(h.restCalls[0]!.q).toEqual({ symbol: "BTCUSDT", interval: "5m", limit: 501 });
    const { candles, status } = h.last();
    expect(candles).toHaveLength(501);
    expect(candles.filter((c) => c.closed)).toHaveLength(500);
    expect(candles[500]).toMatchObject({ openTime: T0, closed: false });
    expect(firstDefect(candles, STEP)).toBeUndefined();
    expect(status).toBe("live");
    h.feed.stop();
  });

  it("updates the forming candle from the stream and rolls over without REST", async () => {
    const h = harness();
    h.feed.start();
    await vi.advanceTimersByTimeAsync(0);
    h.socket().open();
    await vi.advanceTimersByTimeAsync(5_000);
    const callsAfterStart = h.restCalls.length;

    h.socket().kline(T0, "105", false);
    expect(h.last().candles.at(-1)).toMatchObject({ openTime: T0, close: "105", closed: false });

    vi.setSystemTime(T0 + STEP + 100);
    h.socket().kline(T0, "106", true);
    h.socket().kline(T0 + STEP, "107", false);
    const candles = h.last().candles;
    expect(candles.at(-2)).toMatchObject({ openTime: T0, close: "106", closed: true });
    expect(candles.at(-1)).toMatchObject({ openTime: T0 + STEP, close: "107", closed: false });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(h.restCalls).toHaveLength(callsAfterStart);
    h.feed.stop();
  });

  it("a late forming update does not reopen a closed candle", async () => {
    const h = harness();
    h.feed.start();
    await vi.advanceTimersByTimeAsync(0);
    h.socket().open();
    h.socket().kline(T0, "106", true);
    h.socket().kline(T0, "999", false);
    expect(h.last().candles.at(-1)).toMatchObject({ close: "106", closed: true });
    h.feed.stop();
  });

  it("reconnects with growing waits up to a ceiling, without touching REST", async () => {
    const h = harness();
    h.feed.start();
    await vi.advanceTimersByTimeAsync(0);
    const restBefore = h.restCalls.length;
    // The source refuses every connection for ten minutes.
    const end = Date.now() + 10 * 60_000;
    while (Date.now() < end) {
      const s = h.socket();
      if (!s.closed) s.drop();
      await vi.advanceTimersByTimeAsync(500);
    }
    const waits = h.sockets.slice(1).map((s, i) => s.openedAt - h.sockets[i]!.openedAt);
    // 1s, 2s, 4s, 8s, 16s, then the ceiling (the loop notices a new socket within 500 ms).
    expect(waits.slice(0, 5).map((w) => Math.round(w / 1000))).toEqual([1, 2, 4, 8, 16]);
    for (const w of waits.slice(5)) expect(w).toBeGreaterThanOrEqual(RECONNECT_MAX_MS);
    expect(h.sockets.length).toBeLessThan(30); // ~25 attempts in ten minutes, not hundreds
    expect(h.restCalls).toHaveLength(restBefore);
    h.feed.stop();
  });

  it("goes stale after 10 s of silence and says when data last arrived", async () => {
    const h = harness();
    h.feed.start();
    await vi.advanceTimersByTimeAsync(0);
    h.socket().open();
    await vi.advanceTimersByTimeAsync(4_000);
    h.socket().kline(T0, "105", false);
    const lastAt = Date.now();
    await vi.advanceTimersByTimeAsync(9_000);
    expect(h.last().status).toBe("live");
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.last()).toMatchObject({ status: "stale", lastDataAt: lastAt });
    h.feed.stop();
  });

  it("after an outage fills the hole with one REST request and matches the source exactly", async () => {
    const h = harness();
    h.feed.start();
    await vi.advanceTimersByTimeAsync(0);
    h.socket().open();
    await vi.advanceTimersByTimeAsync(4_000);
    h.socket().kline(T0, "105", false);
    const restBefore = h.restCalls.length;
    const dead = h.socket();

    // Network gone: no close event, REST fails. 17 minutes pass (3 candles close).
    h.failRest(new TypeError("Failed to fetch"));
    await vi.advanceTimersByTimeAsync(31_000);
    expect(dead.closed).toBe(true); // silent socket replaced
    expect(h.last().status).toBe("stale");
    const outageEnd = T0 + 17 * 60_000;
    while (Date.now() < outageEnd) {
      const s = h.socket();
      if (!s.closed) s.drop();
      await vi.advanceTimersByTimeAsync(1_000);
    }
    expect(h.restCalls).toHaveLength(restBefore); // nothing asked of REST while the stream was down

    // Network back.
    h.failRest(null);
    const attempts = h.sockets.length;
    if (!h.socket().closed) h.socket().drop();
    while (h.sockets.length === attempts) await vi.advanceTimersByTimeAsync(1_000);
    h.socket().open();
    await vi.advanceTimersByTimeAsync(0);
    h.socket().kline(T0 + 3 * STEP, "108", false);
    await vi.advanceTimersByTimeAsync(5_000);

    expect(h.restCalls).toHaveLength(restBefore + 1);
    expect(h.restCalls.at(-1)!.q.startTime).toBe(T0); // from the candle that was forming when the stream died
    const { candles, status } = h.last();
    expect(status).toBe("live");
    expect(firstDefect(candles, STEP)).toBeUndefined();
    expect(missingOpenTimes(candles, STEP)).toEqual([]);
    const now = Date.now();
    for (const c of candles.filter((x) => x.closed)) expect(c).toEqual(exchangeCandle(c.openTime, now));
    expect(candles.at(-1)).toMatchObject({ openTime: T0 + 3 * STEP, closed: false, close: "108" });
    h.feed.stop();
  });

  it("asks REST when the stream skips the close of a candle", async () => {
    const h = harness();
    h.feed.start();
    await vi.advanceTimersByTimeAsync(0);
    h.socket().open();
    await vi.advanceTimersByTimeAsync(5_000);
    const restBefore = h.restCalls.length;
    vi.setSystemTime(T0 + STEP + 2_000);
    h.socket().kline(T0 + STEP, "107", false); // T0 never got its closing message
    await vi.advanceTimersByTimeAsync(0);
    expect(h.restCalls).toHaveLength(restBefore + 1);
    expect(h.restCalls.at(-1)!.q.startTime).toBe(T0);
    expect(h.last().candles.at(-2)).toEqual(exchangeCandle(T0, Date.now()));
    h.feed.stop();
  });

  it("leaves a candle the source does not have as a hole: no invention, no retry loop", async () => {
    const absent = new Set([T0 - 3 * STEP]);
    const h = harness({ absent });
    h.feed.start();
    await vi.advanceTimersByTimeAsync(0);
    h.socket().open();
    await vi.advanceTimersByTimeAsync(5_000);
    h.socket().kline(T0, "105", false);
    const calls = h.restCalls.length;
    await vi.advanceTimersByTimeAsync(5 * 60_000 - 70_000);
    for (let i = 0; i < 20; i++) {
      h.socket().kline(T0, "105", false);
      await vi.advanceTimersByTimeAsync(2_000);
    }
    expect(missingOpenTimes(h.last().candles, STEP)).toEqual([T0 - 3 * STEP]);
    expect(h.last().candles.some((c) => c.openTime === T0 - 3 * STEP)).toBe(false);
    expect(h.restCalls).toHaveLength(calls);
    h.feed.stop();
  });

  it("reports no data when nothing can be loaded, and backs off REST", async () => {
    const h = harness();
    h.failRest(new TypeError("Failed to fetch"));
    h.feed.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(h.last()).toMatchObject({ status: "no-data", candles: [] });
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    // 2s, 4s, 8s ... up to a 5-minute ceiling: 9 tries in ten minutes.
    expect(h.restCalls.length).toBeLessThan(11);
    const gaps = h.restCalls.slice(1).map((c, i) => c.at - h.restCalls[i]!.at);
    expect(gaps.slice(0, 4)).toEqual([2_000, 4_000, 8_000, 16_000]);
    // Recovers on its own.
    h.failRest(null);
    await vi.advanceTimersByTimeAsync(5 * 60_000 + 1_000);
    expect(h.last().candles.length).toBe(21);
    h.feed.stop();
  });

  it("does not ask again before the time the adapter says the host is paused until", async () => {
    const h = harness();
    h.failRest(new HttpError(429, "rate limited", Date.now() + 120_000));
    h.feed.start();
    await vi.advanceTimersByTimeAsync(119_000);
    expect(h.restCalls).toHaveLength(1);
    h.failRest(new HttpError(418, "banned", Date.now() + 1_000 + 600_000));
    await vi.advanceTimersByTimeAsync(2_000);
    expect(h.restCalls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(9 * 60_000);
    expect(h.restCalls).toHaveLength(2);
    h.feed.stop();
  });

  it("does nothing after stop", async () => {
    const h = harness();
    h.feed.start();
    await vi.advanceTimersByTimeAsync(0);
    h.feed.stop();
    const sockets = h.sockets.length;
    const rest = h.restCalls.length;
    const updates = h.snapshots.length;
    expect(h.socket().closed).toBe(true);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect([h.sockets.length, h.restCalls.length, h.snapshots.length]).toEqual([sockets, rest, updates]);
  });
});
