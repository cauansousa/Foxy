import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { heatFiles } from "./build/heatFiles.ts";
import { indicatorGuard } from "./build/indicatorGuard.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..");
const indicatorsDir = path.resolve(repoRoot, "indicators");
const deploymentsDir = path.resolve(repoRoot, "contracts/deployments");

/** Every readable contracts/deployments/<network>.json (localhost, arbitrumSepolia, ...). */
function readDeployments(): unknown[] {
  if (!existsSync(deploymentsDir)) return [];
  const out: unknown[] = [];
  for (const file of readdirSync(deploymentsDir).sort()) {
    if (!file.endsWith(".json")) continue;
    try {
      out.push(JSON.parse(readFileSync(path.join(deploymentsDir, file), "utf8")));
    } catch (err) {
      console.warn(`[foxy] could not parse ${file}:`, err);
    }
  }
  return out;
}

/**
 * Dev-server only: exposes the deployments written by `contracts/scripts/deploy.ts`
 * as `__DEV_DEPLOYMENTS__`; the app picks the one whose chainId matches
 * VITE_CHAIN_ID, so addresses do not have to be typed into `.env`. Restarts the
 * dev server when a deployment file is (re)written. Production builds always
 * get `[]` and must take addresses from VITE_* env.
 */
function devDeployments(): Plugin {
  return {
    name: "foxy-dev-deployments",
    config(_config, { command }) {
      const deployments = command === "serve" ? readDeployments() : [];
      if (deployments.length > 0) console.log(`[foxy] found ${deployments.length} deployment file(s) in ${deploymentsDir}`);
      return { define: { __DEV_DEPLOYMENTS__: JSON.stringify(deployments) } };
    },
    configureServer(server) {
      server.watcher.add(deploymentsDir);
      const onChange = (file: string) => {
        if (path.dirname(path.resolve(file)) === deploymentsDir && file.endsWith(".json")) void server.restart();
      };
      server.watcher.on("add", onChange);
      server.watcher.on("change", onChange);
      server.watcher.on("unlink", onChange);
    },
  };
}

export default defineConfig({
  plugins: [indicatorGuard(indicatorsDir, here), react(), devDeployments(), heatFiles(path.resolve(indicatorsDir, "liqmap-out"))],
  resolve: {
    alias: { "@shared": path.resolve(repoRoot, "shared/src/index.ts") },
  },
  server: {
    port: 5173,
    // `shared/` lives outside the web root.
    fs: { allow: [here, path.resolve(repoRoot, "shared")] },
    // Reached from Cauan's phone through `tailscale serve` (private tailnet only).
    allowedHosts: [".ts.net"],
    // The order-book recorder's server (harness/tools/orderbook, `book.py serve`) listens only on
    // this machine. The chart reaches it through this same origin, so no other port is exposed;
    // that server refuses any Host but its own, hence changeOrigin.
    proxy: { "/liq": { target: "http://127.0.0.1:8766", changeOrigin: true, rewrite: (p) => p.replace(/^\/liq/, "") } },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "build/**/*.test.ts"],
  },
});
