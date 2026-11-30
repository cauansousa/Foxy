// Exits that do not depend on the operator (requestExit / fillExit / forceExit) and the
// emergency freeze (startEmergency / endEmergency).
import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";
import { BTC, BTC_PRICE, ETH, ETH_PRICE, HOUR, deployFixture, usdc, wad } from "./helpers";

const ONE = wad(1);
const MAX = ethers.MaxUint256;
const EXIT_DELAY = 10 * 60;
const FORCED_EXIT_DELAY = 4 * HOUR;
const DAY = 24 * HOUR;

/** alice is long 1 BTC against bob at 50,000; both deposited 100,000. alice was the maker. */
async function openFixture() {
  const f = await deployFixture();
  const { exchange, ctx, alice, bob, carol, dave } = f;
  for (const s of [alice, bob, carol, dave]) await exchange.connect(s).deposit(usdc(100_000));
  await ctx.settleOk([await ctx.trade(alice, bob, ONE, BTC_PRICE)]);
  // maker fee 2 bps and taker fee 5 bps of 50,000
  expect(await exchange.balanceOf(alice.address)).to.equal(usdc(99_990));
  expect(await exchange.balanceOf(bob.address)).to.equal(usdc(99_975));
  return f;
}

/** Lets `seconds` pass and stamps both prices with the new time, so they are fresh. */
async function pass(f: Awaited<ReturnType<typeof deployFixture>>, seconds: number, btc = BTC_PRICE) {
  await time.increase(seconds);
  await f.oracle.setPrice(BTC, btc);
  await f.oracle.setPrice(ETH, ETH_PRICE);
}

