// A deliberately silly overlay used by the tests of this folder: one line at
// the last closed price, a mark on every closed candle that moved, one phrase.
// It has nothing to do with the real indicators and must stay that way: no
// test in web/ may load the private module or keep output produced by it.

import type { OverlayInput, OverlayMark, OverlayModule, OverlayPhrase } from "./contract";

export const FAKE_MIN_CLOSED = 3;
/** Candles the fake blocks look at: a fixed window, so a short page and a long one say the same. */
export const FAKE_WINDOW = 10;

export const fakeOverlay: OverlayModule = {
  marker: "fake-overlay",
  compute({ candles, book, hourly }: OverlayInput) {
    const closed = candles.filter((c) => c.closed);
    const empty = { lines: [], marks: [], phrases: [] };
    if (closed.length < FAKE_MIN_CLOSED) return { status: "warming", ...empty, notices: ["fake: poucos candles"] };
    const last = closed[closed.length - 1]!;
    const marks: OverlayMark[] = closed
      .filter((c) => c.close !== c.open)
      .map((c) => ({ openTime: c.openTime, side: Number(c.close) > Number(c.open) ? "up" : "down", label: "fake", provisional: false }));
    const forming = candles[candles.length - 1]!;
    if (!forming.closed) marks.push({ openTime: forming.openTime, side: "none", label: "fake?", provisional: true });
    return {
      status: "ok",
      lines: [{ price: Number(last.close), label: "último fechamento", from: closed[0]!.openTime, to: null, side: "none" }],
      marks,
      phrases: [{ openTime: last.openTime, text: `Fechou em ${last.close}.` }, ...fakeBlocks(closed, last.openTime, book, hourly)],
      notices: ["fake: aviso do módulo"],
      // Made-up levels: 1% and 2% away from the last close, nothing more.
      levels: {
        price: Number(last.close),
        dayRange: Number(last.close) / 50,
        above: [1, 2].map((pct) => ({ price: Number(last.close) * (1 + pct / 100), names: [`fake +${pct}`], distancePct: pct, distanceDays: pct / 2 })),
        below: [{ price: Number(last.close) * 0.99, names: ["fake -1", "fake colado"], distancePct: 1, distanceDays: 0.5 }],
      },
    };
  },
};

/** Blocks as silly as the rest: sums over a fixed window of candles, of book columns and of hours. */
function fakeBlocks(closed: readonly OverlayInput["candles"][number][], lastOpenTime: number, book: OverlayInput["book"], hourly: OverlayInput["hourly"]): OverlayPhrase[] {
  const out: OverlayPhrase[] = [];
  const window = closed.slice(-FAKE_WINDOW);
  if (window.length === FAKE_WINDOW) out.push({ openTime: lastOpenTime, block: "fake fechamentos", text: `soma ${window.reduce((s, c) => s + Number(c.close), 0)}` });
  else out.push({ openTime: lastOpenTime, block: "fake fechamentos", text: "sem dado" });
  const columns = book?.columns.filter((c) => c.openTime <= lastOpenTime).slice(-FAKE_WINDOW) ?? [];
  const whole = columns.length === FAKE_WINDOW && columns[columns.length - 1]!.openTime === lastOpenTime && columns.every((c, i) => i === 0 || c.openTime - columns[i - 1]!.openTime === columns[1]!.openTime - columns[0]!.openTime);
  const qty = (side: readonly (readonly [number, number])[]) => side.reduce((s, b) => s + b[1], 0);
  out.push({ openTime: lastOpenTime, block: "fake livro", text: whole ? `compra ${columns.reduce((s, c) => s + qty(c.bids), 0)} venda ${columns.reduce((s, c) => s + qty(c.asks), 0)}` : "fake livro: sem livro para este candle" });
  if (hourly) out.push({ openTime: lastOpenTime, block: "fake horas", text: `${hourly.filter((h) => h.openTime <= lastOpenTime).slice(-3).length} horas` });
  return out;
}
