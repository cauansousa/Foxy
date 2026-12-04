import { describe, expect, it } from "vitest";
import type { Candle } from "../marketdata";
import type { OverlayModule, OverlayOutput } from "./contract";
import { fakeOverlay } from "./fake";
import { loadOverlay } from "./load";
import { closedBook } from "./book";
import type { RecordedColumn } from "./book";
import { readerGap, readerRecord } from "./record";
import { drawKey, runOverlay } from "./run";

const STEP = 300_000;
const T0 = Date.UTC(2026, 11, 2, 12, 0, 0);

function candle(i: number, closed = true, close = String(100 + i)): Candle {
  return { source: "binance-spot", symbol: "BTCUSDT", interval: "5m", openTime: T0 + i * STEP, open: "100", high: "200", low: "50", close, volume: "1", closed };
}
/** n closed candles followed by the forming one. */
const series = (n: number) => [...Array.from({ length: n }, (_, i) => candle(i)), candle(n, false)];
const base = { daily: [], interval: "5m" as const, tickSize: "0.01" };
const answering = (out: unknown): OverlayModule => ({ marker: "x", compute: () => out as OverlayOutput });
const ok = (extra: Partial<OverlayOutput>) => answering({ status: "ok", lines: [], marks: [], phrases: [], notices: [], ...extra });

