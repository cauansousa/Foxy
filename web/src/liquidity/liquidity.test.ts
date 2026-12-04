import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HEAT_LEVELS, HEAT_SPAN, levelOf, readBand, totals, wallsOf } from "./heat";
import { mergeColumns, parseLiquidity } from "./parse";
import { LiquidityPoller, POLL_MS, RETRY_MAX_MS, type LiquiditySnapshot } from "./poller";
import type { LiquidityColumn } from "./types";

const STEP = 300_000;
const T0 = Date.UTC(2026, 11, 2, 12, 0, 0);

/** A made-up book: nothing here comes from a recording. */
const rawColumn = (i: number, extra: object = {}) => ({ t: T0 + i * STEP, lo: 995, hi: 1045, coverage: 1, bids: [[1000, 2], [1010, 4]], asks: [[1020, 1], [1030, 3]], ...extra });
const answer = (columns: object[], now: object | null = { t: T0 + 90_000, lo: 995, hi: 1045, bids: [[1010, 5]], asks: [[1020, 6]] }) => ({ band: 10, unit: "BTC", columns, now });
const column = (bids: [number, number][], asks: [number, number][] = [], from = 0, to = 10_000): LiquidityColumn => ({ openTime: T0, coverage: 1, from, to, bids, asks, closed: true, near: null });

describe("parseLiquidity", () => {
  it("reads columns and the present book", () => {
    const data = parseLiquidity(answer([rawColumn(1, { coverage: 0.4 }), rawColumn(0)]), STEP);
    expect(data.band).toBe(10);
    expect(data.columns.map((c) => c.openTime)).toEqual([T0, T0 + STEP]); // sorted
    expect(data.columns[1]).toEqual({ openTime: T0 + STEP, coverage: 0.4, from: 995, to: 1045, bids: [[1000, 2], [1010, 4]], asks: [[1020, 1], [1030, 3]], closed: false, near: null });
    expect(data.now).toEqual({ t: T0 + 90_000, from: 995, to: 1045, bids: [[1010, 5]], asks: [[1020, 6]] });
  });

  it("keeps now as null when the server has no recent book", () => {
    expect(parseLiquidity(answer([rawColumn(0)], null), STEP).now).toBeNull();
  });

  it("drops empty bands and bands wholly outside the known range, keeps one that straddles its edge", () => {
    const data = parseLiquidity(answer([rawColumn(0, { bids: [[980, 9], [990, 7], [1000, 0]], asks: [[1040, 2], [1050, 8]] })]), STEP);
    expect(data.columns[0]!.bids).toEqual([[990, 7]]);
    expect(data.columns[0]!.asks).toEqual([[1040, 2]]);
  });

  it("refuses the whole answer when anything is off, instead of drawing half a book", () => {
    const bad: unknown[] = [
      null,
      [],
      { ...answer([rawColumn(0)]), band: 0 },
      { band: 10 },
      answer([rawColumn(0, { t: T0 + 1 })]), // not on a candle boundary
      answer([rawColumn(0, { coverage: 1.5 })]),
      answer([rawColumn(0, { lo: 1045, hi: 995 })]),
      answer([rawColumn(0, { bids: [[1000, "2"]] })]),
      answer([rawColumn(0, { asks: [[1020, -1]] })]),
      answer([rawColumn(0)], { t: T0, lo: 1, hi: 0, bids: [], asks: [] }),
    ];
    for (const json of bad) expect(() => parseLiquidity(json, STEP)).toThrow();
    // The same columns are not valid for another interval.
    expect(() => parseLiquidity(answer([rawColumn(1)]), 3_600_000)).toThrow();
  });
});

