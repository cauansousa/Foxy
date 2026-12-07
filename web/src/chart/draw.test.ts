import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CandleFeed, type SocketLike } from "../marketdata/feed";
import type { KlinesQuery } from "../marketdata/binance";
import type { Candle, FeedSnapshot } from "../marketdata/types";
import { draw, retryDelayMs, toPoint, toPoints, type Drawn, type Point, type SeriesLike } from "./draw";

const STEP = 300_000;
const T0 = Date.UTC(2026, 11, 2, 12, 0, 0);

/** Stands in for the chart series: remembers what is on screen and refuses what the library refuses. */
class Screen implements SeriesLike {
  points: Point[] = [];
  calls: string[] = [];
  setData(points: Point[]) {
    this.calls.push("setData");
    this.points = points.slice();
  }
  update(point: Point) {
    this.calls.push("update");
    const last = this.points[this.points.length - 1];
    if (last && point.time < last.time) throw new Error("the library cannot update a bar that is not the last");
    if (last && point.time === last.time) this.points[this.points.length - 1] = point;
    else this.points.push(point);
  }
}

const candle = (i: number, closed = true, close = "100"): Candle => ({
  source: "binance-spot",
  symbol: "BTCUSDT",
  interval: "5m",
  openTime: T0 + i * STEP,
  open: "100",
  high: "110",
  low: "90",
  close,
  volume: "1",
  closed,
});

describe("draw", () => {
  it("touches only the last bar when only the forming candle moved", () => {
    const screen = new Screen();
    const a = [candle(0), candle(1), candle(2, false, "101")];
    expect(draw(screen, undefined, a, "5m")).toBe("new");
    const b = [a[0]!, a[1]!, candle(2, false, "102")];
    expect(draw(screen, { interval: "5m", candles: a }, b, "5m")).toBe("last");
    expect(screen.calls).toEqual(["setData", "update"]);
    expect(screen.points).toEqual(toPoints(b, STEP));
  });

  it("appends when a candle closes and the next one starts", () => {
    const screen = new Screen();
    const a = [candle(0), candle(1, false, "101")];
    draw(screen, undefined, a, "5m");
    const b = [a[0]!, candle(1, true, "103"), candle(2, false, "104")];
    expect(draw(screen, { interval: "5m", candles: a }, b, "5m")).toBe("appended");
    expect(screen.points).toEqual(toPoints(b, STEP));
  });

  it("redraws everything when a candle that is not the last changed", () => {
    const screen = new Screen();
    const a = [candle(0), candle(1, false, "101"), candle(2, false, "104")];
    draw(screen, undefined, a, "5m");
    // Same length, same first, same last: only the middle candle was corrected.
    const b = [a[0]!, candle(1, true, "103"), a[2]!];
    expect(draw(screen, { interval: "5m", candles: a }, b, "5m")).toBe("redrawn");
    expect(screen.points).toEqual(toPoints(b, STEP));
    expect(screen.points[1]).toEqual(toPoint(b[1]!));
  });

  it("redraws when a hole is filled, and starts over for another interval or a shifted history", () => {
    const screen = new Screen();
    const a = [candle(0), candle(2), candle(3, false)];
    draw(screen, undefined, a, "5m");
    expect(screen.points).toHaveLength(4); // one empty slot
    const b = [a[0]!, candle(1), a[1]!, a[2]!];
    expect(draw(screen, { interval: "5m", candles: a }, b, "5m")).toBe("redrawn");
    expect(screen.points).toEqual(toPoints(b, STEP));
    expect(draw(screen, { interval: "5m", candles: b }, b.slice(1), "5m")).toBe("new");
    expect(draw(screen, { interval: "1h", candles: b }, b, "5m")).toBe("new");
  });

  it("does nothing when nothing changed, and clears when the series empties", () => {
    const screen = new Screen();
    const a = [candle(0), candle(1, false)];
    draw(screen, undefined, a, "5m");
    expect(draw(screen, { interval: "5m", candles: a }, a.slice(), "5m")).toBe("none");
    expect(screen.calls).toEqual(["setData"]);
    draw(screen, { interval: "5m", candles: a }, [], "5m");
    expect(screen.points).toEqual([]);
  });
});