describe("runOverlay", () => {
  it("shows lines, marks and phrases of a module that follows the contract", () => {
    const view = runOverlay(fakeOverlay, { ...base, candles: series(5) });
    if (view.kind !== "ok") throw new Error(view.kind);
    expect(view.lines).toEqual([{ price: 104, label: "último fechamento", from: T0, to: null, side: "none" }]);
    expect(view.marks).toHaveLength(5); // candle 0 did not move; 4 closed + the forming one
    expect(view.marks.filter((m) => m.provisional)).toEqual([{ openTime: T0 + 5 * STEP, side: "none", label: "fake?", provisional: true }]);
    expect(view.phrases.filter((p) => p.block === undefined)).toEqual([{ openTime: T0 + 4 * STEP, text: "Fechou em 104." }]);
    expect(view.notices).toEqual(["fake: aviso do módulo"]);
  });

  it("gives the module the whole series, the daily candles, the tick and the day cut", () => {
    let seen: unknown;
    const spy: OverlayModule = { marker: "x", compute: (input) => ((seen = input), fakeOverlay.compute(input)) };
    const candles = series(4);
    const daily = [candle(-300)];
    runOverlay(spy, { candles, daily, interval: "5m", tickSize: "0.01" });
    expect(seen).toEqual({ candles, daily, interval: "5m", tickSize: "0.01", dayCutUtcMs: 3 * 3_600_000 });
  });

  it("waits while there are no candles or no tick size", () => {
    expect(runOverlay(fakeOverlay, { ...base, candles: [] }).kind).toBe("waiting");
    expect(runOverlay(fakeOverlay, { ...base, candles: series(5), tickSize: undefined }).kind).toBe("waiting");
  });

  it("says warming when the module has too little history, and shows nothing else", () => {
    expect(runOverlay(fakeOverlay, { ...base, candles: series(2) })).toEqual({ kind: "warming", notices: ["fake: poucos candles"] });
  });

  it("a hole in the series suspends everything without calling the module, and filling it brings it back", () => {
    let calls = 0;
    const counting: OverlayModule = { marker: "x", compute: (i) => (calls++, fakeOverlay.compute(i)) };
    const full = series(8);
    const holed = full.filter((_, i) => i !== 3);
    expect(runOverlay(counting, { ...base, candles: holed })).toEqual({ kind: "incomplete" });
    expect(calls).toBe(0);
    expect(runOverlay(counting, { ...base, candles: full }).kind).toBe("ok");
    expect(calls).toBe(1);
  });

  it("an unfinished candle in the middle of the series is also incomplete", () => {
    const candles = series(6).map((c, i) => (i === 2 ? { ...c, closed: false } : c));
    expect(runOverlay(fakeOverlay, { ...base, candles }).kind).toBe("incomplete");
  });

  it("the module may also call the series incomplete", () => {
    expect(runOverlay(answering({ status: "incomplete", lines: [{ price: 1, label: "a", from: T0, to: null }] }), { ...base, candles: series(5) })).toEqual({ kind: "incomplete" });
  });

  it("a module that throws or answers nonsense fails closed", () => {
    const throwing: OverlayModule = { marker: "x", compute: () => { throw new Error("boom"); } };
    for (const m of [throwing, answering(null), answering("ok"), answering({ status: "great" }), answering({})]) {
      expect(runOverlay(m, { ...base, candles: series(5) })).toEqual({ kind: "failed" });
    }
  });

  it("never shows a fixed mark on the forming candle, nor a phrase about it", () => {
    const forming = T0 + 5 * STEP;
    const view = runOverlay(
      ok({
        marks: [
          { openTime: forming, side: "up", label: "fixa?", provisional: false },
          { openTime: T0 + STEP, side: "down", label: "fechada", provisional: true },
        ],
        phrases: [
          { openTime: forming, text: "sobre o candle aberto" },
          { openTime: T0 + 4 * STEP, text: "sobre o fechado" },
        ],
      }),
      { ...base, candles: series(5) },
    );
    if (view.kind !== "ok") throw new Error(view.kind);
    expect(view.marks).toEqual([
      { openTime: T0 + STEP, side: "down", label: "fechada", provisional: false },
      { openTime: forming, side: "up", label: "fixa?", provisional: true },
    ]);
    expect(view.phrases).toEqual([{ openTime: T0 + 4 * STEP, text: "sobre o fechado" }]);
  });

  it("keeps every mark of a candle that has more than one, in the order given", () => {
    const t = T0 + 2 * STEP;
    const view = runOverlay(
      ok({
        marks: [
          { openTime: T0 + 3 * STEP, side: "up", label: "depois", provisional: false },
          { openTime: t, side: "down", label: "primeira", provisional: false },
          { openTime: t, side: "up", label: "segunda", provisional: false },
          { openTime: t, side: "up", label: "segunda", provisional: false },
        ],
      }),
      { ...base, candles: series(5) },
    );
    if (view.kind !== "ok") throw new Error(view.kind);
    expect(view.marks.map((m) => [m.openTime, m.label])).toEqual([
      [t, "primeira"],
      [t, "segunda"],
      [t, "segunda"],
      [T0 + 3 * STEP, "depois"],
    ]);
  });

  it("drops what is outside the contract instead of drawing it", () => {
    const view = runOverlay(
      ok({
        lines: [
          { price: Number.NaN, label: "sem preço", from: T0, to: null, side: "up" },
          { price: 10, label: "", from: T0, to: null, side: "up" },
          { price: 11, label: "já acabou", from: T0, to: T0 + 2 * STEP, side: "up" },
          { price: 12, label: "ainda não começou", from: T0 + 99 * STEP, to: null, side: "up" },
          { price: 13, label: "vale", from: T0, to: T0 + 99 * STEP, side: "sideways" as never },
        ],
        marks: [{ openTime: T0 - STEP, side: "up", label: "candle que não existe", provisional: false }, null as never],
        phrases: [{ openTime: T0 - STEP, text: "candle que não existe" }, { openTime: T0, text: "   " }],
        notices: ["ok", 7 as never, ""],
      }),
      { ...base, candles: series(5) },
    );
    expect(view).toEqual({ kind: "ok", lines: [{ price: 13, label: "vale", from: T0, to: T0 + 99 * STEP, side: "none" }], marks: [], phrases: [], notices: ["ok"], levels: undefined });
  });

  it("drawKey changes only when lines or marks change", () => {
    const a = runOverlay(fakeOverlay, { ...base, candles: series(5) });
    const moved = [...series(5).slice(0, 5), candle(5, false, "999")]; // only the forming candle moved
    const b = runOverlay(fakeOverlay, { ...base, candles: moved });
    expect(drawKey(a)).toBe(drawKey(b));
    expect(drawKey(runOverlay(fakeOverlay, { ...base, candles: series(6) }))).not.toBe(drawKey(a));
    expect(drawKey({ kind: "incomplete" })).toBe("");
  });
});

