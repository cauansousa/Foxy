// Keeps a log of what the reader's blocks said about each closed candle, with
// no page open: a process that is always on (see harness/autostart.sh).
//
// It builds the same input the chart page builds and runs it through the same
// code (src/overlay/run.ts), so a line here is what the screen showed, or would
// have shown, at that candle. It knows no rule: the phrases come from the
// private module, loaded from indicators/ when that folder exists. The log is
// written inside indicators/ too, which git ignores.
//
//   node scripts/reader-log.mjs          run for ever
//   node scripts/reader-log.mjs --dry    one pass, print instead of writing
//   node scripts/reader-log.mjs --once   one pass, written
// READER_LOG_ENTRY and READER_LOG_OUT replace the module file and the output
// folder; they exist to try the script with a made-up module.
//
// The log says what the reader WOULD say at each closed candle. It is not a
// record of what anyone saw: nobody may have had the page open, or it may have
// been on the other time frame.
//
// Requests: one klines call per closed 5-minute candle and one per hour, to the
// same public host the chart uses, through build/requestGuard.ts: before each,
// a weight-1 call reads what this IP already spent in the minute (the same
// header and the same ceiling the recorders use); a refusal is kept on disk as
// a pause. The order book comes from the local server. A candle that was not
// read (process off, paused, offline) is marked as a gap and never filled in.

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const DRY = process.argv.includes("--dry");
const ONCE = DRY || process.argv.includes("--once");
const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INDICATORS = path.resolve(WEB, "..", "indicators");
const ENTRY = process.env.READER_LOG_ENTRY ?? path.join(INDICATORS, "src", "web.ts");
const OUT = process.env.READER_LOG_OUT ?? path.join(INDICATORS, "reader-log");
/** The private module may also export `shadow`: facts per closed 5-minute candle, kept apart from the reader's log. */
const SHADOW_OUT = process.env.SHADOW_LOG_OUT ?? path.join(INDICATORS, "shadow-log");
const PAUSE_FILE = path.join(OUT, "pause.json");
const STATE_FILE = path.join(OUT, "state.json");
const ABOUT_FILE = path.join(OUT, "LEIA.txt");
const ABOUT = `Registro do leitor (M7.1).\n\nCada linha dos arquivos AAAA-MM-DD.jsonl (data em UTC) é o que o leitor DIRIA sobre um candle fechado,\ncalculado por um processo sempre ligado com o mesmo módulo e os mesmos limiares da tela\n(version e thresholdsSha256 em cada linha). NÃO é o que o Cauan viu: a página pode estar fechada\nou em outro tempo gráfico.\n\nLinha com \"blocks\": título e texto de cada bloco. \"bookColumn\": se a coluna final do livro daquele candle estava na entrada.\nLinha com \"none\": candle lido, nenhum bloco a mostrar (o valor é o estado do indicador).\nLinha com \"gap\": candles que o processo não leu (desligado, em pausa ou sem rede). Buraco não é preenchido depois.\n`;
const PROBE_URL = "https://data-api.binance.vision/api/v3/time";
const BOOK_URL = "http://127.0.0.1:8766/liquidity";
const SYMBOL = "BTCUSDT";
const INTERVALS = ["5m", "1h"];
const HOURS = 31 * 24;
const TICK_MS = 5_000;
/** Asked this long after a candle should have closed, so the source has it. */
const AFTER_CLOSE_MS = 4_000;
/** How long the final book column of a closed candle is waited for before the line is written without it. */
const BOOK_WAIT_MS = 60_000;

/** Newest change time of the sources this process runs: the private module's folder and web/src. */
function sourcesStamp() {
  let newest = 0;
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === "reader-log" || e.name.startsWith(".")) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else newest = Math.max(newest, statSync(full).mtimeMs);
    }
  };
  for (const dir of [path.dirname(ENTRY), path.join(WEB, "src"), path.join(WEB, "build")]) if (existsSync(dir)) walk(dir);
  // This file too.
  return Math.max(newest, statSync(fileURLToPath(import.meta.url)).mtimeMs);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (...a) => console.log(new Date().toISOString(), ...a);

if (!existsSync(ENTRY)) {
  say("indicators/ not installed: nothing to log.");
  await sleep(ONCE ? 0 : 10 * 60_000);
  process.exit(0);
}
if (!DRY) {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(ABOUT_FILE, ABOUT);
}

