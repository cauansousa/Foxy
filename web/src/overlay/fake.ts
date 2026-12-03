// A deliberately silly overlay used by the tests of this folder: one line at
// the last closed price, a mark on every closed candle that moved, one phrase.
// It has nothing to do with the real indicators and must stay that way: no
// test in web/ may load the private module or keep output produced by it.

import type { OverlayInput, OverlayMark, OverlayModule } from "./contract";

export const FAKE_MIN_CLOSED = 3;

export const fakeOverlay: OverlayModule = {
  marker: "fake-overlay",
  compute({ candles }: OverlayInput) {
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
      phrases: [{ openTime: last.openTime, text: `Fechou em ${last.close}.` }],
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