describe("loadOverlay", () => {
  it("off when not asked for; missing when asked for and the folder is not there", async () => {
    expect(await loadOverlay(false, [async () => fakeOverlay])).toEqual({ kind: "off" });
    expect(await loadOverlay(true, [])).toEqual({ kind: "missing" });
  });

  it("ready with a module of the agreed shape", async () => {
    const loaded = await loadOverlay(true, [async () => ({ ...fakeOverlay, somethingElse: 1 })]);
    expect(loaded).toEqual({ kind: "ready", module: { marker: "fake-overlay", compute: fakeOverlay.compute } });
  });

  it("broken when the file does not load or is not the agreed shape", async () => {
    expect(await loadOverlay(true, [async () => { throw new Error("syntax"); }])).toEqual({ kind: "broken" });
    expect(await loadOverlay(true, [async () => ({ compute: () => null })])).toEqual({ kind: "broken" });
    expect(await loadOverlay(true, [async () => ({ marker: "x" })])).toEqual({ kind: "broken" });
  });
});

describe("levels", () => {
  it("hands the module's levels to the screen as sent, and none when it sends none", () => {
    const view = runOverlay(fakeOverlay, { ...base, candles: series(5) });
    if (view.kind !== "ok") throw new Error(view.kind);
    expect(view.levels?.above.map((l) => l.distancePct)).toEqual([1, 2]);
    expect(view.levels?.below[0]?.names).toEqual(["fake -1", "fake colado"]);
    const bare: OverlayModule = { marker: "x", compute: (input) => ({ ...fakeOverlay.compute(input), levels: undefined }) };
    const none = runOverlay(bare, { ...base, candles: series(5) });
    expect(none.kind === "ok" && none.levels).toBeUndefined();
  });
});

describe("blocks of the reader", () => {
  // Invented book: one band each side, quantities that differ per candle.
  const column = (i: number, extra: Partial<RecordedColumn> = {}): RecordedColumn => ({ openTime: T0 + i * STEP, coverage: 1, from: 90, to: 110, bids: [[90, i + 1]], asks: [[100, 2 * i + 1]], closed: true, near: { pct: 0.4, coverage: 1, bids: i, asks: 2 * i }, ...extra });
  /** n columns; the newest is the one the recorder has not called final yet. */
  const recorded = (n: number, finalUpTo = n) => ({ band: 10, columns: Array.from({ length: n }, (_, i) => column(i, { closed: i < finalUpTo })) });
  const blocksOf = (view: ReturnType<typeof runOverlay>) => {
    if (view.kind !== "ok") throw new Error(view.kind);
    return view.phrases.filter((p) => p.block !== undefined);
  };

  it("a series cut at 150 candles and at 500 gives the same blocks for the last closed candle", () => {
    const long = series(500);
    const book = recorded(501); // the recorder also has a column for the forming candle
    const short = long.slice(-151);
    const hourly = Array.from({ length: 200 }, (_, i) => ({ ...candle(0), interval: "1h" as const, openTime: T0 + 500 * STEP - (200 - i) * 3_600_000 }));
    const a = blocksOf(runOverlay(fakeOverlay, { ...base, candles: long, hourly, book: closedBook(book, long) }));
    const b = blocksOf(runOverlay(fakeOverlay, { ...base, candles: short, hourly, book: closedBook(book, short) }));
    expect(a).toEqual(b);
    expect(a.map((p) => p.block)).toEqual(["fake fechamentos", "fake livro", "fake horas"]);
    expect(a.every((p) => p.openTime === T0 + 499 * STEP)).toBe(true);
    expect(a[1]?.text).toMatch(/^compra \d+ venda \d+$/);
  });

  it("never hands over the column of the forming candle, nor of a candle that is not in the series", () => {
    const candles = series(20);
    const book = closedBook({ band: 10, columns: [column(-5), ...recorded(21).columns] }, candles);
    expect(book?.columns.map((c) => c.openTime)).toEqual(Array.from({ length: 20 }, (_, i) => T0 + i * STEP));
    expect(closedBook(null, candles)).toBeUndefined();
  });

  it("holds back a column the recorder has not called final, even when its candle is closed here, and passes the near totals as they came", () => {
    const candles = series(20);
    const book = closedBook({ band: 10, columns: [...recorded(19).columns, column(19, { closed: false })] }, candles);
    expect(book?.columns).toHaveLength(19);
    expect(book?.columns[18]).toEqual({ openTime: T0 + 18 * STEP, coverage: 1, from: 90, to: 110, bids: [[90, 19]], asks: [[100, 37]], near: { pct: 0.4, coverage: 1, bids: 18, asks: 36 } });
    // No near totals measured: the field is simply not there.
    const bare = closedBook({ band: 10, columns: [column(0, { near: null })] }, candles);
    expect(bare?.columns[0] && "near" in bare.columns[0]).toBe(false);
    expect(bare?.columns[0] && "closed" in bare.columns[0]).toBe(false);
  });

  it("the book block turns into its state line while the column of the last closed candle has not arrived, and back", () => {
    const candles = series(30);
    const late = closedBook(recorded(29), candles); // column of candle 29 still missing
    const there = closedBook(recorded(30), candles);
    const line = (book: typeof late) => blocksOf(runOverlay(fakeOverlay, { ...base, candles, book })).find((p) => p.block === "fake livro")?.text;
    expect(line(late)).toBe("fake livro: sem livro para este candle");
    expect(line(undefined)).toBe("fake livro: sem livro para este candle");
    expect(line(there)).toMatch(/^compra/);
    // The same once it arrived, whether the page saw the gap or was loaded afterwards.
    expect(line(there)).toBe(line(closedBook(recorded(31), candles)));
  });

  it("gives the module the hourly candles and the book only when there are any", () => {
    let seen: Record<string, unknown> = {};
    const spy: OverlayModule = { marker: "x", compute: (input) => ((seen = input as never), fakeOverlay.compute(input)) };
    const candles = series(12);
    runOverlay(spy, { ...base, candles });
    expect("book" in seen || "hourly" in seen).toBe(false);
    const book = closedBook(recorded(12), candles);
    runOverlay(spy, { ...base, candles, hourly: [], book });
    expect(seen.book).toBe(book);
    expect(seen.hourly).toEqual([]);
  });

  it("shows one line per block, keeps the title as sent and drops a block phrase about the forming candle", () => {
    const candles = series(5);
    const closed = T0 + 4 * STEP;
    const view = runOverlay(
      ok({
        phrases: [
          { openTime: closed, text: "a", block: "um" },
          { openTime: closed, text: "b", block: "um" },
          { openTime: closed, text: "c", block: " dois " },
          { openTime: T0 + 5 * STEP, text: "d", block: "três" },
          { openTime: closed, text: "e", block: 7 as never },
          { openTime: closed, text: "f", block: "" },
        ],
      }),
      { ...base, candles },
    );
    if (view.kind !== "ok") throw new Error(view.kind);
    expect(view.phrases).toEqual([
      { openTime: closed, text: "a", block: "um" },
      { openTime: closed, text: "c", block: "dois" },
      { openTime: closed, text: "e" },
      { openTime: closed, text: "f" },
    ]);
  });
});