describe("after an outage, when the stream speaks before REST answers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0 + 60_000);
  });
  afterEach(() => vi.useRealTimers());

  class FakeSocket implements SocketLike {
    onopen: (() => void) | null = null;
    onmessage: ((event: { data: unknown }) => void) | null = null;
    onclose: (() => void) | null = null;
    onerror: (() => void) | null = null;
    close() {}
    kline(openTime: number, close: string, x: boolean) {
      this.onmessage?.({ data: JSON.stringify({ e: "kline", s: "BTCUSDT", k: { t: openTime, s: "BTCUSDT", i: "5m", o: "100", h: "110", l: "90", c: close, v: "1", x } }) });
    }
  }

  it("the screen ends up equal to the data: the candle left stale by the outage is redrawn closed", async () => {
    const sockets: FakeSocket[] = [];
    const pending: (() => void)[] = [];
    let holdRest = false;
    const screen = new Screen();
    let drawn: Drawn | undefined;
    let latest: FeedSnapshot | undefined;
    const results: string[] = [];

    const feed = new CandleFeed({
      symbol: "BTCUSDT",
      interval: "5m",
      history: 20,
      // What CandleChart does with every snapshot.
      onUpdate: (snapshot) => {
        latest = snapshot;
        results.push(draw(screen, drawn, snapshot.candles, "5m"));
        drawn = { interval: "5m", candles: snapshot.candles };
      },
      deps: {
        random: () => 0.5,
        openSocket: () => {
          const s = new FakeSocket();
          sockets.push(s);
          return s;
        },
        fetchKlines: async (q: KlinesQuery) => {
          if (holdRest) await new Promise<void>((resolve) => pending.push(resolve));
          const now = Date.now();
          const current = Math.floor(now / STEP) * STEP;
          const first = q.startTime ?? current - (q.limit - 1) * STEP;
          const out: Candle[] = [];
          for (let t = first; t <= current; t += STEP) {
            const closed = t < current;
            out.push({ source: "binance-spot", symbol: "BTCUSDT", interval: "5m", openTime: t, open: "100", high: "110", low: "90", close: closed ? "107" : "108", volume: "1", closed });
          }
          return out;
        },
      },
    });

    feed.start();
    await vi.advanceTimersByTimeAsync(0);
    sockets[0]!.onopen?.();
    await vi.advanceTimersByTimeAsync(5_000);
    // Candle A (T0) is forming at 105 when the network goes.
    sockets[0]!.kline(T0, "105", false);
    sockets[0]!.onclose?.();

    // The network is back during candle B. REST is slow; the stream is not.
    vi.setSystemTime(T0 + STEP + 60_000);
    holdRest = true;
    await vi.advanceTimersByTimeAsync(RECONNECT_WAIT);
    const socket = sockets[sockets.length - 1]!;
    socket.onopen?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(pending).toHaveLength(1); // REST asked, not answered
    socket.kline(T0 + STEP, "108", false);

    // On screen now: A as it was when the network went, still drawn as forming.
    const staleA = latest!.candles.find((c) => c.openTime === T0)!;
    expect(staleA).toMatchObject({ closed: false, close: "105" });

    // REST answers: A closed at its real values. Length, first and last candle are unchanged.
    const lengthBefore = latest!.candles.length;
    holdRest = false;
    pending.shift()!();
    await vi.advanceTimersByTimeAsync(0);
    expect(latest!.candles).toHaveLength(lengthBefore);
    const fixedA = latest!.candles.find((c) => c.openTime === T0)!;
    expect(fixedA).toMatchObject({ closed: true, close: "107" });

    expect(results[results.length - 1]).toBe("redrawn");
    expect(screen.points).toEqual(toPoints(latest!.candles, STEP));
    const onScreen = screen.points.find((p) => p.time === toPoint(fixedA).time);
    expect(onScreen).toEqual(toPoint(fixedA)); // closed colours and final values, not the amber stale bar
    feed.stop();
  });
});

const RECONNECT_WAIT = 2_000;

describe("retryDelayMs", () => {
  it("grows to a five-minute ceiling", () => {
    expect([0, 1, 2, 3].map((a) => retryDelayMs(a, new Error("x"), 0))).toEqual([5_000, 10_000, 20_000, 40_000]);
    expect(retryDelayMs(20, new Error("x"), 0)).toBe(300_000);
  });
  it("waits for a paused host", () => {
    expect(retryDelayMs(0, { retryAt: 1_000_000 + 600_000 }, 1_000_000)).toBe(600_000);
    expect(retryDelayMs(0, { retryAt: 1_000_000 + 1_000 }, 1_000_000)).toBe(5_000);
  });
});
