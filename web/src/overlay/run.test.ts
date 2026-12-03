import { describe, expect, it } from "vitest";
import type { Candle } from "../marketdata";
import type { OverlayModule, OverlayOutput } from "./contract";
import { fakeOverlay } from "./fake";
import { loadOverlay } from "./load";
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
    expect(view.phrases).toEqual([{ openTime: T0 + 4 * STEP, text: "Fechou em 104." }]);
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
