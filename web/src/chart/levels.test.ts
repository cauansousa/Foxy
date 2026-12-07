import { describe, expect, it } from "vitest";
import { MAX_LEVELS_PER_SIDE, readLevels } from "../overlay";
import { levelDays, levelNames, levelPct } from "./levels";

// Made-up levels only: no test in web/ may keep output of the private module.
const item = (price: number, extra: Record<string, unknown> = {}) => ({ price, names: [`n${price}`], distancePct: 1.5, distanceDays: 0.25, ...extra });

describe("readLevels", () => {
  it("keeps the order sent and does not sort", () => {
    const out = readLevels({ price: 100, dayRange: 4, above: [item(130), item(110), item(120)], below: [item(90), item(95)] });
    expect(out?.above.map((l) => l.price)).toEqual([130, 110, 120]);
    expect(out?.below.map((l) => l.price)).toEqual([90, 95]);
    expect(out?.price).toBe(100);
    expect(out?.dayRange).toBe(4);
  });

  it("drops what is past the fourth of a side", () => {
    const out = readLevels({ above: [1, 2, 3, 4, 5, 6].map((p) => item(p)), below: [] });
    expect(out?.above).toHaveLength(MAX_LEVELS_PER_SIDE);
    expect(out?.above.map((l) => l.price)).toEqual([1, 2, 3, 4]);
  });

  it("drops items that are not the contract and keeps the rest", () => {
    const out = readLevels({
      above: [item(110), { price: "110" }, item(NaN), item(111, { names: [] }), item(112, { names: [""] }), item(113, { distancePct: -1 }), null, item(114, { distanceDays: null }), item(115, { distanceDays: "x" })],
      below: "nope",
    });
    expect(out?.above.map((l) => l.price)).toEqual([110, 114, 115]);
    expect(out?.above.map((l) => l.distanceDays)).toEqual([0.25, null, null]);
    expect(out?.below).toEqual([]);
  });

  it("keeps every name of a joined level, in order", () => {
    const out = readLevels({ above: [item(110, { names: ["a", "b", 3, "c"] })], below: [] });
    expect(out?.above[0]?.names).toEqual(["a", "b", "c"]);
  });

  it("reads the flat form too", () => {
    const out = readLevels([item(110, { side: "above", openTime: 5 }), item(90, { side: "below", openTime: 5 }), item(80, { side: "sideways" })]);
    expect(out?.above.map((l) => l.price)).toEqual([110]);
    expect(out?.below.map((l) => l.price)).toEqual([90]);
    expect(out?.openTime).toBe(5);
  });

  it("answers nothing when there is nothing to show", () => {
    expect(readLevels(undefined)).toBeUndefined();
    expect(readLevels("x")).toBeUndefined();
    expect(readLevels({ above: [], below: [] })).toBeUndefined();
    expect(readLevels({ above: [{ price: 1 }] })).toBeUndefined();
  });

  it("ignores a reference price or range that is not a positive number", () => {
    const out = readLevels({ price: -1, dayRange: "2", above: [item(1)], below: [] });
    expect(out?.price).toBeUndefined();
    expect(out?.dayRange).toBeUndefined();
  });
});

describe("level text", () => {
  const l = { price: 110, names: ["máxima de ontem", "outro"], distancePct: 1.234, distanceDays: 0.456 };
  it("lists every name without stress or count", () => {
    expect(levelNames(l)).toBe("máxima de ontem · outro");
  });
  it("writes the two distances", () => {
    expect(levelPct(l)).toBe("1,23%");
    expect(levelDays(l)).toBe("0,46");
    expect(levelDays({ ...l, distanceDays: null })).toBe("–");
  });
});
