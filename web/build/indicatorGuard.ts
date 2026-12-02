// Keeps the private indicator code (the untracked `indicators/` folder at the
// repository root) out of anything that leaves this machine:
//
//  - a build FAILS as soon as any file of that folder enters the module graph;
//  - the dev server may read the folder only when VITE_INDICATORS=1, and then
//    refuses to listen on anything but this machine, because it serves the
//    source of every module it loads over plain HTTP.
//
// `scripts/check-dist.mjs` looks at the finished `dist` as a second layer.

import { realpathSync } from "node:fs";
import path from "node:path";
import { loadEnv, type Plugin } from "vite";

/** Vite's own prefixes and suffixes around a file path. */
export function fileOfModuleId(id: string): string {
  let file = id.replace(/^\0+/, "").replace(/^\/@fs\//, "/");
  const cut = file.search(/[?#]/);
  if (cut >= 0) file = file.slice(0, cut);
  return path.resolve(file);
}

function real(file: string): string {
  try {
    return realpathSync(file);
  } catch {
    return file;
  }
}

/** True when `id` is a file inside `dir`, also through a symlink. */
export function isInside(dir: string, id: string): boolean {
  const file = fileOfModuleId(id);
  const roots = new Set([path.resolve(dir), real(dir)]);
  for (const candidate of new Set([file, real(file)])) {
    for (const root of roots) if (candidate === root || candidate.startsWith(root + path.sep)) return true;
  }
  return false;
}

/** `server.host` values that keep the dev server reachable only from this machine. */
export function isLocalOnlyHost(host: string | boolean | undefined): boolean {
  if (host === undefined || host === false) return true;
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
}

export function indicatorGuard(indicatorsDir: string, envDir: string): Plugin {
  let building = false;
  const refuse = (id: string) =>
    `[foxy] ${path.relative(path.dirname(indicatorsDir), fileOfModuleId(id))} entered the build. ` +
    "The indicators folder is private and must never be bundled; it is loaded only by the local dev server.";

  return {
    name: "foxy-indicator-guard",
    enforce: "pre",
    config(_config, { command, mode, isPreview }) {
      building = command === "build";
      const flag = process.env.VITE_INDICATORS ?? loadEnv(mode, envDir, "VITE_").VITE_INDICATORS;
      if (command !== "serve" || isPreview || flag !== "1") return;
      return { server: { fs: { allow: [indicatorsDir] } } };
    },
    configResolved(config) {
      if (config.command !== "serve") return;
      if (config.env.VITE_INDICATORS !== "1") return;
      for (const [where, host] of [["server", config.server.host], ["preview", config.preview.host]] as const) {
        if (!isLocalOnlyHost(host)) {
          throw new Error(
            `[foxy] VITE_INDICATORS=1 and ${where}.host=${JSON.stringify(host)}: refusing to start. ` +
              "With the indicators on, the dev server hands out their source code; it may only listen on localhost. " +
              "Drop --host (or unset VITE_INDICATORS).",
          );
        }
      }
    },
    load(id) {
      if (building && isInside(indicatorsDir, id)) this.error(refuse(id));
      return null;
    },
    transform(_code, id) {
      if (building && isInside(indicatorsDir, id)) this.error(refuse(id));
      return null;
    },
    buildEnd() {
      if (!building) return;
      for (const id of this.getModuleIds()) if (isInside(indicatorsDir, id)) this.error(refuse(id));
    },
  };
}
