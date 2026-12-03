/** [lowest price of the band, traded quantity in the base asset], quantity > 0. */
export type VolumeBand = readonly [price: number, qty: number];

export type VolumeWindowName = "day" | "week";

export interface VolumeWindow {
  /** Epoch ms the window covers, as the server says: from 00:00 UTC of its first day to the last second included. */
  from: number;
  /** null while the window has no data yet (right after the UTC day turns, or with the profile service stopped). */
  to: number | null;
  /** Everything traded in the window, base asset. */
  total: number;
  /** Ascending by price. */
  bands: VolumeBand[];
  /** Days (YYYY-MM-DD, UTC) of the window the server has no data for yet. */
  missing: string[];
  /**
   * Days of the window whose figures are still approximate: taken from 1-second candles, which flatten a real
   * peak, instead of from the individual trades. Normally only today; it turns exact the next day.
   */
  approx: string[];
}

export interface VolumeData {
  /** Width of a price band, in quote currency. The same bands as the order book. */
  band: number;
  /** Epoch ms of the last second included; null when the server has none yet. */
  t: number | null;
  /** The server's own word that its newest data is old. */
  stale: boolean;
  day: VolumeWindow | null;
  week: VolumeWindow | null;
}