describe("mergeColumns", () => {
  const col = (i: number, qty: number): LiquidityColumn => ({ ...column([[1000, qty]]), openTime: T0 + i * STEP });
  it("replaces a column of the same candle, appends new ones and drops the oldest beyond the limit", () => {
    const merged = mergeColumns([col(0, 1), col(1, 1)], [col(1, 9), col(2, 9)], 2);
    expect(merged.map((c) => [c.openTime, c.bids[0]![1]])).toEqual([[T0 + STEP, 9], [T0 + 2 * STEP, 9]]);
  });
  it("returns the same list when nothing came", () => {
    const existing = [col(0, 1)];
    expect(mergeColumns(existing, [], 500)).toBe(existing);
  });
});

describe("heat scale", () => {
  it("adds bids and asks of the same band", () => {
    expect([...totals(column([[1000, 2]], [[1000, 3], [1010, 1]]), 10)]).toEqual([[100, 5], [101, 1]]);
  });

  it("below the floor nothing is painted; from the floor on the level grows with the absolute quantity", () => {
    expect(levelOf(0, 10)).toBe(0);
    expect(levelOf(9.99, 10)).toBe(0);
    expect(levelOf(10, 10)).toBe(1);
    expect(levelOf(25, 10)).toBe(4);
    expect(levelOf(HEAT_SPAN * 10, 10)).toBe(HEAT_LEVELS);
    expect(levelOf(5000, 10)).toBe(HEAT_LEVELS); // a giant order saturates, it does not rescale the rest
    expect(levelOf(50, 0)).toBe(0);
    for (let q = 10; q < 60; q += 0.5) expect(levelOf(q + 0.5, 10)).toBeGreaterThanOrEqual(levelOf(q, 10));
  });

  it("the level of a wall depends only on its own quantity and the floor, not on what else is loaded", () => {
    const alone = wallsOf(column([[1000, 25]]), 10, 10);
    const crowded = wallsOf(column([[990, 3], [1000, 25], [1010, 9000]]), 10, 10);
    expect(alone).toEqual([{ from: 1000, to: 1010, level: 4, side: "bid" }]);
    expect(crowded).toEqual([
      { from: 1000, to: 1010, level: 4, side: "bid" },
      { from: 1010, to: 1020, level: HEAT_LEVELS, side: "bid" },
    ]); // 990 is under the floor
  });

  it("keeps the side of each wall; a band with both gives both, bid first", () => {
    const walls = wallsOf(column([[1000, 15]], [[1000, 400], [1020, 12], [1030, 4]]), 10, 10);
    expect(walls).toEqual([
      { from: 1000, to: 1010, level: 2, side: "bid" },
      { from: 1000, to: 1010, level: HEAT_LEVELS, side: "ask" },
      { from: 1020, to: 1030, level: 1, side: "ask" },
    ]);
  });

  it("a higher floor shows fewer walls", () => {
    const c = column([[1000, 6], [1010, 12], [1020, 60]]);
    expect(wallsOf(c, 10, 5).map((w) => w.from)).toEqual([1000, 1010, 1020]);
    expect(wallsOf(c, 10, 10).map((w) => w.from)).toEqual([1010, 1020]);
    expect(wallsOf(c, 10, 50).map((w) => w.from)).toEqual([1020]);
  });

  it("reads a band under the pointer; outside the known range there is no reading", () => {
    const c = column([[1000, 2]], [[1000, 1], [1010, 3]], 995, 1045);
    expect(readBand(c, 10, 1004.5)).toEqual({ price: 1000, bid: 2, ask: 1 });
    expect(readBand(c, 10, 1039)).toEqual({ price: 1030, bid: 0, ask: 0 }); // known, and empty
    expect(readBand(c, 10, 994)).toBeUndefined();
    expect(readBand(c, 10, 1045)).toBeUndefined();
  });
});

