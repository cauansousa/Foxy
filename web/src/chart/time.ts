// The chart shows São Paulo wall-clock time. The charting library draws its
// time axis in UTC, so each timestamp is shifted by São Paulo's offset at that
// instant before it is handed over (the approach the library documents).

const TZ = "America/Sao_Paulo";

const parts = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** São Paulo's UTC offset at `ms`, in milliseconds (negative: behind UTC). */
export function saoPauloOffsetMs(ms: number): number {
  const p: Record<string, number> = {};
  for (const part of parts.formatToParts(new Date(ms))) if (part.type !== "literal") p[part.type] = Number(part.value);
  const asUtc = Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

const offsetByHour = new Map<number, number>();

/** Epoch ms UTC → the library's time value (seconds) that renders as São Paulo wall-clock time. */
export function toChartTime(ms: number): number {
  const hour = Math.floor(ms / 3_600_000);
  let offset = offsetByHour.get(hour);
  if (offset === undefined) {
    offset = saoPauloOffsetMs(ms);
    offsetByHour.set(hour, offset);
  }
  return (ms + offset) / 1000;
}

const clock = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit" });
const dateTime = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const utcDay = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });

/** "11:25:07" in São Paulo. */
export const formatClock = (ms: number): string => clock.format(ms);
/** "02/12, 11:25" in São Paulo. */
export const formatDateTime = (ms: number): string => dateTime.format(ms);
/** "02/12/2026": the UTC calendar day, for daily candles (cut at 00:00 UTC). */
export const formatUtcDay = (ms: number): string => utcDay.format(ms);

/** "04:12" or "1:04:12". */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mmss = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return h > 0 ? `${h}:${mmss}` : mmss;
}

/** Decimal text → "59.365,64" for display. The text itself stays the exact value. */
export function formatPrice(value: string, decimals: number): string {
  return Number(value).toLocaleString("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Decimals in a tick size: "0.01" → 2, "1" → 0. */
export function decimalsOf(tickSize: string): number {
  const dot = tickSize.indexOf(".");
  return dot < 0 ? 0 : tickSize.length - dot - 1;
}