describe("Exit without the operator", () => {
  it("requestExit needs a position and a slippage within the band; a second call keeps the clock", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, alice, carol } = f;
    await expect(exchange.connect(carol).requestExit(BTC, 0)).to.be.revertedWithCustomError(exchange, "NoPosition");
    await expect(exchange.connect(alice).requestExit(BTC, 501)).to.be.revertedWithCustomError(exchange, "SlippageTooHigh");
    await expect(exchange.connect(alice).requestExit(7, 0)).to.be.revertedWithCustomError(exchange, "UnknownMarket");

    await exchange.connect(alice).requestExit(BTC, 0);
    const [requestedAt] = await exchange.exitRequest(alice.address, BTC);
    expect(requestedAt).to.equal(await time.latest());

    await time.increase(300);
    await expect(exchange.connect(alice).requestExit(BTC, 100))
      .to.emit(exchange, "ExitRequested")
      .withArgs(alice.address, BTC, 100, requestedAt);
    expect(await exchange.exitRequest(alice.address, BTC)).to.deep.equal([requestedAt, 100n]);
  });

  it("fillExit: nobody before the delay, anyone but the trader after it", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, alice, carol } = f;
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, MAX, 0)).to.be.revertedWithCustomError(exchange, "NoExitRequest");
    await exchange.connect(alice).requestExit(BTC, 100);
    await time.increase(EXIT_DELAY - 10);
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, MAX, 0)).to.be.revertedWithCustomError(exchange, "ExitNotReady");
    await time.increase(10);
    await expect(exchange.connect(alice).fillExit(alice.address, BTC, MAX, 0)).to.be.revertedWithCustomError(exchange, "SelfTrade");
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, 0, 0)).to.be.revertedWithCustomError(exchange, "ZeroAmount");
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, MAX, 0)).to.emit(exchange, "Exit");
  });

  it("fillExit moves the position at the index less the slippage; the trader pays the taker fee", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, token, alice, bob, carol, feeRecipient } = f;
    const held = await token.balanceOf(await exchange.getAddress());
    const feesBefore = await exchange.balanceOf(feeRecipient.address);

    await exchange.connect(alice).requestExit(BTC, 100); // 1%
    await time.increase(EXIT_DELAY);
    const price = wad(49_500);
    const fee = usdc("24.75"); // 5 bps of 49,500
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, MAX, 0))
      .to.emit(exchange, "Exit")
      .withArgs(BTC, alice.address, carol.address, ONE, price, fee, false);

    // alice: out, 500 worse than the index, less the fee
    expect((await exchange.getPosition(alice.address, BTC)).size).to.equal(0);
    expect(await exchange.balanceOf(alice.address)).to.equal(usdc(99_990) - usdc(500) - fee);
    // carol: long 1 BTC bought at 49,500, no fee
    const position = await exchange.getPosition(carol.address, BTC);
    expect(position.size).to.equal(ONE);
    expect(position.entryNotional).to.equal(usdc(49_500));
    expect(await exchange.balanceOf(carol.address)).to.equal(usdc(100_000));
    expect(await exchange.accountValue(carol.address)).to.equal(usdc(100_500));
    expect(await exchange.balanceOf(feeRecipient.address)).to.equal(feesBefore + fee);
    // bob is untouched, open interest is unchanged, no USDC moved
    expect((await exchange.getPosition(bob.address, BTC)).size).to.equal(-ONE);
    expect(await exchange.openInterest(BTC)).to.deep.equal([ONE, ONE]);
    expect(await token.balanceOf(await exchange.getAddress())).to.equal(held);
    // the request is gone with the position
    expect((await exchange.exitRequest(alice.address, BTC))[0]).to.equal(0);
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, MAX, 0)).to.be.revertedWithCustomError(exchange, "NoExitRequest");
  });

  it("a short exits above the index, and part of a position can be taken", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, bob, carol } = f;
    await exchange.connect(bob).requestExit(BTC, 200); // 2%
    await time.increase(EXIT_DELAY);
    const price = wad(51_000);
    const fee = usdc("5.1"); // 5 bps of 0.2 * 51,000
    await expect(exchange.connect(carol).fillExit(bob.address, BTC, wad("0.2"), 0))
      .to.emit(exchange, "Exit")
      .withArgs(BTC, bob.address, carol.address, -wad("0.2"), price, fee, false);
    expect((await exchange.getPosition(bob.address, BTC)).size).to.equal(-wad("0.8"));
    expect((await exchange.getPosition(carol.address, BTC)).size).to.equal(-wad("0.2"));
    // bought back 0.2 at 51,000 against an entry of 50,000: -200, less the fee
    expect(await exchange.balanceOf(bob.address)).to.equal(usdc(99_975) - usdc(200) - fee);
    // the request stays for the rest
    expect((await exchange.exitRequest(bob.address, BTC))[0]).to.not.equal(0);
  });

  it("an exit is not a fill: no mark price, no funding premium", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, alice, carol } = f;
    // start a funding period without fills
    await pass(f, HOUR);
    await exchange.updateFunding(BTC);
    const cumulative = await exchange.cumulativeFunding(BTC);

    await exchange.connect(alice).requestExit(BTC, 500); // the widest slippage: 5% under the index
    await time.increase(EXIT_DELAY);
    await exchange.connect(carol).fillExit(alice.address, BTC, MAX, 0);
    expect(await exchange.markPrice(BTC)).to.equal(BTC_PRICE);
    expect(await exchange.currentFundingRate(BTC)).to.equal(0);

    await pass(f, HOUR);
    await exchange.updateFunding(BTC);
    expect(await exchange.cumulativeFunding(BTC)).to.equal(cumulative);
  });

  it("the taker needs margin of its own", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, alice, stranger } = f;
    await exchange.connect(stranger).deposit(usdc(9_000)); // 20% of 50,000 is 10,000
    await exchange.connect(alice).requestExit(BTC, 0);
    await time.increase(EXIT_DELAY);
    await expect(exchange.connect(stranger).fillExit(alice.address, BTC, MAX, 0))
      .to.be.revertedWithCustomError(exchange, "InsufficientMargin")
      .withArgs(stranger.address);
    await expect(exchange.connect(stranger).fillExit(alice.address, BTC, wad("0.5"), 0)).to.emit(exchange, "Exit");
  });

  it("forceExit: after the longer delay the trader closes against the other side at the index", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, token, alice, bob, carol, dave, operator, feeRecipient } = f;
    const held = await token.balanceOf(await exchange.getAddress());
    const feesBefore = await exchange.balanceOf(feeRecipient.address);

    // The operator is gone for good: nothing below needs it.
    await exchange.setOperator(operator.address, false);

    await expect(exchange.connect(alice).forceExit(BTC, bob.address, MAX)).to.be.revertedWithCustomError(exchange, "NoExitRequest");
    await exchange.connect(alice).requestExit(BTC, 0);
    await pass(f, FORCED_EXIT_DELAY - 10);
    await expect(exchange.connect(alice).forceExit(BTC, bob.address, MAX)).to.be.revertedWithCustomError(exchange, "ExitNotReady");
    await pass(f, 10);
    await expect(exchange.connect(alice).forceExit(BTC, alice.address, MAX)).to.be.revertedWithCustomError(exchange, "SelfTrade");
    await expect(exchange.connect(alice).forceExit(BTC, carol.address, MAX)).to.be.revertedWithCustomError(exchange, "NoOppositePosition");
    // only the trader can force its own exit: dave has no request
    await expect(exchange.connect(dave).forceExit(BTC, bob.address, MAX)).to.be.revertedWithCustomError(exchange, "NoExitRequest");

    const fee = usdc(25); // 5 bps of 50,000
    await expect(exchange.connect(alice).forceExit(BTC, bob.address, MAX))
      .to.emit(exchange, "Exit")
      .withArgs(BTC, alice.address, bob.address, ONE, BTC_PRICE, fee, true);

    expect((await exchange.getPosition(alice.address, BTC)).size).to.equal(0);
    expect((await exchange.getPosition(bob.address, BTC)).size).to.equal(0);
    expect(await exchange.openInterest(BTC)).to.deep.equal([0n, 0n]);
    expect(await exchange.balanceOf(alice.address)).to.equal(usdc(99_990) - fee);
    expect(await exchange.balanceOf(bob.address)).to.equal(usdc(99_975)); // no fee, no PnL at entry price
    expect(await exchange.balanceOf(feeRecipient.address)).to.equal(feesBefore + fee);
    expect(await token.balanceOf(await exchange.getAddress())).to.equal(held);

    // and the cash can leave
    await exchange.connect(alice).withdraw(usdc(99_990) - fee);
    expect(await exchange.balanceOf(alice.address)).to.equal(0);
  });

  it("forceExit realizes both sides' PnL at the index and is capped by the counterparty's size", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, ctx, alice, bob, carol } = f;
    // bob passes 0.6 of his short on to carol: bob -0.4, carol -0.6
    await ctx.settleOk([await ctx.trade(bob, carol, wad("0.6"), BTC_PRICE)]);
    await exchange.connect(alice).requestExit(BTC, 0);
    await pass(f, FORCED_EXIT_DELAY, wad(52_000));

    const bobBefore = await exchange.balanceOf(bob.address);
    const bobValue = await exchange.accountValue(bob.address);
    await exchange.connect(alice).forceExit(BTC, bob.address, MAX);
    expect((await exchange.getPosition(alice.address, BTC)).size).to.equal(wad("0.6"));
    expect((await exchange.getPosition(bob.address, BTC)).size).to.equal(0);
    // bob's loss of 0.4 * 2,000 is realized; his account value is what it was
    expect(await exchange.balanceOf(bob.address)).to.equal(bobBefore - usdc(800));
    expect(await exchange.accountValue(bob.address)).to.equal(bobValue);
    // alice: +800 realized, fee on 0.4 * 52,000
    expect(await exchange.balanceOf(alice.address)).to.equal(usdc(99_990) + usdc(800) - usdc("10.4"));

    // the rest against carol
    await exchange.connect(alice).forceExit(BTC, carol.address, MAX);
    expect((await exchange.getPosition(alice.address, BTC)).size).to.equal(0);
    expect((await exchange.exitRequest(alice.address, BTC))[0]).to.equal(0);
  });

  it("review 1: an account under water is not closed against; it is liquidated and its deficit booked", async () => {
    const f = await loadFixture(deployFixture);
    const { exchange, ctx, alice, bob, carol } = f;
    await exchange.connect(alice).deposit(usdc(10_100));
    await exchange.connect(bob).deposit(usdc(100_000));
    await exchange.connect(carol).depositInsurance(usdc(5_000));
    await ctx.settleOk([await ctx.trade(alice, bob, ONE, BTC_PRICE)]);
    await exchange.connect(bob).requestExit(BTC, 0);
    await pass(f, FORCED_EXIT_DELAY, wad(39_000)); // alice: 10,090 - 11,000 = -910
    expect(await exchange.accountValue(alice.address)).to.equal(usdc(-910));
    await expect(exchange.connect(bob).forceExit(BTC, alice.address, MAX))
      .to.be.revertedWithCustomError(exchange, "AccountLiquidatable")
      .withArgs(alice.address);
    // bob gets out all the same, as the liquidator: alice's long cancels his short
    await exchange.connect(bob).liquidate(alice.address, BTC, MAX);
    expect((await exchange.getPosition(bob.address, BTC)).size).to.equal(0);
    expect(await exchange.balanceOf(alice.address)).to.equal(0);
    expect(await exchange.insuranceFund()).to.equal(usdc(5_000 - 910));
    expect(await exchange.totalBadDebt()).to.equal(0);
  });

  it("review 2: forceExit is no way around the liquidation penalty", async () => {
    const f = await loadFixture(deployFixture);
    const { exchange, ctx, alice, bob, carol } = f;
    await exchange.connect(alice).deposit(usdc(10_100));
    await exchange.connect(bob).deposit(usdc(100_000));
    await exchange.connect(carol).deposit(usdc(100_000));
    await ctx.settleOk([await ctx.trade(alice, bob, ONE, BTC_PRICE)]);
    await exchange.connect(bob).requestExit(BTC, 0);
    await pass(f, FORCED_EXIT_DELAY, wad(44_000)); // alice: value 4,090, maintenance 4,400
    expect(await exchange.isLiquidatable(alice.address)).to.equal(true);
    await expect(exchange.connect(bob).forceExit(BTC, alice.address, MAX))
      .to.be.revertedWithCustomError(exchange, "AccountLiquidatable")
      .withArgs(alice.address);
    await exchange.connect(carol).liquidate(alice.address, BTC, MAX);
    expect(await exchange.balanceOf(alice.address)).to.equal(usdc(4_090 - 660));
    expect(await exchange.insuranceFund()).to.equal(usdc(330));
  });

  it("review 3: a liquidatable account cannot hand its equity to a taker through fillExit", async () => {
    const f = await loadFixture(deployFixture);
    const { exchange, ctx, alice, bob, carol } = f;
    await exchange.connect(alice).deposit(usdc(10_100));
    await exchange.connect(bob).deposit(usdc(100_000));
    await exchange.connect(carol).deposit(usdc(100_000));
    await ctx.settleOk([await ctx.trade(alice, bob, ONE, BTC_PRICE)]);
    await exchange.connect(alice).requestExit(BTC, 0);
    await pass(f, EXIT_DELAY, wad(42_000)); // value 2,090, maintenance 4,200
    await exchange.connect(alice).requestExit(BTC, 490);
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, MAX, 0))
      .to.be.revertedWithCustomError(exchange, "AccountLiquidatable")
      .withArgs(alice.address);
    await expect(exchange.connect(alice).forceExit(BTC, bob.address, MAX)).to.be.reverted; // not ready, and liquidatable
  });

  it("a trader under maintenance margin cannot exit; it has to be liquidated", async () => {
    const f = await loadFixture(deployFixture);
    const { exchange, ctx, alice, bob } = f;
    await exchange.connect(alice).deposit(usdc(10_100));
    await exchange.connect(bob).deposit(usdc(100_000));
    await ctx.settleOk([await ctx.trade(alice, bob, ONE, BTC_PRICE)]);
    await exchange.connect(alice).requestExit(BTC, 0);
    await pass(f, FORCED_EXIT_DELAY, wad(44_000)); // value 4,090 < maintenance 4,400
    await expect(exchange.connect(alice).forceExit(BTC, bob.address, MAX))
      .to.be.revertedWithCustomError(exchange, "AccountLiquidatable")
      .withArgs(alice.address);
    await expect(exchange.connect(bob).liquidate(alice.address, BTC, MAX)).to.emit(exchange, "Liquidation");
    // the liquidation closed the position, so the request went with it
    expect((await exchange.exitRequest(alice.address, BTC))[0]).to.equal(0);
  });

  it("under initial but above maintenance margin, an exit is allowed", async () => {
    const f = await loadFixture(deployFixture);
    const { exchange, ctx, alice, bob } = f;
    await exchange.connect(alice).deposit(usdc(10_100));
    await exchange.connect(bob).deposit(usdc(100_000));
    await ctx.settleOk([await ctx.trade(alice, bob, ONE, BTC_PRICE)]);
    await exchange.connect(alice).requestExit(BTC, 0);
    await pass(f, FORCED_EXIT_DELAY, wad(46_000)); // value 6,090: under 9,200 initial, over 4,600 maintenance
    await exchange.connect(alice).forceExit(BTC, bob.address, MAX);
    expect(await exchange.balanceOf(alice.address)).to.equal(usdc(10_090 - 4_000 - 23));
  });

  it("exits need a fresh index price", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, alice, bob } = f;
    await exchange.connect(alice).requestExit(BTC, 0);
    await time.increase(FORCED_EXIT_DELAY); // the price is now four hours old
    await expect(exchange.connect(alice).forceExit(BTC, bob.address, MAX)).to.be.revertedWithCustomError(exchange, "StalePrice");
    await expect(exchange.connect(bob).fillExit(alice.address, BTC, MAX, 0)).to.be.revertedWithCustomError(exchange, "StalePrice");
  });

  it("exits work while paused", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, alice, bob, carol } = f;
    await exchange.setPaused(true);
    await exchange.connect(alice).requestExit(BTC, 0);
    await exchange.connect(bob).requestExit(BTC, 0);
    await pass(f, EXIT_DELAY);
    await exchange.connect(carol).fillExit(alice.address, BTC, wad("0.5"), 0); // carol opens while paused, like a liquidator
    await pass(f, FORCED_EXIT_DELAY);
    await exchange.connect(bob).forceExit(BTC, carol.address, MAX);
    expect((await exchange.getPosition(bob.address, BTC)).size).to.equal(-wad("0.5"));
    expect((await exchange.getPosition(carol.address, BTC)).size).to.equal(0);
  });

  it("a request does not outlive its position", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, ctx, alice, bob, carol, dave } = f;
    await exchange.connect(alice).requestExit(BTC, 500);
    await expect(exchange.connect(alice).cancelExit(BTC)).to.emit(exchange, "ExitCancelled").withArgs(alice.address, BTC);
    await expect(exchange.connect(alice).cancelExit(BTC)).to.be.revertedWithCustomError(exchange, "NoExitRequest");

    await exchange.connect(alice).requestExit(BTC, 500);
    // alice closes through the book and opens again later
    await ctx.settleOk([await ctx.trade(bob, alice, ONE, BTC_PRICE)]);
    expect((await exchange.exitRequest(alice.address, BTC))[0]).to.equal(0);
    await ctx.settleOk([await ctx.trade(alice, bob, ONE, BTC_PRICE)]);
    await pass(f, FORCED_EXIT_DELAY);
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, MAX, 0)).to.be.revertedWithCustomError(exchange, "NoExitRequest");

    // a partial reduction keeps it
    await exchange.connect(alice).requestExit(BTC, 500);
    await ctx.settleOk([await ctx.trade(bob, alice, wad("0.5"), BTC_PRICE)]);
    expect((await exchange.exitRequest(alice.address, BTC))[0]).to.not.equal(0);

    // growing by her own doing clears it: she takes over carol's long, and her consent
    // was for the old size
    await ctx.settleOk([await ctx.trade(carol, dave, wad("0.5"), BTC_PRICE)]);
    await exchange.connect(carol).requestExit(BTC, 0);
    await pass(f, EXIT_DELAY);
    await exchange.connect(alice).fillExit(carol.address, BTC, MAX, 0);
    expect((await exchange.getPosition(alice.address, BTC)).size).to.equal(ONE);
    expect((await exchange.exitRequest(alice.address, BTC))[0]).to.equal(0);
  });

  it("second review 3: while a request is live no fill can add to the position or flip it", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, ctx, alice, bob, carol } = f;
    // alice has a resting bid from earlier, signed and never cancelled on-chain
    const oldBid = ctx.order(alice, true, ONE, BTC_PRICE);
    await exchange.connect(alice).requestExit(BTC, 0);
    await pass(f, FORCED_EXIT_DELAY - 60);
    // the operator tries to void the request with a minimum-size fill of that bid
    const sell = ctx.order(carol, false, wad("0.001"), BTC_PRICE);
    expect(await ctx.settleError(await ctx.match(alice, oldBid, carol, sell, wad("0.001")))).to.equal("OnlyReducingAllowed");
    // a flip is refused too, a reduction is not
    expect(await ctx.settleError(await ctx.trade(bob, alice, wad(2), BTC_PRICE))).to.equal("OnlyReducingAllowed");
    await ctx.settleOk([await ctx.trade(bob, alice, wad("0.1"), BTC_PRICE)]);
    expect((await exchange.exitRequest(alice.address, BTC))[0]).to.not.equal(0);
    await pass(f, 60);
    await exchange.connect(alice).forceExit(BTC, bob.address, MAX);
    expect((await exchange.getPosition(alice.address, BTC)).size).to.equal(0);
    // other markets, and this one once she is out, trade as usual
    await ctx.settleOk([await ctx.match(alice, oldBid, carol, ctx.order(carol, false, wad("0.001"), BTC_PRICE), wad("0.001"))]);
  });

  it("second review 1: a liquidatable account cannot close its position by taking somebody's exit", async () => {
    const f = await loadFixture(deployFixture);
    const { exchange, ctx, alice, bob, carol } = f;
    await exchange.connect(alice).deposit(usdc(10_100));
    await exchange.connect(bob).deposit(usdc(100_000));
    await exchange.connect(carol).deposit(usdc(100_000));
    await ctx.settleOk([await ctx.trade(alice, bob, ONE, BTC_PRICE)]);
    await exchange.connect(bob).requestExit(BTC, 100);
    await pass(f, EXIT_DELAY, wad(44_000)); // alice: value 4,090 < maintenance 4,400
    await expect(exchange.connect(alice).fillExit(bob.address, BTC, MAX, 0))
      .to.be.revertedWithCustomError(exchange, "AccountLiquidatable")
      .withArgs(alice.address);
    // a healthy taker, and one that opens, are served
    await exchange.connect(carol).fillExit(bob.address, BTC, wad("0.5"), 0);
    await exchange.connect(alice).deposit(usdc(1_000));
    await exchange.connect(alice).fillExit(bob.address, BTC, MAX, 0);
    expect((await exchange.getPosition(alice.address, BTC)).size).to.equal(wad("0.5"));
  });

  it("second review 4: the taker names the slippage it expects", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, alice, carol } = f;
    await exchange.connect(alice).requestExit(BTC, 500);
    await pass(f, EXIT_DELAY);
    await exchange.connect(alice).requestExit(BTC, 0); // withdrawn in front of the taker
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, MAX, 500)).to.be.revertedWithCustomError(exchange, "PriceNotCrossed");
    await exchange.connect(alice).requestExit(BTC, 500);
    await exchange.connect(carol).fillExit(alice.address, BTC, MAX, 500);
    expect((await exchange.getPosition(carol.address, BTC)).entryNotional).to.equal(usdc(47_500));
  });

});

