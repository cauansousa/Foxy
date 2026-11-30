import { describe, expect, it } from "vitest";
import { exitTimeline, formatBpsPercent, formatCountdown, isOppositeSide, parseSlippagePercent } from "./exit";

describe("exitTimeline", () => {
  const t0 = 1_000_000n;
  it("follows the contract's boundaries", () => {
    expect(exitTimeline(t0, t0).phase).toBe("waiting");
    expect(exitTimeline(t0, t0 + 599n).phase).toBe("waiting");
    expect(exitTimeline(t0, t0 + 600n).phase).toBe("takeable"); // ready at exactly the delay
    expect(exitTimeline(t0, t0 + 14_399n).phase).toBe("takeable");
    expect(exitTimeline(t0, t0 + 14_400n).phase).toBe("forceable");
    expect(exitTimeline(t0, t0 + 259_200n).phase).toBe("forceable"); // still good at exactly three days
    expect(exitTimeline(t0, t0 + 259_201n).phase).toBe("expired");
  });
  it("gives the three moments", () => {
    expect(exitTimeline(t0, t0)).toMatchObject({ takeableAt: t0 + 600n, forceableAt: t0 + 14_400n, expiresAt: t0 + 259_200n });
  });
});

describe("formatCountdown", () => {
  it.each([
    [0n, "agora"],
    [-5n, "agora"],
    [45n, "45 s"],
    [60n, "1 min"],
    [560n, "9 min 20 s"],
    [3_600n, "1 h"],
    [11_520n, "3 h 12 min"],
    [86_400n, "1 d"],
    [183_600n, "2 d 3 h"],
  ])("%s -> %s", (seconds, text) => expect(formatCountdown(seconds)).toBe(text));
});

describe("parseSlippagePercent", () => {
  it("accepts comma or dot, up to two decimals, within the band", () => {
    expect(parseSlippagePercent("0", 500n)).toEqual({ ok: true, bps: 0 });
    expect(parseSlippagePercent(" 0,5 ", 500n)).toEqual({ ok: true, bps: 50 });
    expect(parseSlippagePercent("1.25", 500n)).toEqual({ ok: true, bps: 125 });
    expect(parseSlippagePercent("5", 500n)).toEqual({ ok: true, bps: 500 });
  });
  it("rejects everything else", () => {
    expect(parseSlippagePercent("", 500n).ok).toBe(false);
    expect(parseSlippagePercent("5,01", 500n)).toEqual({ ok: false, error: "O desconto máximo é 5%." });
    expect(parseSlippagePercent("0,125", 500n).ok).toBe(false);
    expect(parseSlippagePercent("-1", 500n).ok).toBe(false);
    expect(parseSlippagePercent("abc", 500n).ok).toBe(false);
    expect(parseSlippagePercent("1e2", 500n).ok).toBe(false);
  });
});

describe("formatBpsPercent", () => {
  it.each([
    [0, "0"],
    [25, "0,25"],
    [150, "1,5"],
    [500, "5"],
  ])("%s bps -> %s", (bps, text) => expect(formatBpsPercent(bps)).toBe(text));
});

describe("isOppositeSide", () => {
  it("needs two non-zero positions of different sign", () => {
    expect(isOppositeSide(1n, -1n)).toBe(true);
    expect(isOppositeSide(-3n, 2n)).toBe(true);
    expect(isOppositeSide(1n, 2n)).toBe(false);
    expect(isOppositeSide(1n, 0n)).toBe(false);
    expect(isOppositeSide(0n, -1n)).toBe(false);
  });
});
