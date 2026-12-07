// Dev server only: hands the chart page the grid files another process
// writes on this machine (one JSON file per window, outside git). The page
// asks this same origin, so no other port is exposed. Builds get nothing:
// the plugin only acts on `serve`.

import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Plugin } from "vite";

export const HEAT_ROUTE = "/mapa-dados/";
/** The only names answered; anything else is 404, so the route cannot be used to read other files. */
export const HEAT_FILES = ["24h", "3d", "7d"] as const;

/** The file a request path stands for, or undefined when the path is not one of the known names. */
export function heatFileOf(url: string, dir: string): string | undefined {
  const clean = url.split("?")[0]!;
  if (!clean.startsWith(HEAT_ROUTE)) return undefined;
  const name = clean.slice(HEAT_ROUTE.length).replace(/\.json$/, "");
  return (HEAT_FILES as readonly string[]).includes(name) ? path.join(dir, `${name}.json`) : undefined;
}

export function heatFiles(dir: string): Plugin {
  return {
    name: "foxy-heat-files",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith(HEAT_ROUTE)) return next();
        const file = heatFileOf(req.url, dir);
        const send = (status: number, body: string) => {
          res.statusCode = status;
          res.setHeader("content-type", "application/json");
          res.setHeader("cache-control", "no-store");
          res.end(body);
        };
        if (!file || req.method !== "GET") return send(404, "{}");
        readFile(file, "utf8").then(
          (body) => send(200, body),
          () => send(404, "{}"),
        );
      });
    },
  };
}