const loadedStamp = sourcesStamp();

// Vite only as a loader for the TypeScript sources; no port is opened.
const vite = await createServer({ root: WEB, configFile: false, appType: "custom", logLevel: "error", server: { middlewareMode: true, hmr: false, ws: false, watch: null, fs: { allow: [path.resolve(WEB, ".."), path.dirname(ENTRY)] } }, optimizeDeps: { noDiscovery: true, include: [] } });
const load = (id) => vite.ssrLoadModule(id);
const { runOverlay, closedBook, readerGap, readerRecord, DAY_CUT_UTC_MS } = await load("/src/overlay/index.ts");
const { fetchInstrumentMeta, daysFromHours, INTERVAL_MS } = await load("/src/marketdata/index.ts");
const { fetchKlines } = await load("/src/marketdata/binance.ts");
const { parseLiquidity } = await load("/src/liquidity/parse.ts");
const { guardedFetch, PausedError, WEIGHT_CEILING } = await load("/build/requestGuard.ts");
const module = await load(`/@fs${ENTRY}`);
const reader = { version: String(module.reader?.version ?? "?"), thresholdsSha256: String(module.reader?.thresholdsSha256 ?? "?") };
say(`reader ${reader.version}, thresholds ${reader.thresholdsSha256.slice(0, 12)}, enabled ${module.reader?.enabled}${DRY ? " (dry run)" : ""}`);

const pauseStore = {
  read() {
    try {
      return Number(JSON.parse(readFileSync(PAUSE_FILE, "utf8")).notBefore) || 0;
    } catch {
      return 0;
    }
  },
  write(notBefore) {
    say(`paused until ${new Date(notBefore).toISOString()}`);
    if (!DRY) writeFileSync(PAUSE_FILE, JSON.stringify({ notBefore }));
  },
};
const ask = guardedFetch((url) => fetch(url), pauseStore, Date.now, WEIGHT_CEILING, PROBE_URL);

const file = (ms) => path.join(OUT, `${new Date(ms).toISOString().slice(0, 10)}.jsonl`);
/** Newest candle already read per interval, kept on disk: a restart goes on from it, writes no candle twice and marks what it missed. */
const done = Object.fromEntries(INTERVALS.map((i) => [i, 0]));
if (!DRY) {
  try {
    const saved = JSON.parse(readFileSync(STATE_FILE, "utf8"));
    for (const i of INTERVALS) if (Number(saved[i]) > 0) done[i] = Number(saved[i]);
  } catch {
    // first run
  }
}
const write = (line) => appendFileSync(file(line.at), JSON.stringify(line) + "\n");

const shadow = module.shadow;
const shadowOn = shadow?.enabled === true && typeof shadow.row === "function";
say(`shadow ${shadow ? `${shadow.version}, enabled ${shadow.enabled}` : "not exported"}`);
if (shadowOn && !DRY) mkdirSync(SHADOW_OUT, { recursive: true });
const writeShadow = (line) => appendFileSync(path.join(SHADOW_OUT, `${new Date(line.at).toISOString().slice(0, 10)}.jsonl`), JSON.stringify(line) + "\n");

/**
 * What the module's `shadow.row` answers for the same 5-minute input the reader gets, as it came. This script reads
 * nothing in it. null = the module has nothing for this candle; an exception is written as a failed candle.
 */
function shadowLine(input, openTime, at) {
  try {
    const row = shadow.row(input);
    return row === null || row === undefined ? undefined : { at, version: String(shadow.version), row };
  } catch (err) {
    say("shadow row failed:", String(err?.message ?? err).slice(0, 120));
    return { at, version: String(shadow.version), openTime, failed: true };
  }
}

async function finalBook(interval, candles, lastClosed) {
  const deadline = lastClosed.openTime + INTERVAL_MS[interval] + BOOK_WAIT_MS;
  for (;;) {
    try {
      const res = await fetch(`${BOOK_URL}?interval=${interval}&from=${candles[0].openTime}`);
      if (res.ok) {
        const data = parseLiquidity(await res.json(), INTERVAL_MS[interval]);
        const column = data.columns.find((c) => c.openTime === lastClosed.openTime);
        if (column?.closed || Date.now() >= deadline) return { book: closedBook(data, candles), has: column?.closed === true };
      }
    } catch {
      // the local server is not answering
    }
    if (Date.now() >= deadline) return { book: undefined, has: false };
    await sleep(TICK_MS);
  }
}

