import { beforeEach, describe, expect, it } from "vitest";
import { BAN_PAUSE_MS, fetchCompleteDays, fetchInstrumentMeta, fetchKlines, HttpError, klinesUrl, normalizeDecimal, parseRestKline, parseStreamKline, RATE_LIMIT_PAUSE_MS, resetRestGate, streamUrl } from "./binance";

const T = 1796220900000; // a 5-minute boundary
const row = [T, "59365.64000000", "59495.21000000", "59310.99000000", "59416.01000000", "44.42954000", T + 299_999, "2640228.9", 23524, "33.5", "1993226.5", "0"];

beforeEach(() => resetRestGate());

function ok(body: unknown) {
  return async () => ({ ok: true, status: 200, json: async () => body });
}

describe("normalizeDecimal", () => {
  it("drops trailing zeros and nothing else", () => {
    expect(normalizeDecimal("59365.64000000")).toBe("59365.64");
    expect(normalizeDecimal("59365.00000000")).toBe("59365");
    expect(normalizeDecimal("0.01000000")).toBe("0.01");
    expect(normalizeDecimal("100")).toBe("100");
  });
  it("rejects what is not a plain decimal", () => {
    for (const bad of ["", "1e5", "-1", "NaN", " 1", "1.", 59365.64, null]) expect(() => normalizeDecimal(bad)).toThrow();
  });
});

describe("REST kline", () => {
  it("maps a row to the single candle format", () => {
    expect(parseRestKline(row, "BTCUSDT", "5m", true)).toEqual({
      source: "binance-spot",
      symbol: "BTCUSDT",
      interval: "5m",
      openTime: T,
      open: "59365.64",
      high: "59495.21",
      low: "59310.99",
      close: "59416.01",
      volume: "44.42954",
      closed: true,
    });
  });
  it("marks the last row of an answer as forming and the rest as closed, whatever the local clock says", async () => {
    const rows = [row, [T + 300_000, ...row.slice(1, 6), T + 599_999], [T + 600_000, ...row.slice(1, 6), T + 899_999]];
    for (const clock of [0, T + 610_000, T + 10 * 3_600_000]) {
      const candles = await fetchKlines({ symbol: "BTCUSDT", interval: "5m", limit: 3 }, ok(rows), () => clock);
      expect(candles.map((c) => c.closed)).toEqual([true, true, false]);
    }
  });
  it("rejects malformed rows instead of guessing", () => {
    expect(() => parseRestKline([T, "1", "1"], "BTCUSDT", "5m", true)).toThrow();
    expect(() => parseRestKline([T + 1, ...row.slice(1)], "BTCUSDT", "5m", true)).toThrow(); // not on a 5m boundary
    expect(() => parseRestKline(row, "BTCUSDT", "1h", true)).toThrow(); // close time is not an hour later
    expect(() => parseRestKline([...row.slice(0, 4), "abc", ...row.slice(5)], "BTCUSDT", "5m", true)).toThrow();
  });
  it("builds the request", () => {
    expect(klinesUrl({ symbol: "BTCUSDT", interval: "1h", limit: 501 })).toBe("https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=501");
    expect(klinesUrl({ symbol: "BTCUSDT", interval: "5m", limit: 1000, startTime: T })).toContain(`startTime=${T}`);
  });
  it("fetches in one request and surfaces the HTTP status", async () => {
    const urls: string[] = [];
    const candles = await fetchKlines({ symbol: "BTCUSDT", interval: "5m", limit: 2 }, async (url) => (urls.push(url), ok([row])()));
    expect(urls).toHaveLength(1);
    expect(candles).toHaveLength(1);
    expect(candles[0]!.closed).toBe(false);
    const failing = fetchKlines({ symbol: "BTCUSDT", interval: "5m", limit: 2 }, async () => ({ ok: false, status: 500, json: async () => ({}) }));
    await expect(failing).rejects.toBeInstanceOf(HttpError);
    await expect(failing).rejects.toMatchObject({ status: 500, retryAt: undefined });
  });
});

