// Fails when a build contains the market-data chart. The chart is a local tool
// (Binance data, terms not reviewed for public use) and must not be published;
// VITE_CHART=1 in a host's environment or in an .env file would otherwise ship
// it without anyone noticing. Runs at the end of every `npm run build*`.
//
// A deliberate local build of the chart needs both VITE_CHART=1 and
// FOXY_ALLOW_CHART_IN_DIST=1.

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", process.argv[2] ?? "dist");
const MARKER = /binance/i;

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) yield* files(full);
    else yield full;
  }
}

let found;
try {
  found = [...files(dist)].filter((f) => MARKER.test(readFileSync(f, "latin1")));
} catch (err) {
  console.error(`check-dist: cannot read ${dist}: ${err.message}`);
  process.exit(1);
}

if (found.length === 0) {
  console.log("check-dist: ok, the market-data chart is not in this build.");
} else if (process.env.FOXY_ALLOW_CHART_IN_DIST === "1") {
  console.warn("check-dist: this build CONTAINS the market-data chart (FOXY_ALLOW_CHART_IN_DIST=1). Do not publish it.");
} else {
  console.error("check-dist: this build contains the market-data chart, which must not be published:");
  for (const f of found) console.error(`  ${path.relative(dist, f)}`);
  console.error("Unset VITE_CHART (environment and .env files) and build again.");
  process.exit(1);
}
