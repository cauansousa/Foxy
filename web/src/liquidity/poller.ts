// Keeps the recorded book of one interval current by asking the local server:
// everything once, then only the newest columns. One request at a time; when
// the server does not answer, what was loaded stays and the wait grows.

import { mergeColumns, parseLiquidity } from "./parse";
import type { Interval } from "../marketdata";
import type { LiquidityData } from "./types";

export const POLL_MS = 10_000;
export const RETRY_MAX_MS = 60_000;
export const MAX_COLUMNS = 500;
/** Same-origin path; the dev server forwards it to the recorder's server on this machine. */
export const LIQUIDITY_PATH = "/liq/liquidity";

export type LiquidityStatus = "loading" | "ok" | "unavailable";

export interface LiquiditySnapshot {
  status: LiquidityStatus;
  data: LiquidityData | null;
}

export interface PollerOptions {
  interval: Interval;
  intervalMs: number;
  onUpdate(snapshot: LiquiditySnapshot): void;
  /** Returns the parsed JSON body, or throws. */
  fetchJson?(url: string): Promise<unknown>;
}

async function defaultFetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export class LiquidityPoller {
  private data: LiquidityData | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private failures = 0;
  private readonly fetchJson: (url: string) => Promise<unknown>;

  constructor(private readonly options: PollerOptions) {
    this.fetchJson = options.fetchJson ?? defaultFetchJson;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.options.onUpdate({ status: "loading", data: null });
    void this.poll();
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private url(): string {
    // From the column before the newest on. The newest may still be forming, and the one before it may have been
    // read before its candle's last window was recorded: asking for it once more makes a page that stayed open
    // hold the same closed columns as one loaded later. 0 = whatever the server has.
    const columns = this.data?.columns ?? [];
    const from = columns.length > 0 ? columns[Math.max(0, columns.length - 2)]!.openTime : 0;
    return `${LIQUIDITY_PATH}?interval=${this.options.interval}&from=${from}`;
  }

  private async poll(): Promise<void> {
    let wait = POLL_MS;
    try {
      const fresh = parseLiquidity(await this.fetchJson(this.url()), this.options.intervalMs);
      if (!this.running) return;
      const columns = mergeColumns(this.data?.columns ?? [], fresh.columns, MAX_COLUMNS);
      this.data = { band: fresh.band, columns, now: fresh.now };
      this.failures = 0;
      this.options.onUpdate({ status: "ok", data: this.data });
    } catch {
      if (!this.running) return;
      this.failures++;
      wait = Math.min(RETRY_MAX_MS, POLL_MS * 2 ** (this.failures - 1));
      // What was loaded is still true history; only "now" is no longer now.
      if (this.data) this.data = { ...this.data, now: null };
      this.options.onUpdate({ status: "unavailable", data: this.data });
    }
    this.timer = setTimeout(() => void this.poll(), wait);
  }
}
