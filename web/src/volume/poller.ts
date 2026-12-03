// Asks the local server for the volume profile now and then. One request at a
// time; when it does not answer, what was loaded stays and the wait grows.

import { parseVolume } from "./parse";
import type { VolumeData } from "./types";

/** The server refreshes about every two minutes. */
export const VOLUME_POLL_MS = 60_000;
export const VOLUME_RETRY_MAX_MS = 300_000;
/** Same-origin path; the dev server forwards it to the server on this machine. */
export const VOLUME_PATH = "/liq/volume";

export type VolumeStatus = "loading" | "ok" | "unavailable";

export interface VolumeSnapshot {
  status: VolumeStatus;
  data: VolumeData | null;
}

export interface VolumePollerOptions {
  onUpdate(snapshot: VolumeSnapshot): void;
  /** Returns the parsed JSON body, or throws. */
  fetchJson?(url: string): Promise<unknown>;
}

async function defaultFetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export class VolumePoller {
  private data: VolumeData | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private failures = 0;
  private readonly fetchJson: (url: string) => Promise<unknown>;

  constructor(private readonly options: VolumePollerOptions) {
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

  private async poll(): Promise<void> {
    let wait = VOLUME_POLL_MS;
    try {
      const fresh = parseVolume(await this.fetchJson(VOLUME_PATH));
      if (!this.running) return;
      this.data = fresh;
      this.failures = 0;
      this.options.onUpdate({ status: "ok", data: fresh });
    } catch {
      if (!this.running) return;
      this.failures++;
      wait = Math.min(VOLUME_RETRY_MAX_MS, VOLUME_POLL_MS * 2 ** (this.failures - 1));
      // What was traded stays traded: the loaded profile is kept, and the screen says until when it goes.
      this.options.onUpdate({ status: "unavailable", data: this.data });
    }
    this.timer = setTimeout(() => void this.poll(), wait);
  }
}
