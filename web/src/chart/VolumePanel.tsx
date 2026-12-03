// Switch, window, scale and reading of the volume profile. Quantities are
// absolute, in BTC per price band; nothing here ranks or interprets them.

import { volumeAt, type VolumeWindowName } from "../volume";
import { formatDateTime } from "./time";
import type { VolumeState } from "./useVolume";
import { VOLUME_CUT_COLOR, VOLUME_COLOR } from "./volumeLayer";
import { VOLUME_FULLS } from "./volumePlan";

interface Props {
  on: boolean;
  onToggle(on: boolean): void;
  window: VolumeWindowName;
  onWindow(window: VolumeWindowName): void;
  /** Quantity (BTC per band) a full-length bar stands for. */
  full: number;
  onFull(full: number): void;
  volume: VolumeState;
  hoveredPrice: number | undefined;
}

export const WINDOW_NAMES: Record<VolumeWindowName, string> = { day: "hoje", week: "últimos 7 dias" };

const btc = (qty: number) => qty.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** A band of a window that still holds an approximate day is written without decimals: it does not have that precision. */
export const bandQty = (qty: number, approx: boolean) => (approx ? `≈ ${qty.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}` : btc(qty));
const usdt = (price: number) => price.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

export function VolumePanel({ on, onToggle, window, onWindow, full, onFull, volume, hoveredPrice }: Props) {
  const data = volume.data;
  const chosen = data?.[window];
  const reading = chosen && data && hoveredPrice !== undefined ? volumeAt(chosen, data.band, hoveredPrice) : undefined;

  return (
    <section className="panel chart-liquidity chart-volume">
      <label className="chart-liquidity-switch">
        <input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} />
        <span className="panel-title">Volume negociado por preço (spot Binance, UTC)</span>
      </label>
      {on && volume.status === "loading" && <span className="muted">Carregando…</span>}
      {on && volume.status === "unavailable" && <span className="chart-liquidity-off">Servidor do volume não respondeu{data ? "; mostrando o que já foi carregado" : ""}.</span>}
      {on && data && (
        <>
          <span className="chart-liquidity-scale num">
            Janela
            <select value={window} onChange={(e) => onWindow(e.target.value as VolumeWindowName)} aria-label="Janela do volume">
              {(Object.keys(WINDOW_NAMES) as VolumeWindowName[]).map((w) => (
                <option key={w} value={w}>
                  {WINDOW_NAMES[w]}
                </option>
              ))}
            </select>
            <span className="chart-volume-bar" aria-hidden="true">
              <i style={{ background: VOLUME_COLOR }} />
              <i style={{ background: VOLUME_CUT_COLOR }} />
            </span>
            barra cheia =
            <select value={full} onChange={(e) => onFull(Number(e.target.value))} aria-label="BTC por faixa na barra cheia">
              {VOLUME_FULLS.map((f) => (
                <option key={f} value={f}>
                  {f.toLocaleString("pt-BR")} BTC
                </option>
              ))}
            </select>
            negociados por faixa de {usdt(data.band)} USDT · ponta marcada = passou disso
          </span>
          {chosen && chosen.to !== null ? (
            <span className="num">
              {WINDOW_NAMES[window]}: de {formatDateTime(chosen.from)} a {formatDateTime(chosen.to)} (horário de São Paulo; o dia vira 00:00 UTC) · total {btc(chosen.total)} BTC
              {chosen.missing.length > 0 && ` · sem dado ainda: ${chosen.missing.join(", ")}`}
              {chosen.approx.length > 0 && ` · aproximado, picos saem menores (por candles de 1 s, não por negócio): ${chosen.approx.join(", ")}`}
            </span>
          ) : chosen && chosen.bands.length > 0 ? (
            <span className="num">
              {WINDOW_NAMES[window]}: desde {formatDateTime(chosen.from)} (horário de São Paulo; o dia vira 00:00 UTC) · total {btc(chosen.total)} BTC
              {chosen.missing.length > 0 && ` · sem dado ainda: ${chosen.missing.join(", ")}`}
            </span>
          ) : (
            <span className="num">{WINDOW_NAMES[window]}: sem dado.</span>
          )}
          {data.stale && <span className="chart-liquidity-off">Volume atrasado{data.t !== null ? `: último dado de ${formatDateTime(data.t)}` : ""}.</span>}
          {chosen && chosen.bands.length > 0 && reading && (
            <span className="num">
              {usdt(reading.price)}–{usdt(reading.price + data.band)}: {bandQty(reading.qty, chosen.approx.length > 0)} BTC negociados ({WINDOW_NAMES[window]})
            </span>
          )}
        </>
      )}
    </section>
  );
}