let tickSize;
let hours = [];
/** Per interval: epoch ms from which the next closed candle is looked for. */
const due = Object.fromEntries(INTERVALS.map((i) => [i, 0]));

async function pass(interval) {
  if (tickSize === undefined) tickSize = (await fetchInstrumentMeta(SYMBOL, ask)).tickSize;
  const step = INTERVAL_MS[interval];
  let candles;
  if (interval === "1h") {
    hours = await fetchKlines({ symbol: SYMBOL, interval: "1h", limit: HOURS + 1 }, ask);
    candles = hours.slice(-501);
  } else {
    candles = await fetchKlines({ symbol: SYMBOL, interval, limit: 501 }, ask);
    // The hours are asked again only when an hour ended since they were read.
    const newestHour = Math.floor(candles[candles.length - 1].openTime / INTERVAL_MS["1h"]) * INTERVAL_MS["1h"];
    if (!hours.some((h) => h.closed && h.openTime === newestHour - INTERVAL_MS["1h"])) hours = await fetchKlines({ symbol: SYMBOL, interval: "1h", limit: HOURS + 1 }, ask);
  }
  const lastClosed = candles.filter((c) => c.closed).pop();
  if (!lastClosed) return;
  // The next look is after the candle now forming closes, whatever happens below: one request per candle.
  due[interval] = lastClosed.openTime + 2 * step + AFTER_CLOSE_MS;
  if (lastClosed.openTime <= done[interval]) return;
  const hourly = hours.filter((h) => h.closed);
  const daily = daysFromHours(hourly, DAY_CUT_UTC_MS).slice(-30);
  const { book, has } = await finalBook(interval, candles, lastClosed);
  const view = runOverlay(module, { candles, daily, interval, tickSize, hourly, book });
  const record = readerRecord(view, interval, reader, has, Date.now());
  const at = Date.now();
  const gap = readerGap(interval, step, done[interval], lastClosed.openTime, at);
  const line = record ?? (module.reader?.enabled === true ? { at, interval, openTime: lastClosed.openTime, ...reader, none: view.kind } : undefined);
  // The shadow rides on the 5-minute pass only, after the same wait for the final book column.
  const shade = shadowOn && interval === "5m" ? shadowLine({ candles, daily, interval, tickSize, dayCutUtcMs: DAY_CUT_UTC_MS, hourly, ...(book && { book }) }, lastClosed.openTime, at) : undefined;
  if (DRY) {
    if (shadowOn && interval === "5m") say("shadow:", shade ? JSON.stringify(shade).slice(0, 200) : "null, nothing to write");
    say(interval, new Date(lastClosed.openTime).toISOString(), `view ${view.kind}, candles ${candles.length}, hours ${hourly.length}, days ${daily.length}, book columns ${book?.columns.length ?? "none"}, final column ${has}:`, line ? JSON.stringify(line.blocks ?? line) : "reader off, nothing to write");
  } else {
    if (gap) write(gap);
    if (line) write(line);
    if (shadowOn && interval === "5m") {
      if (gap) writeShadow(gap);
      if (shade) writeShadow(shade);
    }
    done[interval] = lastClosed.openTime;
    writeFileSync(STATE_FILE, JSON.stringify(done));
  }
  done[interval] = lastClosed.openTime;
}

for (;;) {
  for (const interval of INTERVALS) {
    if (Date.now() < due[interval]) continue;
    try {
      await pass(interval);
    } catch (err) {
      // Paused, offline or refused: wait and look again; nothing is written for a candle that could not be read.
      due[interval] = Math.max(Date.now() + 30_000, err instanceof PausedError ? err.notBefore : 0);
      say(interval, "not read:", String(err?.message ?? err).slice(0, 120));
    }
  }
  if (ONCE) break;
  await sleep(TICK_MS);
  // The module and the thresholds are read once, at start. When any source changes, the process ends and is
  // started again by launchd, so a line is never written with a module older than the one on the screen.
  if (sourcesStamp() !== loadedStamp) {
    say("sources changed: restarting");
    break;
  }
}
await vite.close();
