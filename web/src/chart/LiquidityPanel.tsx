// Switch, scale and reading of the order-book layer. Quantities are absolute,
// in BTC per price band; nothing here ranks or interprets them.

import { FLOORS, HEAT_SPAN, NOW_SPAN, readBand } from "../liquidity";
import type { Candle } from "../marketdata";
import { ASK_COLORS, BID_COLORS } from "./liquidityLayer";
import { formatClock, formatDateTime } from "./time";
import type { LiquidityState } from "./useLiquidity";

interface Props {
  on: boolean;
  onToggle(on: boolean): void;
  /** Quantity (BTC per band) from which a band is painted. */
  floor: number;
  onFloor(floor: number): void;
  liquidity: LiquidityState;
  hovered: Candle | undefined;
  hoveredPrice: number | undefined;
}

const btc = (qty: number) => qty.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdt = (price: number) => price.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

export function LiquidityPanel({ on, onToggle, floor, onFloor, liquidity, hovered, hoveredPrice }: Props) {
  const data = liquidity.data;
  const shown = liquidity.shown;
  const first = data?.columns[0];
  const last = data?.columns[data.columns.length - 1];
  const column = hovered && data ? data.columns.find((c) => c.openTime === hovered.openTime) : undefined;
  const reading = column && data && hoveredPrice !== undefined ? readBand(column, data.band, hoveredPrice) : undefined;

  return (
    <section className="panel chart-liquidity">
      <label className="chart-liquidity-switch">
        <input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} />
        <span className="panel-title">Liquidez do livro (spot)</span>
      </label>
      {on && liquidity.status === "loading" && <span className="muted">Carregando…</span>}
      {on && liquidity.status === "unavailable" && <span className="chart-liquidity-off">Servidor do livro não respondeu{data ? "; mostrando o que já foi carregado" : ""}.</span>}
      {on && shown && data && (
        <>
          <span className="chart-liquidity-scale num">
            Piso
            <select value={floor} onChange={(e) => onFloor(Number(e.target.value))} aria-label="Piso em BTC por faixa">
              {FLOORS.map((f) => (
                <option key={f} value={f}>
                  {f} BTC
                </option>
              ))}
            </select>
            compra
            <span className="chart-liquidity-ramp" aria-hidden="true">
              {BID_COLORS.map((c) => (
                <i key={c} style={{ background: c }} />
              ))}
            </span>
            venda
            <span className="chart-liquidity-ramp" aria-hidden="true">
              {ASK_COLORS.map((c) => (
                <i key={c} style={{ background: c }} />
              ))}
            </span>
            ≥ {btc(HEAT_SPAN * floor)} BTC por faixa de {usdt(data.band)} USDT (média no candle) · barra cheia na borda direita = {btc(NOW_SPAN * floor)} BTC
          </span>
          <span className="chart-liquidity-key">Traço = ordens paradas no livro naquele preço; comprimento = por quantos candles seguidos a média passou do piso; mais forte = mais BTC.</span>
          {first && last && (
            <span className="muted num">
              Gravado de {formatDateTime(first.openTime)} a {formatClock(last.openTime)} · {data.columns.length} candles
            </span>
          )}
          <span className="num">
            {data.now ? `Agora (${formatClock(data.now.t)}): livro conhecido de ${usdt(data.now.from)} a ${usdt(data.now.to)}` : "Agora: sem livro recente"}
          </span>
          {hovered && hoveredPrice !== undefined && (
            <span className="num">
              {reading
                ? `${formatClock(hovered.openTime)} · ${usdt(reading.price)}–${usdt(reading.price + data.band)}: compra ${btc(reading.bid)} BTC, venda ${btc(reading.ask)} BTC${column && column.coverage < 1 ? ` · gravado ${Math.round(column.coverage * 100)}% do candle` : ""}`
                : `${formatClock(hovered.openTime)} · ${usdt(hoveredPrice)}: sem dado do livro`}
            </span>
          )}
        </>
      )}
    </section>
  );
}
