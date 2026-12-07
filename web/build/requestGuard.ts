// A wrapper around fetch for a process that asks Binance on its own, without a
// page open. The request limit is per IP, shared with everything else on this
// machine, so a refusal here would also stop the recorders: the "not before"
// time is kept outside the process (on disk, in practice) and survives a restart.

export interface GuardResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  headers?: { get(name: string): string | null };
}
export type GuardFetch = (url: string) => Promise<GuardResponse>;

export interface PauseStore {
  /** Epoch ms before which nothing may be asked; 0 when free. */
  read(): number;
  write(notBeforeMs: number): void;
}

/** This machine's own ceiling of request weight per minute, far below the source's. */
export const WEIGHT_CEILING = 1500;
export const OVER_CEILING_PAUSE_MS = 60_000;
export const RATE_LIMIT_PAUSE_MS = 2 * 60_000;
export const BAN_PAUSE_MS = 30 * 60_000;

export class PausedError extends Error {
  constructor(readonly notBefore: number) {
    super(`paused until ${new Date(notBefore).toISOString()}`);
  }
}

/**
 * Refuses to ask while paused. Before each request, when `probeUrl` is given,
 * a request of weight 1 reads how much the source has already counted for this
 * IP in the minute (all processes of this machine together); above the ceiling
 * nothing else is asked and a minute's pause is written. After each answer: a
 * weight count above the ceiling pauses for a minute; HTTP 429, 418 or 403
 * pauses for what the server says in Retry-After, or longer. The answer itself
 * is handed on unchanged.
 */
export function guardedFetch(fetchImpl: GuardFetch, store: PauseStore, now: () => number = Date.now, ceiling = WEIGHT_CEILING, probeUrl?: string): GuardFetch {
  /** Writes the pause an answer asks for; returns the time it ends, or 0. */
  const judge = (res: GuardResponse): number => {
    let pause = 0;
    const used = Number(res.headers?.get("x-mbx-used-weight-1m"));
    if (Number.isFinite(used) && used > ceiling) pause = OVER_CEILING_PAUSE_MS;
    if (res.status === 429 || res.status === 418 || res.status === 403) {
      const retry = Number(res.headers?.get("retry-after"));
      const asked = Number.isFinite(retry) && retry > 0 ? retry * 1000 : 0;
      pause = Math.max(pause, asked, res.status === 429 ? RATE_LIMIT_PAUSE_MS : BAN_PAUSE_MS);
    }
    if (pause === 0) return 0;
    store.write(now() + pause);
    return now() + pause;
  };
  return async (url) => {
    const notBefore = store.read();
    if (now() < notBefore) throw new PausedError(notBefore);
    if (probeUrl !== undefined) {
      const until = judge(await fetchImpl(probeUrl));
      if (until > 0) throw new PausedError(until);
    }
    const res = await fetchImpl(url);
    judge(res);
    return res;
  };
}
