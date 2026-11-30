// The engine's handling of the contract's emergency freeze and of exit requests.
import { describe, expect, it } from "vitest";
import { encodeErrorResult, parseAbi } from "viem";
import { alice, bob, carol, harness, wad } from "./helpers.ts";

const ERR = parseAbi(["error OnlyReducingAllowed()", "error EmergencyActive()"]);
const key = (a: { address: string }, marketId = 1) => `${a.address.toLowerCase()}:${marketId}`;

describe("emergency freeze", () => {
  it("no order is accepted and nothing is matched while it lasts", async () => {
    const h = harness({ withChain: true });
    const resting = await h.place(alice, true, 100, 1);
    h.chain.emergency = h.chain.time + 3_600n;
    await h.engine.refreshChainState({ fresh: true });
    expect(h.engine.chainStatus()!.emergencyUntil).toBe(h.chain.emergency);

    const e = await h.place(bob, false, 100, 1).catch((x) => x);
    expect(e).toMatchObject({ code: "EXCHANGE_EMERGENCY", httpStatus: 503 });
    // reduce-only orders too: the contract refuses every fill
    h.chain.positions.set(key(bob), wad(5));
    const r = await h.place(bob, false, 100, 1, { order: { reduceOnly: true } }).catch((x) => x);
    expect(r).toMatchObject({ code: "EXCHANGE_EMERGENCY" });
    expect(h.engine.getOrder(resting.orderHash)).toMatchObject({ status: "open", remaining: wad(1) });
    expect(h.settler.calls).toHaveLength(0);

    // over: the same order trades
    h.chain.emergency = 0n;
    await h.engine.refreshChainState({ fresh: true });
    expect(h.engine.chainStatus()!.emergencyUntil).toBeNull();
    const ok = await h.place(bob, false, 100, 1);
    expect(ok.fills).toHaveLength(1);
  });

  it("an emergency that has run out is not one", async () => {
    const h = harness({ withChain: true });
    h.chain.emergency = h.chain.time - 10n;
    await h.engine.refreshChainState({ fresh: true });
    expect(h.engine.chainStatus()!.emergencyUntil).toBeNull();
    await h.place(alice, true, 100, 1);
  });

  it("a match that fails because the freeze began in between costs nobody anything", async () => {
    const h = harness({ withChain: true, maxOrderStrikes: 1 });
    const maker = await h.place(alice, true, 100, 10);
    h.settler.failWhen = () => encodeErrorResult({ abi: ERR, errorName: "EmergencyActive" });
    h.settler.beforeSettle = () => void (h.chain.emergency = h.chain.time + 3_600n);
    const taker = await h.place(carol, false, 100, 1, { ioc: true });
    await h.engine.idle();
    expect(h.engine.getOrder(taker.orderHash)).toMatchObject({ status: "cancelled", reason: expect.stringMatching(/emergency/) });
    expect(h.engine.getOrder(maker.orderHash)).toMatchObject({ status: "open", remaining: wad(10) });
    // the failure made the engine re-read the chain
    expect(h.engine.chainStatus()!.emergencyUntil).not.toBeNull();
  });
});

describe("exit requests", () => {
  it("with a live request only reduce-only orders are taken in that market", async () => {
    const h = harness({ withChain: true });
    h.chain.positions.set(key(alice), wad(5));
    h.chain.exitRequests.set(key(alice), h.chain.time - 60n);
    const e = await h.place(alice, true, 100, 1).catch((x) => x);
    expect(e).toMatchObject({ code: "EXIT_REQUESTED", httpStatus: 409 });
    // also a sell without the flag: it could flip the position
    expect(await h.place(alice, false, 101, 1).catch((x) => x)).toMatchObject({ code: "EXIT_REQUESTED" });
    const ok = await h.place(alice, false, 101, 1, { order: { reduceOnly: true } });
    expect(ok.status).toBe("open");
    // other traders are not affected
    await h.place(bob, true, 99, 1);
  });

  it("an older order that would add to the position is removed when it fails, and the taker keeps its place", async () => {
    const h = harness({ withChain: true, maxOrderStrikes: 3 });
    h.chain.positions.set(key(alice), wad(5));
    const oldBid = await h.place(alice, true, 100, 1); // placed before she asked to leave
    const honestBid = await h.place(bob, true, 100, 1);
    h.chain.exitRequests.set(key(alice), h.chain.time);
    h.settler.failWhen = (m) => (m.makerHash === oldBid.orderHash ? encodeErrorResult({ abi: ERR, errorName: "OnlyReducingAllowed" }) : null);
    const taker = await h.place(carol, false, 100, 1);
    await h.engine.idle();
    // alice's order is gone, with the reason; nobody else was blamed
    expect(h.engine.getOrder(oldBid.orderHash)).toMatchObject({ status: "rejected", reason: expect.stringMatching(/asked to exit/) });
    // the taker was given back and traded with the next bid
    expect(h.engine.getOrder(taker.orderHash)).toMatchObject({ status: "filled" });
    expect(h.engine.getOrder(honestBid.orderHash)).toMatchObject({ status: "filled" });
    expect(h.settler.calls).toHaveLength(2);
  });

  it("without a request, OnlyReducingAllowed stays a global condition", async () => {
    const h = harness({ withChain: true, maxOrderStrikes: 1 });
    const maker = await h.place(alice, true, 100, 10);
    h.chain.isPaused = true;
    h.settler.failWhen = () => encodeErrorResult({ abi: ERR, errorName: "OnlyReducingAllowed" });
    const taker = await h.place(carol, false, 100, 1, { ioc: true });
    await h.engine.idle();
    expect(h.engine.getOrder(taker.orderHash)).toMatchObject({ status: "cancelled", reason: expect.stringMatching(/paused/) });
    expect(h.engine.getOrder(maker.orderHash)).toMatchObject({ status: "open", remaining: wad(10) });
  });
});
