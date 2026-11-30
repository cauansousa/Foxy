# Foxy — perpetuals exchange (MVP spec)

Non-custodial perpetual futures. Traders sign orders in their wallet (EIP-712);
an off-chain engine matches them; an on-chain contract verifies both signatures,
enforces margin and moves balances. The operator can order and censor matches
but can never move funds without two valid trader signatures.

## Layout

| Dir | What | Stack |
|---|---|---|
| `contracts/` | `Exchange` (custody, margin, settlement, funding, liquidation), oracle adapters, deploy script | Solidity 0.8.26, Hardhat (solc-js) |
| `engine/` | Order book, matching, settlement submitter, REST/WS API, liquidation + funding keeper | TypeScript, Node 22, viem |
| `web/` | Trading UI | Vite, React, wagmi/viem |
| `shared/` | ABI, EIP-712 types, constants (no dependencies) | TypeScript |

The source of truth for the on-chain interface is
`contracts/src/interfaces/IExchange.sol`, mirrored in `shared/src/index.ts`.

## Rules

- Collateral: USDC only (6 decimals). Sizes and prices are 18-decimal WAD.
- Margin: cross-margin per account across all markets.
  `accountValue = balance + Σ unrealizedPnL − Σ pendingFunding`, at oracle (index) prices.
- Every fill needs a fresh index price and a fill price within a fixed band around it
  (`maxPriceDeviationBps`, 5% by default). The band plus the taker fee must stay below
  maintenance margin, so a fill at the worst in-band price cannot worsen an account's health.
- A fill is accepted only if, after it, each side either satisfies initial margin, or
  strictly reduced its position without flipping, kept a non-negative account value and
  did not lower its health (`accountValue − maintenance requirement`).
- Withdrawals must leave initial margin satisfied.
- Orders must carry a non-zero expiry at most `maxOrderLifetime()` (30 days) ahead; the
  engine accepts at most 7 days. Nonces must increase over time per trader (clients use a
  millisecond timestamp in the high bits), so `cancelAllOrders(minValidNonce)` cancels
  everything signed before a point in time. Only on-chain cancels bind the contract.
- Fees: maker/taker bps of notional, charged in USDC, paid to the fee recipient.
- Funding: hourly; longs pay shorts when the rate is positive. Each fill records its premium
  against the index at that fill, `(price − index) / index`, clamped to the cap; the rate is
  the time-weighted average of those premiums over the period, with time before the first
  fill at zero and no fill counting for more than one interval. A market that trades at the
  index, or does not trade, pays nothing. The funding one side pays the other in a period
  never exceeds the trading fees paid on that period's fills, so that setting the rate
  with fills between one's own accounts costs at least what it moves. Nothing accrues while paused or in an inactive
  market. Accrued through a cumulative index, settled into balance whenever a position is
  touched.
- Liquidation: anyone may take over a position of an account below maintenance margin at
  the index price. The liquidator becomes the counterparty, so it needs its own collateral
  and must satisfy initial margin afterwards. A position of the liquidated trader in another
  market whose price is unavailable is valued at the last good price the exchange saw (entry
  if none), so one stale feed cannot shield an account; the liquidator then gets no share of
  the penalty. Penalty (bps of notional) is split between liquidator and insurance
  fund. Losses beyond the account's value are covered by the insurance fund; any
  remainder is recorded as bad debt (event) — socialized loss/ADL is out of MVP scope.
- Oracle: `IOracle.getPrice(marketId) → (priceWad, updatedAt)`; stale prices revert.
  Chainlink adapter for production, mock for tests/local.
- Insurance fund: anyone may deposit USDC into it (`depositInsurance`); a deposit repays
  recorded bad debt first. There is no withdrawal.
- Exit without the operator: a trader files `requestExit(marketId, maxSlippageBps)` on-chain.
  After 10 minutes anyone may take the position over at the index price less that slippage
  (`fillExit`, the taker needs its own margin). After 4 hours the trader may close against
  any account holding the opposite side, at the index price and without its consent
  (`forceExit`). The trader pays the taker fee and must pass the margin rule for reducing
  trades; an exit sets no mark price and no funding premium. An account under maintenance
  margin can neither exit, be closed against, nor close a position of its own by taking
  somebody's exit: it is liquidated. While a request is live, fills cannot add to the
  position or flip it. A request ends when the position closes, flips or grows, and three
  days after it was made. `fillExit` takes the slippage the taker expects and reverts if
  the request offers less. Exits need a fresh
  index price.
- Guardian: an account that can pause and start an emergency but not undo either, so both
  stay fast when the owner sits behind a timelock.
- Emergency (`startEmergency`, owner or guardian): for when the index price cannot be
  trusted. Pauses and, for 24 hours, blocks every fill, liquidation and exit, and every
  withdrawal by an account with an open position. Calling it again restarts the 24 hours,
  so a feed that stays wrong can be kept frozen until the owner has replaced it; the owner
  can end it at any time. Exits therefore protect a trader against the operator, not
  against the owner and guardian acting together.
- Admin: owner adds/updates markets, sets operators, fee recipient, pause. Pause blocks
  settlement of position-increasing matches; deposits, withdrawals, cancels,
  liquidations and exits stay open.

## Engine API (default port 8080)

- `POST /orders` `{ order, signature }` → `{ orderHash, status, fills[] }`
- `DELETE /orders/:orderHash` `{ signature }` (EIP-712 `Cancel`)
- `GET /markets`, `GET /orderbook/:marketId?depth=`, `GET /trades/:marketId`
- `GET /orders?trader=0x..` (open orders), `GET /health`
- `WS /ws` — subscribe `{ op: "subscribe", channel: "orderbook" | "trades", marketId }`

All bigints travel as decimal strings in JSON.

## Local development

1. `cd contracts && npx hardhat node`
2. `cd contracts && npx hardhat run scripts/deploy.ts --network localhost`
   → writes `contracts/deployments/localhost.json`
3. `cd engine && npm run dev`
4. `cd web && npm run dev`