describe("host-wide pause", () => {
  const q = { symbol: "BTCUSDT", interval: "5m" as const, limit: 2 };
  const fails = (status: number, retryAfter?: string) => {
    let calls = 0;
    const impl = async () => (calls++, { ok: false, status, json: async () => ({}), headers: { get: () => retryAfter ?? null } });
    return { impl, calls: () => calls };
  };

  it("after 429 makes no request of any kind until the pause ends", async () => {
    let clock = 1_000_000;
    const now = () => clock;
    const limited = fails(429);
    await expect(fetchKlines(q, limited.impl, now)).rejects.toMatchObject({ status: 429, retryAt: clock + RATE_LIMIT_PAUSE_MS });
    let calls = 0;
    const counting = async () => (calls++, { ok: true, status: 200, json: async () => [row] });
    await expect(fetchKlines({ ...q, interval: "1h" }, counting, now)).rejects.toMatchObject({ status: 429, retryAt: 1_000_000 + RATE_LIMIT_PAUSE_MS });
    await expect(fetchInstrumentMeta("BTCUSDT", counting, now)).rejects.toBeInstanceOf(HttpError);
    await expect(fetchCompleteDays("BTCUSDT", 3, 0, counting, now)).rejects.toBeInstanceOf(HttpError);
    expect(calls).toBe(0);
    clock += RATE_LIMIT_PAUSE_MS;
    await expect(fetchKlines(q, counting, now)).resolves.toHaveLength(1);
    expect(calls).toBe(1);
  });

  it("honours a longer Retry-After", async () => {
    const now = () => 1_000_000;
    await expect(fetchKlines(q, fails(429, "900").impl, now)).rejects.toMatchObject({ retryAt: 1_000_000 + 900_000 });
  });

  it("doubles the pause each time a ban (418) or block (403) repeats, and resets after a success", async () => {
    let clock = 1_000_000;
    const now = () => clock;
    const pauses: number[] = [];
    for (const status of [418, 418, 403]) {
      const err = await fetchKlines(q, fails(status).impl, now).catch((e: HttpError) => e);
      pauses.push((err as HttpError).retryAt! - clock);
      clock = (err as HttpError).retryAt!;
    }
    expect(pauses).toEqual([BAN_PAUSE_MS, 2 * BAN_PAUSE_MS, 4 * BAN_PAUSE_MS]);
    await fetchKlines(q, ok([row]), now);
    const err = await fetchKlines(q, fails(418).impl, now).catch((e: HttpError) => e);
    expect((err as HttpError).retryAt! - clock).toBe(BAN_PAUSE_MS);
  });
});

describe("stream kline", () => {
  const msg = (k: Record<string, unknown>) =>
    JSON.stringify({ e: "kline", E: T + 5000, s: "BTCUSDT", k: { t: T, T: T + 299_999, s: "BTCUSDT", i: "5m", o: "59416.01000000", c: "59382.01000000", h: "59477.54000000", l: "59382.00000000", v: "35.23067000", x: false, ...k } });

  it("maps a message to the same format as REST", () => {
    expect(parseStreamKline(msg({}), "BTCUSDT", "5m")).toEqual({
      source: "binance-spot",
      symbol: "BTCUSDT",
      interval: "5m",
      openTime: T,
      open: "59416.01",
      high: "59477.54",
      low: "59382",
      close: "59382.01",
      volume: "35.23067",
      closed: false,
    });
  });
  it("carries the closed flag from the source", () => {
    expect(parseStreamKline(msg({ x: true }), "BTCUSDT", "5m")!.closed).toBe(true);
  });
  it("ignores other symbols, intervals and message types", () => {
    expect(parseStreamKline(msg({ s: "ETHUSDT" }), "BTCUSDT", "5m")).toBeNull();
    expect(parseStreamKline(msg({ i: "1h" }), "BTCUSDT", "5m")).toBeNull();
    expect(parseStreamKline(JSON.stringify({ result: null, id: 1 }), "BTCUSDT", "5m")).toBeNull();
    expect(parseStreamKline("not json", "BTCUSDT", "5m")).toBeNull();
  });
  it("throws on a malformed kline", () => {
    expect(() => parseStreamKline(msg({ x: "true" }), "BTCUSDT", "5m")).toThrow();
    expect(() => parseStreamKline(msg({ c: null }), "BTCUSDT", "5m")).toThrow();
  });
  it("builds the stream address", () => {
    expect(streamUrl("BTCUSDT", "5m")).toBe("wss://data-stream.binance.vision/ws/btcusdt@kline_5m");
  });
});

describe("metadata and daily candles", () => {
  it("reads the tick size from the price filter", async () => {
    const body = { symbols: [{ symbol: "BTCUSDT", filters: [{ filterType: "LOT_SIZE", stepSize: "0.00001000" }, { filterType: "PRICE_FILTER", tickSize: "0.01000000" }] }] };
    expect(await fetchInstrumentMeta("BTCUSDT", ok(body))).toEqual({ source: "binance-spot", symbol: "BTCUSDT", tickSize: "0.01" });
    await expect(fetchInstrumentMeta("BTCUSDT", ok({ symbols: [] }))).rejects.toThrow();
  });
  it("returns only complete days, cut at 00:00 UTC", async () => {
    const DAY = 86_400_000;
    const d0 = Date.UTC(2026, 10, 28);
    const day = (i: number) => [d0 + i * DAY, "1", "3", "0.5", String(2 + i), "10", d0 + (i + 1) * DAY - 1];
    // The 4th row is the day in progress.
    const days = await fetchCompleteDays("BTCUSDT", 3, 0, ok([day(0), day(1), day(2), day(3)]));
    expect(days.map((d) => d.openTime)).toEqual([d0, d0 + DAY, d0 + 2 * DAY]);
    expect(days.every((d) => d.closed && d.interval === "1d")).toBe(true);
    expect(days[2]!.close).toBe("4");
  });
});
