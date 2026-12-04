// The machine's clock may be wrong. It decides waits, the "stale" warning and
// the countdown, but it must never decide which candles are closed or what
// they contain: that comes only from the source. Here the same session (load,
// rollover, outage, refill) runs with the local clock right, 10 minutes fast
// and 10 minutes slow, and the closed candles must be identical.

import { afterEach, describe, expect, it, vi } from "vitest";
import type { KlinesQuery } from "./binance";
import { CandleFeed, type SocketLike } from "./feed";
import { firstDefect } from "./series";
import type { Candle } from "./types";

const STEP = 300_000;
const T0 = Date.UTC(2026, 11, 2, 12, 0, 0); // a 5-minute boundary, in exchange time
const TEN_MIN = 10 * 60_000;

class FakeSocket implements SocketLike {
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;
  close() {
    this.closed = true;
  }
  kline(openTime: number, close: string, x: boolean) {
    this.onmessage?.({ data: JSON.stringify({ e: "kline", s: "BTCUSDT", k: { t: openTime, s: "BTCUSDT", i: "5m", o: "100", h: "110", l: "90", c: close, v: "1", x } }) });
  }
}

const closeOf = (openTime: number) => String(openTime / STEP);

/** One whole session with the local clock `skew` ms away from the exchange's. Returns the closed candles at the end. */
async function session(skew: number): Promise<Candle[]> {
  vi.useFakeTimers();
  vi.setSystemTime(T0 + 60_000 + skew);
  const exchangeNow = () => Date.now() - skew;
  const sockets: FakeSocket[] = [];
  let restDown = false;
  let last: readonly Candle[] = [];

  const feed = new CandleFeed({
    symbol: "BTCUSDT",
    interval: "5m",
    history: 20,
    onUpdate: (s) => (last = s.candles),
    deps: {
      random: () => 0.5,
      openSocket: () => {
        const s = new FakeSocket();
        sockets.push(s);
        return s;
      },
      // The exchange answers by its own clock, like the real one: the last row is the candle forming there.
      fetchKlines: async (q: KlinesQuery) => {
        if (restDown) throw new TypeError("Failed to fetch");
        const current = Math.floor(exchangeNow() / STEP) * STEP;
        const out: Candle[] = [];
        for (let t = q.startTime ?? current - (q.limit - 1) * STEP; t <= current && out.length < q.limit; t += STEP) {
          const closed = t < current;
          out.push({ source: "binance-spot", symbol: "BTCUSDT", interval: "5m", openTime: t, open: "100", high: "110", low: "90", close: closed ? closeOf(t) : "forming", volume: "1", closed });
        }
        return out;
      },
    },
  });
  const socket = () => sockets[sockets.length - 1]!;

  feed.start();
  await vi.advanceTimersByTimeAsync(0);
  socket().onopen?.();
  await vi.advanceTimersByTimeAsync(4_000);

  // A candle closes on the stream and the next one starts.
  socket().kline(T0, "101", false);
  await vi.advanceTimersByTimeAsync(STEP - 64_000);
  socket().kline(T0, closeOf(T0), true);
  socket().kline(T0 + STEP, "102", false);

  // Twelve minutes without network: two more candles close unseen.
  restDown = true;
  const outageEnd = Date.now() + 12 * 60_000;
  while (Date.now() < outageEnd) {
    if (!socket().closed) socket().onclose?.();
    await vi.advanceTimersByTimeAsync(1_000);
  }
  restDown = false;
  const attempts = sockets.length;
  if (!socket().closed) socket().onclose?.();
  while (sockets.length === attempts) await vi.advanceTimersByTimeAsync(1_000);
  socket().onopen?.();
  await vi.advanceTimersByTimeAsync(0);
  socket().kline(Math.floor(exchangeNow() / STEP) * STEP, "103", false);
  await vi.advanceTimersByTimeAsync(10_000);

  feed.stop();
  expect(firstDefect(last, STEP)).toBeUndefined();
  return last.filter((c) => c.closed);
}

afterEach(() => vi.useRealTimers());

describe("a wrong local clock", () => {
  it("does not change which candles are closed, nor their values (clock right, +10 min, -10 min)", async () => {
    const right = await session(0);
    const fast = await session(TEN_MIN);
    const slow = await session(-TEN_MIN);

    // 20 of history, the one closed on the stream, two closed during the outage.
    expect(right.map((c) => c.openTime)).toEqual(Array.from({ length: 23 }, (_, i) => T0 - 20 * STEP + i * STEP));
    for (const c of right) expect(c.close).toBe(closeOf(c.openTime));
    expect(fast).toEqual(right);
    expect(slow).toEqual(right);
  });
});