describe("Exit requests run out", () => {
  it("review 4: three days after it was made a request is void; a new one waits again", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, alice, bob, carol } = f;
    await exchange.connect(alice).requestExit(BTC, 100);
    const [first] = await exchange.exitRequest(alice.address, BTC);
    await pass(f, 3 * DAY - 60);
    // still good, and a new call keeps the clock
    await exchange.connect(alice).requestExit(BTC, 0);
    expect((await exchange.exitRequest(alice.address, BTC))[0]).to.equal(first);
    await pass(f, 120);
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, MAX, 0)).to.be.revertedWithCustomError(exchange, "NoExitRequest");
    await expect(exchange.connect(alice).forceExit(BTC, bob.address, MAX)).to.be.revertedWithCustomError(exchange, "NoExitRequest");
    // asking again starts over
    await exchange.connect(alice).requestExit(BTC, 0);
    expect((await exchange.exitRequest(alice.address, BTC))[0]).to.equal(await time.latest());
    await expect(exchange.connect(alice).forceExit(BTC, bob.address, MAX)).to.be.revertedWithCustomError(exchange, "ExitNotReady");
    await pass(f, FORCED_EXIT_DELAY);
    await exchange.connect(alice).forceExit(BTC, bob.address, MAX);
  });

  it("review 4: a request made for a small position does not cover a larger one", async () => {
    const f = await loadFixture(deployFixture);
    const { exchange, ctx, alice, bob, carol } = f;
    for (const s of [alice, bob, carol]) await exchange.connect(s).deposit(usdc(100_000));
    await ctx.settleOk([await ctx.trade(alice, bob, wad("0.01"), BTC_PRICE)]);
    await exchange.connect(alice).requestExit(BTC, 500);
    await pass(f, DAY);
    // while it is live the position cannot grow through fills ...
    expect(await ctx.settleError(await ctx.trade(alice, bob, wad(3), BTC_PRICE))).to.equal("OnlyReducingAllowed");
    // ... and once it has run out it covers nothing
    await pass(f, 2 * DAY + 1);
    expect(await exchange.exitRequest(alice.address, BTC)).to.deep.equal([0n, 0n]); // second review 5
    await ctx.settleOk([await ctx.trade(alice, bob, wad(3), BTC_PRICE)]);
    await expect(exchange.connect(carol).fillExit(alice.address, BTC, MAX, 0)).to.be.revertedWithCustomError(exchange, "NoExitRequest");
  });
});

