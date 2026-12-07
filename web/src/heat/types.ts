// A grid of values over time and price, as it arrives: plain data, already
// computed elsewhere. Nothing in web/ knows how the values were reached; the
// page only draws them, scales them against the largest of the window and
// measures distances.

/** [first price of the band, value in the grid's unit]. */
export type HeatCell = readonly [price: number, value: number];

export interface HeatColumn {
  /** Start of the column, epoch ms UTC. */
  t: number;
  /** The instrument's price at the end of the column. */
  price: number;
  /** Cells above the price and cells below it. A cell that is not listed holds nothing. */
  above: readonly HeatCell[];
  below: readonly HeatCell[];
}

export interface HeatLevel {
  price: number;
  value: number;
}

export interface HeatGrid {
  /** Name of the data, shown exactly as it came. */
  label: string;
  /** Unit of the values, shown exactly as it came. */
  unit: string;
  /** Width of a price band. */
  band: number;
  /** Width of a column, ms. */
  columnMs: number;
  /** Oldest first, no two with the same `t`. */
  columns: readonly HeatColumn[];
  /** Levels of the last column picked by whoever computed the grid, nearest first on each side. */
  strongest?: { above: readonly HeatLevel[]; below: readonly HeatLevel[] };
  /** What each side holds, in the words of whoever computed the grid; shown exactly as they came. */
  names?: { above: string; below: string };
  /** When the last column was closed and computed, epoch ms UTC. The page stops reading the last column out once this is old. */
  asOf?: number;
  /** Lines about the data itself, name and value shown exactly as they came. */
  stats?: readonly { name: string; value: string }[];
}

export const HEAT_WINDOWS = ["24h", "3d", "7d"] as const;
export type HeatWindow = (typeof HEAT_WINDOWS)[number];