describe("readerRecord", () => {
  const reader = { version: "v-test", thresholdsSha256: "abc" };
  it("keeps the blocks exactly as shown, with the version they came from", () => {
    const view = runOverlay(fakeOverlay, { ...base, candles: series(12) });
    const rec = readerRecord(view, "5m", reader, false, 42);
    expect(rec).toEqual({
      at: 42,
      interval: "5m",
      openTime: T0 + 11 * STEP,
      version: "v-test",
      thresholdsSha256: "abc",
      bookColumn: false,
      blocks: [
        { block: "fake fechamentos", text: "soma 1065" },
        { block: "fake livro", text: "fake livro: sem livro para este candle" },
      ],
    });
  });
  it("records nothing when no block is shown", () => {
    expect(readerRecord(runOverlay(fakeOverlay, { ...base, candles: [] }), "5m", reader, false, 1)).toBeUndefined();
    expect(readerRecord(runOverlay(ok({ phrases: [{ openTime: T0, text: "sem bloco" }] }), { ...base, candles: series(3) }), "5m", reader, true, 1)).toBeUndefined();
  });
});

describe("readerGap", () => {
  it("marks the candles that were not read between two readings", () => {
    expect(readerGap("5m", STEP, T0, T0 + 4 * STEP, 9)).toEqual({ at: 9, interval: "5m", gap: true, firstMissing: T0 + STEP, lastMissing: T0 + 3 * STEP, candles: 3 });
    expect(readerGap("5m", STEP, T0, T0 + 2 * STEP, 9)?.candles).toBe(1);
  });
  it("marks nothing for neighbours, a repeated candle or a first reading", () => {
    expect(readerGap("5m", STEP, T0, T0 + STEP, 9)).toBeUndefined();
    expect(readerGap("5m", STEP, T0, T0, 9)).toBeUndefined();
    expect(readerGap("5m", STEP, undefined, T0, 9)).toBeUndefined();
    expect(readerGap("5m", STEP, 0, T0, 9)).toBeUndefined();
  });
});
