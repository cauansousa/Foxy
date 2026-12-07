# Foxy — web

Trading UI for the Foxy perpetuals exchange. Vite + React + TypeScript, wagmi v2 / viem,
injected wallet only (MetaMask and similar). The UI is in Brazilian Portuguese.

The app never asks for, sees or stores private keys: orders and cancels are EIP-712 messages
signed in the wallet, deposits/withdrawals are ordinary wallet transactions.

## Run

```sh
npm install
npm run dev          # http://localhost:5173 — local node + deployment + engine (see docs/SPEC.md)
npm run dev:mock     # standalone (vite --mode mock, reads .env.mock): fake engine, chain and wallet
npm run dev:testnet  # dev server against Arbitrum Sepolia (reads .env.testnet.local)
```

Other scripts: `npm run build`, `npm run build:testnet`, `npm run typecheck`, `npm test` (vitest).

## Configuration

All values are public (bundled into the page): never put keys or secrets in them.

| Variable | Default | Meaning |
|---|---|---|
| `VITE_CHAIN_ID` | `31337` | `31337` local node, `421614` Arbitrum Sepolia. A wallet on another chain gets a banner with a switch/add-network button |
| `VITE_ENGINE_URL` | `http://localhost:8080` | Engine REST base URL; the WebSocket is `<same host>/ws` (`wss` when the URL is `https`) |
| `VITE_RPC_URL` | chain default | JSON-RPC for chain reads. Local: `http://127.0.0.1:8545`; Arbitrum Sepolia: Arbitrum's public endpoint |
| `VITE_EXCHANGE_ADDRESS` | — | `Exchange` contract |
| `VITE_USDC_ADDRESS` | — | Collateral token |
| `VITE_EXPLORER_URL` | — | Explorer base URL, only for chain ids other than the two above |
| `VITE_MOCK` | — | `1` enables mock mode (dev server only) |

Env files: `.env.local` for local work (template: `.env.example`), `.env.testnet.local` for the
testnet mode (template: `.env.testnet.example`). Both `*.local` files are git-ignored.

**Addresses in dev.** The dev server reads every `../contracts/deployments/<network>.json` and uses
the one whose `chainId` equals `VITE_CHAIN_ID` for any address not set in the env; it restarts when
those files change. **Production builds ignore these files** and take addresses from env only.

**Networks.**
- Local (31337): the account panel has a "mint test USDC" button (calls `mint` on the mock token).
- Arbitrum Sepolia (421614): a "test network — do not use real funds" banner (dismissible per
  browser session), explorer links for transactions and for the exchange address in the footer, and
  a note that test USDC comes from Circle's faucet and gas ETH from an Arbitrum Sepolia faucet.

**Wallets.** Every wallet extension that announces itself (EIP-6963) is listed in the connect menu;
without any, the app falls back to `window.ethereum`.

## Deploying to the testnet (static site)

```sh
cp .env.testnet.example .env.testnet.local   # fill in engine URL and the two addresses
npm run build:testnet                        # typecheck + build into dist/
```

Host the contents of `dist/` on any static file host (it is a single page: `index.html` plus
hashed files under `assets/`, which can be cached indefinitely; do not cache `index.html`).
The site must be served over **https** (wallets require a secure context) and, because the page is
https, the engine must be too (`https://` / `wss://`), or the browser blocks the requests.

On the engine side set `CORS_ORIGIN` to the site's exact origin (scheme + host, no trailing slash,
e.g. `https://app.example.org`); otherwise the browser refuses every REST call. The addresses and
chain id in the build must be the ones the engine itself runs with.

To check a build locally: `npm run preview` serves `dist/`.

## Mock mode

`npm run dev:mock` (`vite --mode mock`, which loads `.env.mock` with `VITE_MOCK=1`) swaps in `src/mock/`: an in-memory engine (markets, a moving
book, trades, open orders) and a fake EIP-1193 provider that answers contract reads, "mines"
approve/deposit/withdraw/mint/cancel instantly and returns dummy signatures. Engine failures can be
injected from the URL: `?mockSubmit=timeout,unknown` (order registered, answer lost, then idempotent
success), `?mockSubmit=lost`, `?mockSubmit=refused`, `?mockCancel=fail`, `?mockCancel=notfound`;
`?mockBadDebt=1` shows the bad-debt warning; `?mockOiCap=1` the open-interest-cap banner;
`?mockSubmit=closed` an order closed by the engine whose answer was lost; `?mockEngineStats=0` makes the mock engine report no
mirrored figures, so everything is read from the mock chain. It exists to develop
and screenshot the UI without a backend. It only works under the dev server and is not included in
production bundles. Setting `VITE_CHAIN_ID=421614` as well (e.g. in `.env.mock.local`) shows the
testnet variant of the UI.