describe("Emergency", () => {
  it("owner or guardian start it; it pauses and lasts 24 hours", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, owner, alice, stranger } = f;
    await exchange.setGuardian(stranger.address);
    await expect(exchange.connect(alice).startEmergency())
      .to.be.revertedWithCustomError(exchange, "OwnableUnauthorizedAccount")
      .withArgs(alice.address);
    const tx = await exchange.connect(stranger).startEmergency();
    const until = (await time.latest()) + DAY;
    await expect(tx).to.emit(exchange, "EmergencyStarted").withArgs(until);
    await expect(tx).to.emit(exchange, "Paused").withArgs(true);
    expect(await exchange.paused()).to.equal(true);
    expect(await exchange.emergencyUntil()).to.equal(until);

    // the guardian cannot end it, the owner can
    await expect(exchange.connect(stranger).endEmergency()).to.be.revertedWithCustomError(exchange, "OwnableUnauthorizedAccount");
    await expect(exchange.connect(owner).setPaused(false)).to.be.revertedWithCustomError(exchange, "EmergencyActive");
    await expect(exchange.connect(owner).endEmergency()).to.emit(exchange, "EmergencyEnded");
    expect(await exchange.emergencyUntil()).to.equal(await time.latest());
    await expect(exchange.connect(owner).endEmergency()).to.be.revertedWithCustomError(exchange, "NoEmergency");
    // still paused until the owner says otherwise
    expect(await exchange.paused()).to.equal(true);
    await exchange.connect(owner).setPaused(false);
  });

  it("nothing trades, is liquidated or exits during it", async () => {
    const f = await loadFixture(deployFixture);
    const { exchange, ctx, alice, bob, carol } = f;
    await exchange.connect(alice).deposit(usdc(10_100));
    await exchange.connect(bob).deposit(usdc(100_000));
    await exchange.connect(carol).deposit(usdc(100_000));
    await ctx.settleOk([await ctx.trade(alice, bob, ONE, BTC_PRICE)]);
    await exchange.connect(bob).requestExit(BTC, 0);
    await pass(f, FORCED_EXIT_DELAY, wad(44_000)); // alice is liquidatable
    expect(await exchange.isLiquidatable(alice.address)).to.equal(true);

    await exchange.startEmergency();
    // not even a reducing fill
    expect(await ctx.settleError(await ctx.trade(bob, alice, ONE, wad(44_000)))).to.equal("EmergencyActive");
    await expect(exchange.connect(carol).liquidate(alice.address, BTC, MAX)).to.be.revertedWithCustomError(exchange, "EmergencyActive");
    await expect(exchange.connect(carol).fillExit(bob.address, BTC, MAX, 0)).to.be.revertedWithCustomError(exchange, "EmergencyActive");
    await expect(exchange.connect(bob).forceExit(BTC, alice.address, MAX)).to.be.revertedWithCustomError(exchange, "EmergencyActive");
    // what stays open
    await exchange.connect(alice).deposit(usdc(1));
    await exchange.connect(alice).cancelOrder(1);
    await exchange.connect(alice).requestExit(BTC, 0);
    await exchange.connect(carol).depositInsurance(usdc(1));
    await exchange.connect(carol).withdraw(usdc(100_000)); // no positions

    // it ends by itself
    await pass(f, DAY, wad(44_000));
    await expect(exchange.connect(bob).liquidate(alice.address, BTC, wad("0.1"))).to.emit(exchange, "Liquidation");
    expect(await exchange.paused()).to.equal(true);
  });

  it("the first review's scenario: a price that doubles cannot be withdrawn against", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, oracle, alice, bob, carol } = f;
    await oracle.setPrice(BTC, wad(100_000)); // a bad round
    // Without the freeze alice could take out more than she ever put in.
    expect(await exchange.freeCollateral(alice.address)).to.equal(usdc(99_990 + 50_000 - 20_000));

    await exchange.startEmergency();
    for (const s of [alice, bob]) {
      expect(await exchange.freeCollateral(s.address)).to.equal(0);
      await expect(exchange.connect(s).withdraw(1)).to.be.revertedWithCustomError(exchange, "EmergencyActive");
    }
    // an account without positions is not affected
    expect(await exchange.freeCollateral(carol.address)).to.equal(usdc(100_000));
    await exchange.connect(carol).withdraw(usdc(100_000));
  });

  it("review 5: a price that is far too low does not let a short take its margin out", async () => {
    const f = await loadFixture(deployFixture);
    const { exchange, oracle, ctx, alice, bob } = f;
    await exchange.connect(alice).deposit(usdc(100_000));
    await exchange.connect(bob).deposit(usdc(10_100));
    await ctx.settleOk([await ctx.trade(alice, bob, ONE, BTC_PRICE)]);
    await oracle.setPrice(BTC, wad(500)); // bob's requirement would be 100 instead of 10,000
    await exchange.startEmergency();
    expect(await exchange.freeCollateral(bob.address)).to.equal(0);
    await expect(exchange.connect(bob).withdraw(usdc(9_975))).to.be.revertedWithCustomError(exchange, "EmergencyActive");
    await expect(exchange.connect(bob).withdraw(1)).to.be.revertedWithCustomError(exchange, "EmergencyActive");
  });

  it("review 6: a feed that stays wrong can be kept frozen for as long as it takes", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, oracle, alice, stranger } = f;
    await exchange.setGuardian(stranger.address);
    await oracle.setPrice(BTC, wad(100_000));
    await exchange.connect(stranger).startEmergency();
    for (let day = 0; day < 5; day++) {
      await pass(f, DAY - 600, wad(100_000));
      await exchange.connect(stranger).startEmergency(); // renewed before it lapses
      expect(await exchange.emergencyUntil()).to.equal((await time.latest()) + DAY);
      await expect(exchange.connect(alice).withdraw(usdc(129_990))).to.be.revertedWithCustomError(exchange, "EmergencyActive");
    }
    // the owner replaces the feed (here: the price is right again) and ends it
    await oracle.setPrice(BTC, BTC_PRICE);
    await exchange.endEmergency();
    await expect(exchange.connect(alice).withdraw(usdc(129_990))).to.be.revertedWithCustomError(exchange, "InsufficientFreeCollateral");
    await exchange.connect(alice).withdraw(usdc(89_990));
  });

  it("it can also be started again after it lapsed", async () => {
    const f = await loadFixture(openFixture);
    const { exchange } = f;
    await exchange.startEmergency();
    await time.increase(DAY + 1);
    expect(await exchange.emergencyUntil()).to.be.lt(await time.latest());
    await expect(exchange.startEmergency()).to.emit(exchange, "EmergencyStarted");
  });

  it("funding stops with the pause it brings", async () => {
    const f = await loadFixture(openFixture);
    const { exchange, ctx, carol, dave } = f;
    await pass(f, HOUR);
    await ctx.settleOk([...(await ctx.feeVolume()), await ctx.trade(carol, dave, wad("0.001"), wad(52_000))]); // a premium is on record
    await time.increase(600);
    await exchange.startEmergency();
    const cumulative = await exchange.cumulativeFunding(BTC);
    expect(cumulative).to.be.gt(0); // charged up to the freeze
    await pass(f, DAY);
    await exchange.updateFunding(BTC);
    expect(await exchange.cumulativeFunding(BTC)).to.equal(cumulative);
  });
});

