import { describe, expect, it } from "vitest";
import { BAN_PAUSE_MS, guardedFetch, OVER_CEILING_PAUSE_MS, PausedError, RATE_LIMIT_PAUSE_MS, type GuardResponse, type PauseStore } from "./requestGuard";

const store = (start = 0): PauseStore & { value: number } => ({ value: start, read() { return this.value; }, write(v) { this.value = v; } });
const answer = (status: number, headers: Record<string, string> = {}): GuardResponse => ({ ok: status === 200, status, json: async () => [], headers: { get: (n) => headers[n] ?? null } });
const T = 1_000_000;

describe("guardedFetch", () => {
  it("passes a normal answer on and stays free", async () => {
    const s = store();
    const res = await guardedFetch(async () => answer(200, { "x-mbx-used-weight-1m": "40" }), s, () => T)("u");
    expect(res.status).toBe(200);
    expect(s.value).toBe(0);
  });

  it("does not ask while paused, also when the pause was written by an earlier run", async () => {
    let asked = 0;
    const s = store(T + 5000);
    const f = guardedFetch(async () => (asked++, answer(200)), s, () => T);
    await expect(f("u")).rejects.toBeInstanceOf(PausedError);
    expect(asked).toBe(0);
    await guardedFetch(async () => (asked++, answer(200)), s, () => T + 5000)("u");
    expect(asked).toBe(1);
  });

  it("pauses a minute when the weight counted for this IP passes the ceiling", async () => {
    const s = store();
    await guardedFetch(async () => answer(200, { "x-mbx-used-weight-1m": "1501" }), s, () => T)("u");
    expect(s.value).toBe(T + OVER_CEILING_PAUSE_MS);
  });

  it("after 429 or 418 pauses for Retry-After when that is longer, and never less than its own pause", async () => {
    const a = store();
    await guardedFetch(async () => answer(429, { "retry-after": "5" }), a, () => T)("u");
    expect(a.value).toBe(T + RATE_LIMIT_PAUSE_MS);
    const b = store();
    await guardedFetch(async () => answer(418, { "retry-after": "7200" }), b, () => T)("u");
    expect(b.value).toBe(T + 7_200_000);
    const c = store();
    await guardedFetch(async () => answer(418), c, () => T)("u");
    expect(c.value).toBe(T + BAN_PAUSE_MS);
  });

  it("reads the weight already spent before each request and does not ask when it is over the ceiling", async () => {
    const urls: string[] = [];
    const s = store();
    let spent = "100";
    const f = guardedFetch(async (u) => (urls.push(u), answer(200, { "x-mbx-used-weight-1m": spent })), s, () => T, 1500, "probe");
    await f("klines");
    expect(urls).toEqual(["probe", "klines"]);
    spent = "1600"; // another process of this machine spent it
    await expect(f("klines")).rejects.toBeInstanceOf(PausedError);
    expect(urls).toEqual(["probe", "klines", "probe"]);
    expect(s.value).toBe(T + OVER_CEILING_PAUSE_MS);
  });

  it("a refusal of the probe itself pauses and nothing else is asked", async () => {
    const urls: string[] = [];
    const s = store();
    await expect(guardedFetch(async (u) => (urls.push(u), answer(418)), s, () => T, 1500, "probe")("klines")).rejects.toBeInstanceOf(PausedError);
    expect(urls).toEqual(["probe"]);
    expect(s.value).toBe(T + BAN_PAUSE_MS);
  });
});
