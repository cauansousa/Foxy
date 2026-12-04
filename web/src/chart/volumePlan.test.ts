import { describe, expect, it } from "vitest";
import { CUT_MARK, planProfile } from "./volumePlan";
import { bandQty } from "./VolumePanel";

// 1 USDT = 1 px, price 1000 at y = 0, growing downwards.
const yOf = (price: number) => 1000 - price;

describe("planProfile", () => {
  it("draws a bar whose length is the quantity over the full-bar quantity, whatever the largest band is", () => {
    const small = planProfile([[500, 25]], 10, 100, yOf, 0, 80, 1000);
    expect(small.bars).toEqual([{ x: 0, y: 490, w: 20, h: 9 }]);
    // The same band next to a much larger one keeps its length: the scale is absolute.
    const beside = planProfile([[500, 25], [510, 100]], 10, 100, yOf, 0, 80, 1000);
    expect(beside.bars[0]).toEqual(small.bars[0]);
    expect(beside.bars[1]?.w).toBe(80);
    expect(beside.cut).toEqual([]);
  });

  it("cuts a larger quantity at full length and marks its tip", () => {
    const plan = planProfile([[500, 250]], 10, 100, yOf, 0, 80, 1000);
    expect(plan.bars[0]?.w).toBe(80);
    expect(plan.cut).toEqual([{ x: 80 - CUT_MARK, y: 490, w: CUT_MARK, h: 9 }]);
  });

  it("a thin window draws short bars", () => {
    const plan = planProfile([[500, 1]], 10, 250, yOf, 0, 100, 1000);
    expect(plan.bars[0]?.w).toBeCloseTo(0.4);
  });

  it("leaves out bands outside the view and empty ones", () => {
    const plan = planProfile([[-50, 10], [500, 0], [500, 10], [1200, 10]], 10, 100, yOf, 0, 80, 1000);
    expect(plan.bars).toHaveLength(1);
    expect(plan.bars[0]?.y).toBe(490);
  });

  it("starts at the left edge given and keeps bands whole when they are thin on screen", () => {
    const thin = (price: number) => (1000 - price) / 10;
    const plan = planProfile([[500, 50]], 10, 100, thin, 4, 80, 100);
    expect(plan.bars).toEqual([{ x: 4, y: 49, w: 40, h: 1 }]);
    expect(plan.cut).toEqual([]);
  });

  it("zoomed out, a pixel row that holds several bands shows the largest once", () => {
    const tiny = (price: number) => (1000 - price) / 40;
    const plan = planProfile([[500, 10], [510, 50], [520, 30], [540, 20]], 10, 100, tiny, 0, 80, 100);
    // 500..530 share row 12 (y from 11.75 to 12.5 → rows 11/12); every row appears once.
    const ys = plan.bars.map((b) => b.y);
    expect(new Set(ys).size).toBe(ys.length);
    expect(Math.max(...plan.bars.map((b) => b.w))).toBe(40);
    expect(plan.bars.every((b) => b.h === 1)).toBe(true);
  });

  it("draws nothing without a scale", () => {
    expect(planProfile([[500, 50]], 10, 0, yOf, 0, 80, 1000).bars).toEqual([]);
    expect(planProfile([[500, 50]], 10, 100, yOf, 0, 0, 1000).bars).toEqual([]);
  });
});

describe("bandQty", () => {
  it("drops the decimals of a band that is still approximate", () => {
    expect(bandQty(123.456, true)).toBe("≈ 123");
    expect(bandQty(123.456, false)).toBe("123,46");
  });
});