describe("Funding is bounded by the fees its period paid", () => {
  const CAP = 10n ** 15n; // 10 bps per hour, WAD

  /** alice long 1 / bob short 1 at the index; a fresh funding period starts at t0 with no fills in it. */
  async function quietMarket() {
    const f = await openFixture();
    await pass(f, HOUR);
    await f.exchange.updateFunding(BTC);
    const t0 = Number(await f.exchange.lastFundingTime(BTC));
    const accrueAt = async (seconds: number) => {
      await time.setNextBlockTimestamp(t0 + seconds - 1);
      await f.oracle.setPrice(BTC, BTC_PRICE);
      await time.setNextBlockTimestamp(t0 + seconds);
      await f.exchange.updateFunding(BTC);
    };
    return { ...f, t0, accrueAt };
  }

  it("the reviewer's scenario: a minimum-size fill between two own accounts at the band edge", async () => {
    const f = await quietMarket();
    const { exchange, ctx, alice, bob, carol, dave, t0, accrueAt } = f;
    // carol and dave belong to one owner, who wants the longs to pay: 0.001 BTC, 5% above the index
    const wash = await ctx.trade(carol, dave, wad("0.001"), wad(52_500));
    await time.setNextBlockTimestamp(t0 + 1);
    await ctx.settleOk([wash]);
    const fees = usdc("0.0105") + usdc("0.02625"); // 2 bps + 5 bps of 52.50
    const aliceBefore = await exchange.accountValue(alice.address);
    const bobBefore = await exchange.accountValue(bob.address);

    await accrueAt(HOUR);
    // Before the bound: one hour at the cap, 50 USDC per BTC. Now the whole long side
    // (1.001 BTC) pays no more than the 0.03675 USDC the fill cost in fees.
    const paidByAlice = aliceBefore - (await exchange.accountValue(alice.address));
    const receivedByBob = (await exchange.accountValue(bob.address)) - bobBefore;
    expect(paidByAlice).to.be.gt(0);
    expect(paidByAlice).to.be.lte(fees);
    expect(receivedByBob).to.be.lte(paidByAlice);
    expect(await exchange.cumulativeFunding(BTC)).to.be.lt(wad("0.04"));
  });

  it("whatever the size of the wash, all receivers together collect at most its fees", async () => {
    for (const size of ["0.01", "0.5", "3", "5"]) {
      const f = await quietMarket();
      const { exchange, ctx, alice, bob, carol, dave, feeRecipient, t0, accrueAt } = f;
      const feesBefore = await exchange.balanceOf(feeRecipient.address);
      const wash = await ctx.trade(carol, dave, wad(size), wad(52_500));
      await time.setNextBlockTimestamp(t0 + 1);
      await ctx.settleOk([wash]);
      const fees = (await exchange.balanceOf(feeRecipient.address)) - feesBefore;
      const before = await Promise.all([alice, bob, carol, dave].map((s) => exchange.accountValue(s.address)));

      await accrueAt(HOUR);
      const after = await Promise.all([alice, bob, carol, dave].map((s) => exchange.accountValue(s.address)));
      const received = after[1] - before[1] + (after[3] - before[3]); // the two shorts
      const paid = before[0] - after[0] + (before[2] - after[2]); // the two longs
      expect(received, `size ${size}`).to.be.gt(0);
      expect(received, `size ${size}`).to.be.lte(fees);
      // payers pay the ceiling, receivers get the floor
      expect(paid - received, `size ${size}`).to.be.gte(0).and.lte(2);
      // the rate cap still holds on top
      expect(await exchange.cumulativeFunding(BTC), `size ${size}`).to.be.lte(wad(50));
    }
  });

  it("with enough real volume the rate is the premium, as before", async () => {
    const f = await quietMarket();
    const { exchange, ctx, carol, dave, t0, accrueAt } = f;
    const fills = [...(await ctx.feeVolume()), await ctx.trade(carol, dave, wad("0.001"), wad(50_025))]; // 5 bps
    await time.setNextBlockTimestamp(t0 + 60);
    await ctx.settleOk(fills);
    await time.setNextBlockTimestamp(t0 + HOUR - 1);
    await f.oracle.setPrice(BTC, BTC_PRICE);
    await time.increaseTo(t0 + HOUR);
    expect(await exchange.currentFundingRate(BTC)).to.equal((5n * 10n ** 14n * 3_540n) / 3_600n);
    expect(await exchange.currentFundingRate(BTC)).to.be.lt(CAP);
  });

  it("a late accrual does not stretch the bound: eight hours charged, still at most the fees", async () => {
    const f = await quietMarket();
    const { exchange, ctx, alice, carol, dave, feeRecipient, t0, accrueAt } = f;
    const feesBefore = await exchange.balanceOf(feeRecipient.address);
    const wash = await ctx.trade(carol, dave, wad("0.5"), wad(52_500));
    await time.setNextBlockTimestamp(t0 + 60);
    await ctx.settleOk([wash]);
    const fees = (await exchange.balanceOf(feeRecipient.address)) - feesBefore; // 18.375
    const before = await exchange.accountValue(alice.address);
    // nobody accrues for eight hours: all eight are charged in one go
    await accrueAt(8 * HOUR);
    const paid = before - (await exchange.accountValue(alice.address));
    expect(paid).to.be.gt(0);
    // alice holds 1 of the 1.5 BTC that pay; the whole side pays at most the fees
    expect(paid).to.be.lte((fees * 2n) / 3n + 1n);
    expect(paid).to.be.gte((fees * 2n) / 3n - 1n);
  });

  it("fees do not carry over: a period without fills pays nothing", async () => {
    const f = await quietMarket();
    const { exchange, ctx, t0, accrueAt } = f;
    const fills = await ctx.feeVolume(); // 1,400 USDC of fees at the index
    await time.setNextBlockTimestamp(t0 + 60);
    await ctx.settleOk(fills);
    const cumulative = await exchange.cumulativeFunding(BTC);
    await accrueAt(HOUR);
    expect(await exchange.cumulativeFunding(BTC)).to.equal(cumulative); // traded at the index: no premium
    // next period: one tiny fill at the edge gets no help from last period's fees
    const wash = await ctx.trade(f.carol, f.dave, wad("0.001"), wad(52_500));
    await time.setNextBlockTimestamp(t0 + HOUR + 1);
    await ctx.settleOk([wash]);
    await accrueAt(2 * HOUR);
    expect((await exchange.cumulativeFunding(BTC)) - cumulative).to.be.lt(wad("0.04"));
  });
});
