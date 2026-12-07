import { afterEach, describe, expect, it, vi } from "vitest";
import { parseVolume, volumeAt, VOLUME_PATH, VOLUME_POLL_MS, VolumePoller, type VolumeSnapshot } from "./index";

// Invented figures only.
const DAY = 86_400_000;
const body = (extra: Record<string, unknown> = {}) => ({
  band: 10,
  unit: "BTC",
  source: "binance-spot",
  tz: "UTC",
  t: 10 * DAY + 5000,
  stale: false,
  day: { from: 10 * DAY, to: 10 * DAY + 5000, total: 12, bands: [[50010, 7], [50000, 5], [50020, 0]] },
  week: { from: 4 * DAY, to: 10 * DAY + 5000, days: ["a"], missing: ["1970-01-06"], total: 300, bands: [[49990, 100], [50000, 200]] },
  ...extra,
});

describe("parseVolume", () => {
  it("reads both windows, ascending, without empty bands", () => {
    const v = parseVolume(body());
    expect(v.band).toBe(10);
    expect(v.stale).toBe(false);
    expect(v.day?.bands).toEqual([[50000, 5], [50010, 7]]);
    expect(v.day?.total).toBe(12);
    expect(v.day?.missing).toEqual([]);
    expect(v.week?.missing).toEqual(["1970-01-06"]);
    expect(v.week?.from).toBe(4 * DAY);
    // Today always comes from the approximate rule; the week says which of its days still do.
    expect(v.day?.approx).toEqual(["1970-01-11"]);
    expect(v.week?.approx).toEqual([]);
    expect(parseVolume(body({ week: { from: 0, to: 1, bands: [], approx: ["1970-01-11", 3] } })).week?.approx).toEqual(["1970-01-11"]);
  });

  it("accepts a window that is not there yet", () => {
    const v = parseVolume(body({ week: null }));
    expect(v.week).toBeNull();
    expect(v.day).not.toBeNull();
  });

  it("sums the bands when the total is not sent", () => {
    expect(parseVolume(body({ day: { from: 0, to: 1, bands: [[1, 2], [11, 3]] } })).day?.total).toBe(5);
  });

  it("accepts the answer of a day that has no data yet: no times, today empty, the week with its exact days", () => {
    const v = parseVolume(
      body({
        t: null,
        stale: true,
        day: { from: 10 * DAY, to: null, total: 0, bands: [] },
        week: { from: 4 * DAY, to: null, days: [], missing: ["1970-01-11"], approx: [], total: 300, bands: [[49990, 100], [50000, 200]] },
      }),
    );
    expect(v.t).toBeNull();
    expect(v.stale).toBe(true);
    expect(v.day).toEqual({ from: 10 * DAY, to: null, total: 0, bands: [], missing: [], approx: ["1970-01-11"] });
    expect(v.week?.to).toBeNull();
    expect(v.week?.bands).toHaveLength(2);
    expect(v.week?.missing).toEqual(["1970-01-11"]);
    // The same with the fields left out or sent as empty text.
    expect(parseVolume(body({ t: "", day: { from: 10 * DAY, to: "", bands: [] } })).day?.to).toBeNull();
    expect(parseVolume({ band: 10, day: { from: 10 * DAY, bands: [] }, week: null }).t).toBeNull();
  });

  it("keeps the server's word that the data is old", () => {
    expect(parseVolume(body({ stale: true })).stale).toBe(true);
  });

  it("refuses the whole answer when a part is not the agreed shape", () => {
    expect(() => parseVolume(null)).toThrow();
    expect(() => parseVolume(body({ band: 0 }))).toThrow();
    expect(() => parseVolume(body({ t: "now" }))).toThrow();
    expect(() => parseVolume(body({ day: { from: 0, to: 1, bands: [[1, -2]] } }))).toThrow();
    expect(() => parseVolume(body({ day: { from: 0, to: 1, bands: [["1", 2]] } }))).toThrow();
    expect(() => parseVolume(body({ day: { from: 5, to: 1, bands: [] } }))).toThrow();
    expect(() => parseVolume(body({ day: { from: 0, to: 1 } }))).toThrow();
  });
});

describe("volumeAt", () => {
  const day = parseVolume(body()).day!;
  it("answers the band that holds the price", () => {
    expect(volumeAt(day, 10, 50013.5)).toEqual({ price: 50010, qty: 7 });
    expect(volumeAt(day, 10, 50000)).toEqual({ price: 50000, qty: 5 });
  });
  it("answers zero where nothing was traded", () => {
    expect(volumeAt(day, 10, 51234)).toEqual({ price: 51230, qty: 0 });
  });
});

describe("VolumePoller", () => {
  afterEach(() => vi.useRealTimers());

  it("asks once, then again after the poll interval, and keeps what it had when the server stops answering", async () => {
    vi.useFakeTimers();
    const seen: VolumeSnapshot[] = [];
    const urls: string[] = [];
    let fail = false;
    const poller = new VolumePoller({
      onUpdate: (s) => seen.push(s),
      fetchJson: async (url) => {
        urls.push(url);
        if (fail) throw new Error("down");
        return body();
      },
    });
    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(urls).toEqual([VOLUME_PATH]);
    expect(seen.map((s) => s.status)).toEqual(["loading", "ok"]);

    fail = true;
    await vi.advanceTimersByTimeAsync(VOLUME_POLL_MS);
    expect(urls).toHaveLength(2);
    const last = seen[seen.length - 1]!;
    expect(last.status).toBe("unavailable");
    expect(last.data?.day?.total).toBe(12);

    // After the first failure the wait is one interval again, not less.
    await vi.advanceTimersByTimeAsync(VOLUME_POLL_MS - 1);
    expect(urls).toHaveLength(2);
    poller.stop();
    await vi.advanceTimersByTimeAsync(10 * VOLUME_POLL_MS);
    expect(urls).toHaveLength(2);
  });

  it("says unavailable with nothing when the first answer never comes", async () => {
    vi.useFakeTimers();
    const seen: VolumeSnapshot[] = [];
    const poller = new VolumePoller({ onUpdate: (s) => seen.push(s), fetchJson: async () => ({ nope: true }) });
    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen[seen.length - 1]).toEqual({ status: "unavailable", data: null });
    poller.stop();
  });
});
