// Switch, window, scale and reading of the volume profile. Quantities are
// absolute, in BTC per price band; nothing here ranks or interprets them.

import { volumeAt, type VolumeWindowName } from "../volume";
import { formatDateTime } from "./time";
import type { VolumeState } from "./useVolume";
import { VOLUME_CUT_COLOR, VOLUME_COLOR } from "./volumeLayer";
import { VOLUME_FULLS } from "./volumePlan";

interface Props {
  on: boolean;
  window: VolumeWindowName;
  onWindow(window: VolumeWindowName): void;
  /** Quantity (BTC per band) a full-length bar stands for. */
  full: number;
  onFull(full: number): void;
  volume: VolumeState;
}

export const WINDOW_NAMES: Record<VolumeWindowName, string> = { day: "hoje", week: "últimos 7 dias" };

const btc = (qty: number) => qty.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** A band of a window that still holds an approximate day is written without decimals: it does not have that precision. */
export const bandQty = (qty: number, approx: boolean) => (approx ? `≈ ${qty.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}` : btc(qty));
const usdt = (price: number) => price.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

/** What was traded in the band under the pointer, as one line; undefined when nothing is pointed at or the window is empty. */
export function volumeReading(data: VolumeState["data"], window: VolumeWindowName, hoveredPrice: number | undefined): string | undefined {
  const chosen = data?.[window];
  if (!data || !chosen || chosen.bands.length === 0 || hoveredPrice === undefined) return undefined;
  const reading = volumeAt(chosen, data.band, hoveredPrice);
  return reading ? `Negociado ${usdt(reading.price)}–${usdt(reading.price + data.band)}: ${bandQty(reading.qty, chosen.approx.length > 0)} BTC (${WINDOW_NAMES[window]})` : undefined;
}

export function VolumePanel({ on, window, onWindow, full, onFull, volume }: Props) {
  const data = volume.data;
  const chosen = data?.[window];

  return (
    <div className="chart-set">
      {!on && <p className="muted">Camada desligada.</p>}
      {on && volume.status === "loading" && <p className="muted">Carregando…</p>}
      {on && volume.status === "unavailable" && <p className="chart-liquidity-off">Servidor do volume não respondeu{data ? "; mostrando o que já foi carregado" : ""}.</p>}
      <label className="chart-set-row">
        <span>Janela</span>
        <select value={window} onChange={(e) => onWindow(e.target.value as VolumeWindowName)} aria-label="Janela do volume">
          {(Object.keys(WINDOW_NAMES) as VolumeWindowName[]).map((w) => (
            <option key={w} value={w}>
              {WINDOW_NAMES[w]}
            </option>
          ))}
        </select>
      </label>
      <label className="chart-set-row">
        <span>
          Barra cheia{" "}
          <span className="chart-volume-bar" aria-hidden="true">
            <i style={{ background: VOLUME_COLOR }} />
            <i style={{ background: VOLUME_CUT_COLOR }} />
          </span>
        </span>
        <select value={full} onChange={(e) => onFull(Number(e.target.value))} aria-label="BTC por faixa na barra cheia">
          {VOLUME_FULLS.map((f) => (
            <option key={f} value={f}>
              {f.toLocaleString("pt-BR")} BTC
            </option>
          ))}
        </select>
      </label>
      {on && data && (
        <>
          <p className="muted">BTC negociados por faixa de {usdt(data.band)} USDT (spot Binance). Ponta marcada = passou da barra cheia.</p>
          {chosen && chosen.to !== null ? (
            <p>
              De {formatDateTime(chosen.from)} a {formatDateTime(chosen.to)} (horário de São Paulo; o dia vira 00:00 UTC) · total {btc(chosen.total)} BTC
              {chosen.missing.length > 0 && ` · sem dado ainda: ${chosen.missing.join(", ")}`}
              {chosen.approx.length > 0 && ` · aproximado, picos saem menores (por candles de 1 s, não por negócio): ${chosen.approx.join(", ")}`}
            </p>
          ) : chosen && chosen.bands.length > 0 ? (
            <p>
              Desde {formatDateTime(chosen.from)} (horário de São Paulo; o dia vira 00:00 UTC) · total {btc(chosen.total)} BTC
              {chosen.missing.length > 0 && ` · sem dado ainda: ${chosen.missing.join(", ")}`}
            </p>
          ) : (
            <p>{WINDOW_NAMES[window]}: sem dado.</p>
          )}
          {data.stale && <p className="chart-liquidity-off">Volume atrasado{data.t !== null ? `: último dado de ${formatDateTime(data.t)}` : ""}.</p>}
        </>
      )}
    </div>
  );
}