describe("closed and near, per column", () => {
  it("reads the server's word that a column is final and the totals near the price", () => {
    const data = parseLiquidity(answer([rawColumn(0, { closed: true, near: { pct: 0.4, coverage: 1, bids: 12.5, asks: 7 } }), rawColumn(1, { closed: false, near: null }), rawColumn(2)]), STEP);
    expect(data.columns.map((c) => c.closed)).toEqual([true, false, false]);
    expect(data.columns[0]?.near).toEqual({ pct: 0.4, coverage: 1, bids: 12.5, asks: 7 });
    expect(data.columns[1]?.near).toBeNull();
    expect(data.columns[2]?.near).toBeNull();
  });
  it("refuses malformed near totals", () => {
    expect(() => parseLiquidity(answer([rawColumn(0, { near: { pct: 0.4, coverage: 2, bids: 1, asks: 1 } })]), STEP)).toThrow();
    expect(() => parseLiquidity(answer([rawColumn(0, { near: { pct: 0.4, coverage: 1, bids: "1", asks: 1 } })]), STEP)).toThrow();
  });
});

describe("LiquidityPoller", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function harness() {
    const urls: string[] = [];
    const snapshots: LiquiditySnapshot[] = [];
    let next: () => unknown = () => answer([rawColumn(0), rawColumn(1, { coverage: 0.3 })]);
    const poller = new LiquidityPoller({
      interval: "5m",
      intervalMs: STEP,
      onUpdate: (s) => snapshots.push(s),
      fetchJson: async (url) => (urls.push(url), next()),
    });
    return { poller, urls, snapshots, reply: (f: () => unknown) => (next = f), last: () => snapshots[snapshots.length - 1]! };
  }

  it("asks for everything once, then only from the column before the newest on, every 10 s", async () => {
    const h = harness();
    h.poller.start();
    expect(h.snapshots).toEqual([{ status: "loading", data: null }]);
    await vi.advanceTimersByTimeAsync(0);
    expect(h.urls).toEqual(["/liq/liquidity?interval=5m&from=0"]);
    expect(h.last().data!.columns).toHaveLength(2);

    // The column before the newest is asked again: it may have been read before its candle's last window.
    h.reply(() => answer([rawColumn(0, { coverage: 0.9 }), rawColumn(1, { coverage: 0.5 }), rawColumn(2, { coverage: 0.1 })]));
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(h.urls[1]).toBe(`/liq/liquidity?interval=5m&from=${T0}`);
    expect(h.last().data!.columns.map((c) => c.coverage)).toEqual([0.9, 0.5, 0.1]); // both replaced by what the server says now
    await vi.advanceTimersByTimeAsync(POLL_MS - 1);
    expect(h.urls).toHaveLength(2);
    h.poller.stop();
  });

  it("when the server stops answering keeps the history, drops 'now' and waits longer each time", async () => {
    const h = harness();
    h.poller.start();
    await vi.advanceTimersByTimeAsync(0);
    h.reply(() => { throw new Error("connection refused"); });
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(h.last().status).toBe("unavailable");
    expect(h.last().data!.columns).toHaveLength(2);
    expect(h.last().data!.now).toBeNull();
    await vi.advanceTimersByTimeAsync(POLL_MS); // second failure, after 10 s
    expect(h.urls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(POLL_MS); // third comes only after 20 s
    expect(h.urls).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(10 * RETRY_MAX_MS);
    const calls = h.urls.length;
    await vi.advanceTimersByTimeAsync(RETRY_MAX_MS);
    expect(h.urls.length).toBe(calls + 1); // ceiling: one a minute
    h.reply(() => answer([rawColumn(1)]));
    await vi.advanceTimersByTimeAsync(RETRY_MAX_MS);
    expect(h.last().status).toBe("ok");
    h.poller.stop();
  });

  it("a malformed answer counts as no answer; with nothing loaded there is nothing to show", async () => {
    const h = harness();
    h.reply(() => ({ band: 10, columns: "nope" }));
    h.poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(h.last()).toEqual({ status: "unavailable", data: null });
    h.poller.stop();
  });

  it("asks nothing after stop", async () => {
    const h = harness();
    h.poller.start();
    await vi.advanceTimersByTimeAsync(0);
    h.poller.stop();
    await vi.advanceTimersByTimeAsync(10 * POLL_MS);
    expect(h.urls).toHaveLength(1);
  });
});
