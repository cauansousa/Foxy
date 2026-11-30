// Smoke test of the exit-without-operator path and the emergency freeze against a local
// hardhat node + running engine. Run it right after scripts/e2e-local.ts, which leaves
// account #3 long 0.2 BTC against account #2.
// Usage: npx tsx scripts/exit-local.ts
// It moves the chain's clock four hours ahead, after which the engine refuses orders
// (clock skew): start from a fresh node and deployment for the next run.
import { readFileSync } from "node:fs";
import { createPublicClient, createTestClient, createWalletClient, http, maxUint256, parseAbi, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { hardhat } from "viem/chains";
import {
  EXCHANGE_ABI, ORDER_TYPES, EIP712_DOMAIN_NAME, EIP712_DOMAIN_VERSION, FORCED_EXIT_DELAY_SECONDS,
  type Deployment,
} from "../../shared/src/index.ts";

const ENGINE = process.env.ENGINE_URL ?? "http://127.0.0.1:8080";
const RPC = process.env.RPC_URL ?? "http://127.0.0.1:8545";
const dep: Deployment = JSON.parse(readFileSync(new URL("../../contracts/deployments/localhost.json", import.meta.url), "utf8"));
const exchangeAbi = parseAbi(EXCHANGE_ABI);
const oracleAbi = parseAbi(["function setPrice(uint32 marketId, uint256 priceWad)"]);
const adminAbi = parseAbi(["function setPaused(bool paused)"]);
const pub = createPublicClient({ chain: hardhat, transport: http(RPC) });
const test = createTestClient({ chain: hardhat, mode: "hardhat", transport: http(RPC) });

// Hardhat accounts #0 (owner in the local deployment), #2 and #3: well-known test keys.
const owner = privateKeyToAccount("0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
const alice = privateKeyToAccount("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a");
const bob = privateKeyToAccount("0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6");

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`ok  ${msg}`);
}

async function send(acct: typeof alice, address: `0x${string}`, abi: readonly unknown[], functionName: string, args: readonly unknown[] = []) {
  const w = createWalletClient({ account: acct, chain: hardhat, transport: http(RPC) });
  const hash = await w.writeContract({ address, abi, functionName, args } as never);
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${functionName} reverted`);
}

/** Posts an order and returns the HTTP status with the body, whatever the outcome. */
async function post(acct: typeof alice, isBuy: boolean, size: string, price: string, reduceOnly = false) {
  const order = {
    trader: acct.address, marketId: 0, isBuy, reduceOnly,
    size: parseUnits(size, 18), limitPrice: parseUnits(price, 18),
    nonce: BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1000)),
    expiry: BigInt(Math.floor(Date.now() / 1000) + 3600),
  };
  const signature = await acct.signTypedData({
    domain: { name: EIP712_DOMAIN_NAME, version: EIP712_DOMAIN_VERSION, chainId: dep.chainId, verifyingContract: dep.exchange },
    types: ORDER_TYPES, primaryType: "Order", message: order,
  });
  const body = JSON.stringify({ order, signature }, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
  const res = await fetch(`${ENGINE}/orders`, { method: "POST", headers: { "content-type": "application/json" }, body });
  return { status: res.status, text: JSON.stringify(await res.json()) };
}

/** Repeats `attempt` until it returns true: the engine re-reads the chain every few seconds. */
async function eventually(attempt: () => Promise<boolean>, seconds = 40): Promise<boolean> {
  for (let i = 0; i < seconds * 2; i++) {
    if (await attempt()) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

const size = async (who: `0x${string}`) =>
  (await pub.readContract({ address: dep.exchange, abi: exchangeAbi, functionName: "getPosition", args: [who, 0] })).size;

async function main() {
  const prices = await Promise.all([0, 1].map((id) => pub.readContract({ address: dep.exchange, abi: exchangeAbi, functionName: "indexPrice", args: [id] })));
  const px = (prices[0]! / 10n ** 18n).toString();
  const long = await size(bob.address);
  assert(long > 0n && (await size(alice.address)) === -long, "starting point: account #3 is long against account #2 (run e2e-local.ts first)");

  // --- exit request -----------------------------------------------------------------
  await send(bob, dep.exchange, exchangeAbi, "requestExit", [0, 0]);
  const [requestedAt] = await pub.readContract({ address: dep.exchange, abi: exchangeAbi, functionName: "exitRequest", args: [bob.address, 0] });
  assert(requestedAt !== 0n, "exit request is on record in the contract");

  let last = "";
  const refused = await eventually(async () => {
    const r = await post(bob, true, "0.01", px);
    last = `${r.status} ${r.text}`;
    return r.status === 409 && r.text.includes("EXIT_REQUESTED");
  });
  assert(refused, `the engine refuses an order that would add to the position (${last.slice(0, 120)})`);
  const reduce = await post(bob, false, "0.05", (Number(px) + 1000).toString(), true);
  assert(reduce.status === 200, `a reduce-only order is still accepted (${reduce.status})`);

  // --- emergency ---------------------------------------------------------------------
  await send(owner, dep.exchange, exchangeAbi, "startEmergency");
  const frozen = await eventually(async () => {
    const r = await post(alice, true, "0.01", px);
    last = `${r.status} ${r.text}`;
    return r.status === 503 && r.text.includes("EXCHANGE_EMERGENCY");
  });
  assert(frozen, `the engine refuses every order during the emergency (${last.slice(0, 120)})`);
  const health = await (await fetch(`${ENGINE}/health`)).json();
  assert(health.chain?.emergencyUntil != null, "GET /health reports the emergency");
  let blocked = false;
  try {
    await send(bob, dep.exchange, exchangeAbi, "withdraw", [1n]);
  } catch {
    blocked = true;
  }
  assert(blocked, "an account with a position cannot withdraw during the emergency");
  await send(owner, dep.exchange, exchangeAbi, "endEmergency");
  await send(owner, dep.exchange, adminAbi, "setPaused", [false]);

  // --- forced exit ---------------------------------------------------------------------
  await test.increaseTime({ seconds: Number(FORCED_EXIT_DELAY_SECONDS) });
  for (const id of [0, 1]) await send(owner, dep.oracle, oracleAbi, "setPrice", [id, prices[id]!]); // fresh prices
  await send(bob, dep.exchange, exchangeAbi, "forceExit", [0, alice.address, maxUint256]);
  assert((await size(bob.address)) === 0n, "account #3 is out of its position, without the operator");
  assert((await size(alice.address)) === 0n, "account #2's opposite position was closed against it");
  await send(bob, dep.exchange, exchangeAbi, "withdraw", [parseUnits("1000", 6)]);
  assert(true, "and it can withdraw");
  console.log("\nEXIT SMOKE TEST PASSED");
}
main().catch((e) => { console.error(e); process.exit(1); });
