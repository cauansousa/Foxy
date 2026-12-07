import { describe, expect, it } from "vitest";
import { heatFileOf } from "./heatFiles";

describe("heatFileOf", () => {
  it("answers only the known names", () => {
    expect(heatFileOf("/mapa-dados/24h.json", "/x")).toBe("/x/24h.json");
    expect(heatFileOf("/mapa-dados/7d.json?t=1", "/x")).toBe("/x/7d.json");
    expect(heatFileOf("/mapa-dados/../src/web.ts", "/x")).toBeUndefined();
    expect(heatFileOf("/mapa-dados/30d.json", "/x")).toBeUndefined();
    expect(heatFileOf("/mapa-dados/24h.json/../../a", "/x")).toBeUndefined();
    expect(heatFileOf("/outra/24h.json", "/x")).toBeUndefined();
  });
});
