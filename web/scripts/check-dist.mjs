// Looks at a finished build and fails when it carries something that must not
// leave this machine. Runs at the end of every `npm run build*`.
//
// 1. Private indicator code: never allowed, no way to switch this off. The
//    build itself already fails when that folder is bundled
//    (build/indicatorGuard.ts); this is the second layer, on the output:
//    the indicators' names, the module's marker text, the folder path, and any
//    source map (a map carries the original source).
// 2. The market-data chart: a local tool (Binance data, terms not reviewed for
//    public use). VITE_CHART=1 in a host's environment or in an .env file
//    would otherwise ship it unnoticed. A deliberate local build of the chart
//    needs both VITE_CHART=1 and FOXY_ALLOW_CHART_IN_DIST=1.

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", process.argv[2] ?? "dist");
const PRIVATE = [/sigmaflow/i, /(?<![a-z0-9])vtx(?![a-z0-9])/i, /foxy-private-indicators/, /indicators\/src/];
const CHART = /binance/i;

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) yield* files(full);
    else yield full;
  }
}

const leaked = [];
const chart = [];
try {
  for (const f of files(dist)) {
    const rel = path.relative(dist, f);
    if (f.endsWith(".map")) leaked.push(`${rel} (source map)`);
    const text = readFileSync(f, "latin1");
    const hit = PRIVATE.find((p) => p.test(text));
    if (hit) leaked.push(`${rel} (matches ${hit})`);
    if (CHART.test(text)) chart.push(rel);
  }
} catch (err) {
  console.error(`check-dist: cannot read ${dist}: ${err.message}`);
  process.exit(1);
}

if (leaked.length > 0) {
  console.error("check-dist: this build may contain the private indicator code. Delete it; do not publish it:");
  for (const f of leaked) console.error(`  ${f}`);
  console.error("There is no override for this check.");
  process.exit(1);
}

if (chart.length === 0) {
  console.log("check-dist: ok, no private indicator code and no market-data chart in this build.");
} else if (process.env.FOXY_ALLOW_CHART_IN_DIST === "1") {
  console.warn("check-dist: no private indicator code, but this build CONTAINS the market-data chart (FOXY_ALLOW_CHART_IN_DIST=1). Do not publish it.");
} else {
  console.error("check-dist: this build contains the market-data chart, which must not be published:");
  for (const f of chart) console.error(`  ${f}`);
  console.error("Unset VITE_CHART (environment and .env files) and build again.");
  process.exit(1);
}