## Market-data chart (`/grafico`)

A local tool, separate from trading: live BTCUSDT candles from Binance spot (public data, no key),
5 min and 60 min, with São Paulo time. Open `http://localhost:5173/grafico` under `npm run dev`; no
wallet, engine or chain is needed. It is **not** part of published builds: `vite build` leaves it
out unless `VITE_CHART=1` (`VITE_CHART=0` hides it in dev too), and every `npm run build*` ends
with `scripts/check-dist.mjs`, which fails if `dist/` contains the chart (so a stray `VITE_CHART=1`
in a host's environment breaks the build, CI included, instead of publishing it). A deliberate
local build needs `FOXY_ALLOW_CHART_IN_DIST=1` as well. Prices are in USDT, which is not the dollar. Binance's terms have not been
reviewed for anything beyond local, personal use.

- `src/marketdata/` — the data side, with no imports from the rest of the app.
  `types.ts` is the single candle format (`source`, `symbol`, `interval`, `openTime` in epoch ms UTC,
  O/H/L/C/volume as decimal text, `closed`) plus `InstrumentMeta` (tick size). `binance.ts` is the
  only file that knows Binance's wire format. `feed.ts` keeps a series current: 500 closed candles
  over REST, the forming candle over the WebSocket, and one REST request to repair the series when
  the stream reopens or skips a candle. `series.ts` merges and finds holes.
- `src/chart/` — the page. `draw.ts` decides between updating the last bar and redrawing the whole
  series (anything but the last candle changed = redraw, so the screen always equals the data).
  Tick size and daily figures retry by themselves after a failure. The page is a lazy-loaded
  chunk with `lightweight-charts` 5.3.0 (Apache-2.0); its logo on the chart is the attribution
  the licence notice asks for.

What to know:

- The price is Binance's, **not** the exchange's index or settlement price, and the page says so.
- A candle the source does not have stays a hole (an empty slot on the chart). Nothing is
  interpolated. A forming candle (`closed: false`) changes until it closes; a closed one is final.
- REST history has no "closed" flag. Binance ends every answer with the candle in progress, so
  the last row is taken as forming and the rest as closed; the local clock is not consulted.
- "Atrasado" (stale) appears after 10 s without data. Stream reconnects wait 1 s, 2 s, 4 s … up to
  30 s; a socket silent for 30 s is replaced. REST is asked only at start, on (re)connect and when
  the stream reveals a gap, never on a timer, and backs off on failure up to 5 min. After HTTP 429
  (2 min), 418 or 403 (10 min, doubling on repeat, or the server's `Retry-After` when longer) the
  adapter stops **every** request to the host, for all feeds on the page, because Binance escalates
  the ban for an IP that keeps asking. The pause lives in memory: reloading the page forgets it.
- The feed is written against Binance (stream URL, kline messages, 24h market with a candle in
  every slot). Consumers only see `Candle` and `FeedSnapshot`, so another source means another
  feed, not another chart. A source with sessions (B3) needs a calendar for "which candle comes
  next" before the gap rule applies; that is M4b work.
- A day starts at 03:00 UTC, midnight in São Paulo (D55). Binance only publishes days cut at
  00:00 UTC, so the daily figures are put together from its hourly candles
  (`src/marketdata/days.ts`): one request, 30 whole days, a day with an hour missing is left out.
  The table shows the last 3. They are
  asked again when the feed delivers the first candle of a new day (`src/chart/daily.ts`), not on
  a timer set by the local clock.
- `src/marketdata/clock.test.ts` runs one session with the local clock right, 10 min fast and
  10 min slow: the closed candles are the same in all three.
- Out of scope here: other symbols or intervals, a candle database, B3 assets.

### Page layout (phone first)

One top line (back, symbol, candle interval, feed state), a summary line (price and the first reader block as
the module sent it; the page picks nothing), the chart, a
row of layer switches (book, volume, lines, marks) and panels that start closed and remember what was left
open (`Fold.tsx`, keys `foxy.chart.fold.*`). A closed panel shows its state on its line (indicator failed,
server did not answer, late), so a failure is never hidden by a fold. On wide screens the panels sit in a column beside the chart and
the page itself does not scroll. Up to 640 px the chart drops the names written over the candles: lines keep
the coloured price on the axis and marks keep the arrow; the names are in the panels and in the corner
legend when a candle is touched. Sizes, spaces and the touch target are variables at the top of `chart.css`.

### Time-and-price grid view (local dev server only, off by default)

A second view of the page ("Mapa"): a grid of values over time and price, drawn on a canvas in two colours
(above the price, below it), strength relative to the largest cell of the window, a floor chosen on the
page, the data's own price as a line, and panels with the sums of each side and the levels the source
picked. `src/heat/` holds the generic format (`types.ts`), a strict reader and the drawing plan; nothing in
`web/` knows how the values are computed. Names, unit and the lines about the data are shown as they come.

- Source: one JSON file per window (`24h`, `3d`, `7d`) written by another process outside git; the dev
  server hands them over at `/mapa-dados/<window>.json` (`build/heatFiles.ts`, serve only, those three
  names only). Asked once a minute.
- Switch: `VITE_HEAT=1` in `web/.env.local`. Without it the view is not offered.
- The files run to megabytes; the dev server sends them gzipped.
- Vertical axis: the prices travelled in the window plus a reach chosen on the page (±3% to ±20%, or
  everything painted). The colour scale does not follow it: full strength is the largest cell of the grid.
- `asOf` (optional, ms): once it is 15 minutes old the levels and sums are no longer read out; the picture
  and the lines about the data stay.
- `/grafico?mapa=inventado` shows the view with invented numbers (`src/heat/fake.ts`), labelled as such, to
  work on the page without data.

### Order-book liquidity under the candles (local only)

`harness/tools/orderbook/book.py` records the BTCUSDT spot book on this machine and serves it on
`127.0.0.1:8766`. The dev server forwards `/liq` to it (`vite.config.ts`), so the chart reads it
from its own origin and no other port is exposed. The chart paints it as data, with no rule on top:

- walls over time: for each candle, every 10 USDT band that held at least a **floor** in BTC on
  one side (average over the candle) gets a thin stroke: green for resting buy orders (bids), red
  for resting sell orders (asks), the same colours as the bars at the right, stronger with the
  absolute quantity from the floor up to 4x the floor. Under the floor nothing is painted, and
  there is no background, so a wall that stays becomes one continuous thin line and the candles
  stay sharp. The floor is chosen next to the switch (5, 10, 20 or 50 BTC) and is the same for
  every column, whatever is loaded.
- at the right edge, bars for the book as it rests now (bids and asks apart, every band); a bar of
  full length stands for 2x the floor, written next to the scale.
- the drawing ends where the data ends: nothing above or below the price range the recorder knows
  for that candle (a hairline marks each end), and nothing at all for a candle it did not record.
- the price axis fits the visible candles by default and nothing painted under them stretches it.
  Dragging or zooming the axis by hand works as usual; a "Reenquadrar" button then appears on the
  chart and goes back to fitting the candles. Changing the interval does the same.

`src/liquidity/` reads and polls (everything once, then the newest columns every 10 s; a wrong
answer is refused whole), `src/chart/liquidityPlan.ts` is the geometry and
`src/chart/liquidityLayer.ts` the canvas. The switch is on the page and remembered in the browser;
off means nothing is asked. Tests use made-up books only. Recorded data never enters the repository.

### Volume profile (local dev server only)

`src/volume/` reads `GET /liq/volume` (the same local server as the order book, through the same
dev proxy): traded BTC per 10 USDT band, today since 00:00 UTC and the last 7 UTC days. The chart
draws one window at a time as grey bars at the left edge, under the candles
(`src/chart/volumePlan.ts`, `volumeLayer.ts`); the order book keeps the right edge and the colours.
The scale is absolute: the panel says how many BTC a full bar stands for, and a bar cut at full
length gets a mark at its tip. Nothing is ranked or highlighted. Tests use invented figures.

### Overlay: private indicators over the chart (local dev server only)

The chart can draw labelled price lines, marks on candles and a panel of phrases. What computes
them is **not in this repository**: it lives in the untracked `indicators/` folder at the
repository root and must never be committed, bundled or served outside this machine.

- `src/overlay/contract.ts` is all that `web/` knows: an entry file `indicators/src/web.ts`
  exporting `marker` and a pure `compute(input)` that answers lines, marks, phrases and notices.
  Nothing tracked may describe how they are calculated, name their parameters or keep their output.
- Turn it on with `VITE_INDICATORS=1` in `web/.env.local` and `npm run dev`. Without the folder the
  page says "Indicador não instalado"; without the flag, "Desligado".
- `src/overlay/load.ts` finds the file with `import.meta.glob` behind `import.meta.env.DEV`, so a
  build drops it. `src/overlay/run.ts` refuses a series with a hole ("série incompleta"), relays
  "aquecendo", and discards anything outside the contract: a forming candle can only carry a
  provisional mark, and phrases exist only for closed candles.
- `build/indicatorGuard.ts` (a Vite plugin) makes **any build fail** if a file of `indicators/`
  enters the module graph, gives the dev server access to that folder only with the flag, and
  then **refuses to start with `--host`**: the dev server hands out module source over HTTP.
- `scripts/check-dist.mjs` is the second layer, on the output: the indicators' names, the marker
  text, the folder path or any `.map` file in `dist/` fails the build. There is no override.
- The module may also send `levels`: up to 4 prices above and 4 below the last closed candle, already
  chosen, joined, ordered and measured (distance in % and in average daily ranges). `web/` only lists
  them as text (`src/chart/LevelsPanel.tsx`); it draws no line for them and decides nothing. The page
  hands the module the last 30 complete days.
- A phrase may name a `block`: those are listed apart, one line per block, title and text as sent, in
  one plain style. The module also receives raw data it may read: the closed 1-hour candles the page
  already loads (about a month) and the recorded order book, but only columns that are final (candle
  closed here and the recorder's `closed: true`), never the forming candle or the book "as of now"
  (`src/overlay/book.ts`). That is what makes a block say the same live and after a reload, and on a
  short and a long page (tested with the fake overlay, 150 against 500 candles). `web/` holds no
  block name and no state name.
- `scripts/reader-log.mjs` is a process meant to stay on: for every closed 5-minute and 1-hour candle
  it builds the page's input, runs the same `src/overlay/run.ts` and appends the blocks shown to
  `indicators/reader-log/YYYY-MM-DD.jsonl` (ignored by git), with the module's version and the hash
  of its thresholds. It holds no rule. It asks the public klines endpoint once per closed 5-minute
  candle and once per hour, through `build/requestGuard.ts` (weight ceiling, pause kept on disk so a
  restart respects it); before each request a weight-1 call reads what this IP already spent in
  the minute. The order book comes from the local server. A candle it did not read is marked as a
  gap and never filled in; a restart goes on from the last candle read; when a source file changes
  it ends and launchd starts it again with the new module. The log says what the reader would say,
  not what anyone saw. `--dry` prints one pass. Started by `harness/autostart.sh`.
- Tests here use `src/overlay/fake.ts`, a deliberately silly overlay. No test in `web/` may load
  the private module or store anything it produced. Green CI therefore says nothing about the
  real indicators or their phrases; those tests live in `indicators/` and run only locally.
- The page carries no disclaimer copy (single expert user, D3); the day turns at 03:00 UTC, midnight in
  São Paulo (D55).
- From the phone: the dev server accepts `*.ts.net` hosts so `tailscale serve` (tailnet only) can
  reach it. **Never `tailscale funnel`** this port with the flag on: that publishes the module
  source to the internet under the same host name, and nothing in the code can stop it.
- Never run `git clean -x` in this repository: it deletes `indicators/`, which has no history.

## Layout

- `src/lib/units.ts` — bigint parsing/formatting (WAD = 18 decimals, USDC = 6). No float math on amounts.
- `src/lib/risk.ts` — notional, fee, margin, PnL and the liquidation-price **estimate**.
- `src/lib/order.ts` — nonce, expiry, EIP-712 typed data, JSON wire form.
- `src/lib/chains.ts` — chain definitions, explorer links, deployment selection.
- `src/api/` — engine client: REST, WebSocket with reconnect, tolerant response normalization.
- `src/hooks/` — react-query hooks for engine data, chain reads and transaction flows.
- `src/components/` — the panels. `src/mock/` — mock mode.

Protocol constants, ABIs and EIP-712 types come from `../shared/src/index.ts` (alias `@shared`).

## Notes

- Data sources: the engine supplies the market list, book, trades and open orders. `GET /markets`
  also mirrors contract figures (index price, mark TWAP, funding rate, last/next funding time, open
  interest, last fill) and `GET /health` the insurance fund and bad debt; these are used when
  present, and each one that is `null` or missing is read from the contract instead, so a page
  load needs few RPC calls. Market parameters (re-read once a minute), the funding index, pause
  state, the price band, the oracle address, balances and positions always come from the contract.
- Clock: order expiries and the time part of nonces are dated from the engine's clock
  (`GET /health` `time`, the later of its host clock and chain time) while a reading at most
  5 minutes old exists, and from the device clock otherwise.
- Funding: the market bar shows the hourly rate the current period would apply
  (`currentFundingRate`, authoritative; positive = longs pay shorts; zero when the market trades at
  the index or not at all, and nothing accrues while paused; shown as "—" when unavailable; the TWAP
  is informational and never used to derive the rate), the countdown to the engine's `nextFundingTime` (or `lastFundingTime` + 1 h from the
  contract),
  the last fill and the period's mark TWAP. "Funding pendente" in the account panel is exact for
  what is already in the cumulative index (`size × (cumulativeFunding − snapshot)`); "Próx.
  funding" per position is an estimate (`notional at index × rate`). There is no funding or
  realized-PnL history: it is not available without an indexer and nothing is made up.
- "Estado do protocolo": insurance fund, recorded bad debt (shown with a warning only when
  non-zero), pause state and the exchange / oracle / USDC addresses.
- A 4xx answer without `outcome` (e.g. from a proxy in front of the engine) is treated as "not
  accepted": the request was refused before reaching the matching logic. Only 5xx, timeouts and
  network errors without `outcome` count as "unknown".
- Accessibility: every input has a label and its error is linked with `aria-describedby`; side,
  PnL and funding direction are never colour-only (▲/▼, signs, "paga"/"recebe"); tables have
  captions, header scopes, named row actions and are keyboard-scrollable; focus is always visible;
  text colours meet 4.5:1 on the dark panels.
- Order cost (margin on the index-price notional + fee + loss versus index) and the liquidation price are estimates. The liquidation price assumes only that market moves and ignores
  future funding. The contract decides.
- Cancelling: "Cancelar" signs an EIP-712 `Cancel` for the engine (free, instant, but only the
  engine honours it). "On-chain" calls `cancelOrder(nonce)` and "Cancelar todas on-chain" calls
  `cancelAllOrders(newMinValidNonce)` with a value above every nonce this browser signed; only these bind
  the contract. New orders always get a nonce at or above the on-chain `minValidNonce`.
- Submitting: an order is signed once. Every engine error carries `outcome`: `not_applied` means
  nothing changed (the signed order is dropped, a new one may be signed); `unknown` — also assumed
  for timeouts, network errors and 5xx bodies without the field — means the order may be live. Then
  the **same signed order** is resubmitted with backoff (the engine is idempotent by order hash and
  answers 200 with `duplicate: true` and the order's current state) and nothing else can be signed
  meanwhile. If it still cannot be confirmed, the user chooses: resubmit, discard (signs a `Cancel`
  and sends `{ signature, trader, nonce }`; the engine answers 200 even for an order it never saw,
  recording the nonce as dead — only a 200 resolves it, a 404 does not) or cancel on-chain. The
  signed order lives in memory only: reloading the page forgets it, so check "open orders" then.
- On-chain cancels bind from the moment the transaction confirms; the engine notices a couple of
  blocks later. Until then such an order stays in the list labelled "cancelada on-chain · motor
  atualizando".
- Nonces: `ms timestamp << 64 | 64 random bits`, never below the on-chain `minValidNonce` and never
  beyond the contract's bound `((chain time + 1 day) in ms) << 64`. The highest nonce handed to
  the wallet is remembered per account in `localStorage` so a bulk cancel covers earlier sessions
  on this browser; after a bulk cancel the listed orders are checked with `isCancelled`.
- Transactions: the UI waits up to 3 minutes for inclusion (1 on a local node), follows speed-ups,
  reports wallet-side cancellation/replacement and reverts, and never blocks: a timeout says the
  transaction may still confirm and links to the explorer. Chain reads are retried and polled;
  failures show a banner while the last known values stay on screen.
- Orders expire 24 h after signing (the contract requires a non-zero expiry of at most 7 days). Post-only / IOC are sent as `postOnly` / `ioc` next to the
  signed order; they are not part of the signature.
