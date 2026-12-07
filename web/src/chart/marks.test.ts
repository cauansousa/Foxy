import { describe, expect, it } from "vitest";
import type { OverlayMark, OverlaySide } from "../overlay";
import { drawMarks, LABEL_GAP_CANDLES, LABELLED_MARKS, marksAt } from "./marks";

const STEP = 300_000;
const mark = (i: number, side: OverlaySide, label = `m${i}`, provisional = false): OverlayMark => ({ openTime: i * STEP, side, label, provisional });

const G = LABEL_GAP_CANDLES;

describe("drawMarks", () => {
  it("draws every mark, with text only on the newest ones", () => {
    // Far apart, so only the limit decides.
    const marks = Array.from({ length: 40 }, (_, i) => mark(i * G, i % 2 ? "up" : "down"));
    const drawn = drawMarks(marks, STEP);
    expect(drawn).toHaveLength(40);
    expect(drawn.map((d) => d.openTime)).toEqual(marks.map((m) => m.openTime));
    expect(drawn.filter((d) => d.text !== undefined).map((d) => d.text)).toEqual(marks.slice(-LABELLED_MARKS).map((m) => m.label));
    // The old ones keep their arrow, side and place.
    expect(drawn[0]).toEqual({ openTime: 0, position: "aboveBar", shape: "arrowDown", color: "#ff6b81", size: 1 });
    expect(drawn[1]).toMatchObject({ position: "belowBar", shape: "arrowUp", color: "#2ebd85" });
  });

  it("of two labels on the same side in neighbouring candles only the newer keeps its text", () => {
    // The usual pair: a mark and, on the next candle, another of the same side.
    const drawn = drawMarks([mark(10, "down", "saída"), mark(11, "down", "depois")], STEP);
    expect(drawn.map((d) => d.text)).toEqual([undefined, "depois"]);
    expect(drawn[0]).toMatchObject({ shape: "arrowDown", position: "aboveBar" }); // still drawn
  });

  it("no two labels on the same side are ever closer than the gap, whatever the marks", () => {
    const marks = Array.from({ length: 200 }, (_, i) => mark(i, i % 3 === 0 ? "up" : "down"));
    const drawn = drawMarks(marks, STEP, 50);
    for (const position of ["aboveBar", "belowBar"] as const) {
      const times = drawn.filter((d) => d.text !== undefined && d.position === position).map((d) => d.openTime);
      expect(times.length).toBeGreaterThan(1);
      for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeGreaterThanOrEqual(G * STEP);
    }
    expect(drawn.at(-1)!.text).toBe("m199"); // the newest always has its text
  });

  it("labels on opposite sides do not hide each other: one is above the candles, the other below", () => {
    expect(drawMarks([mark(10, "down"), mark(11, "up")], STEP).map((d) => d.text)).toEqual(["m10", "m11"]);
  });

  it("the gap is counted in candles of the interval on screen", () => {
    const hourApart = [mark(0, "up", "a"), { ...mark(0, "up", "b"), openTime: G * STEP }];
    expect(drawMarks(hourApart, STEP).map((d) => d.text)).toEqual(["a", "b"]); // exactly the gap in 5-minute candles
    expect(drawMarks(hourApart, 3_600_000).map((d) => d.text)).toEqual([undefined, "b"]); // about one hourly candle
    expect(drawMarks([mark(0, "up", "a"), mark(G - 1, "up", "b")], STEP).map((d) => d.text)).toEqual([undefined, "b"]);
  });

  it("with few marks far apart all of them keep their text", () => {
    expect(drawMarks([mark(0, "up"), mark(G, "up")], STEP).map((d) => d.text)).toEqual(["m0", `m${G}`]);
  });

  it("a mark without a side is a small dim dot with no text, and does not take a labelled place", () => {
    const marks = [mark(0, "up"), ...Array.from({ length: 30 }, (_, i) => mark(i + 1, "none")), mark(31, "down")];
    const drawn = drawMarks(marks, STEP, 2);
    expect(drawn.filter((d) => d.shape === "circle")).toHaveLength(30);
    for (const d of drawn.filter((x) => x.shape === "circle")) {
      expect(d.text).toBeUndefined();
      expect(d.size).toBeLessThan(1);
    }
    expect(drawn[0]!.text).toBe("m0");
    expect(drawn[31]!.text).toBe("m31");
  });

  it("two marks on one candle are both drawn, with text: the chart stacks them", () => {
    const drawn = drawMarks([mark(5, "down", "primeira"), mark(5, "down", "segunda")], STEP);
    expect(drawn.map((d) => [d.openTime, d.text])).toEqual([[5 * STEP, "primeira"], [5 * STEP, "segunda"]]);
  });

  it("a provisional mark is amber and says so", () => {
    expect(drawMarks([mark(0, "up", "x", true)], STEP)[0]).toMatchObject({ color: "#e3a93c", text: "x (provisório)" });
  });
});

describe("marksAt", () => {
  it("gives the full text of every mark of a candle, whatever the chart shows", () => {
    const marks = [mark(1, "none", "fraca"), mark(2, "down", "a"), mark(2, "up", "b", true), mark(3, "up", "c")];
    expect(marksAt(marks, 2 * STEP)).toEqual(["a", "b (provisório)"]);
    expect(marksAt(marks, STEP)).toEqual(["fraca"]);
    expect(marksAt(marks, 9 * STEP)).toEqual([]);
  });
});
