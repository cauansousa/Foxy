// Switch, scale and reading of the order-book layer. Quantities are absolute,
// in BTC per price band; nothing here ranks or interprets them.

import { FLOORS, HEAT_SPAN, NOW_SPAN, readBand } from "../liquidity";
import type { Candle } from "../marketdata";
import { ASK_COLORS, BID_COLORS } from "./liquidityLayer";
import { formatClock, formatDateTime } from "./time";
import type { LiquidityState } from "./useLiquidity";

interface Props {
  on: boolean;
  /** Quantity (BTC per band) from which a band is painted. */
  floor: number;
  onFloor(floor: number): void;
  liquidity: LiquidityState;
}

const btc = (qty: number) => qty.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdt = (price: number) => price.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

/** What the book held at the candle and price under the pointer, as one line; undefined when nothing is pointed at. */
export function liquidityReading(data: LiquidityState["data"], hovered: Candle | undefined, hoveredPrice: number | undefined): string | undefined {
  if (!data || !hovered || hoveredPrice === undefined) return undefined;
  const column = data.columns.find((c) => c.openTime === hovered.openTime);
  const reading = column ? readBand(column, data.band, hoveredPrice) : undefined;
  return reading
    ? `Livro ${usdt(reading.price)}–${usdt(reading.price + data.band)}: compra ${btc(reading.bid)} · venda ${btc(reading.ask)} BTC${column && column.coverage < 1 ? ` · gravado ${Math.round(column.coverage * 100)}% do candle` : ""}`
    : `Livro ${usdt(hoveredPrice)}: sem dado`;
}

export function LiquidityPanel({ on, floor, onFloor, liquidity }: Props) {
  const data = liquidity.data;
  const shown = liquidity.shown;
  const first = data?.columns[0];
  const last = data?.columns[data.columns.length - 1];

  return (
    <div className="chart-set">
      {!on && <p className="muted">Camada desligada.</p>}
      {on && liquidity.status === "loading" && <p className="muted">Carregando…</p>}
      {on && liquidity.status === "unavailable" && <p className="chart-liquidity-off">Servidor do livro não respondeu{data ? "; mostrando o que já foi carregado" : ""}.</p>}
      <label className="chart-set-row">
        <span>Piso (pinta a partir de)</span>
        <select value={floor} onChange={(e) => onFloor(Number(e.target.value))} aria-label="Piso em BTC por faixa">
          {FLOORS.map((f) => (
            <option key={f} value={f}>
              {f} BTC
            </option>
          ))}
        </select>
      </label>
      <div className="chart-set-row">
        <span>Compra</span>
        <span className="chart-liquidity-ramp" aria-hidden="true">
          {BID_COLORS.map((c) => (
            <i key={c} style={{ background: c }} />
          ))}
        </span>
      </div>
      <div className="chart-set-row">
        <span>Venda</span>
        <span className="chart-liquidity-ramp" aria-hidden="true">
          {ASK_COLORS.map((c) => (
            <i key={c} style={{ background: c }} />
          ))}
        </span>
      </div>
      {on && shown && data && (
        <>
          <p className="muted">
            Cor mais forte ≥ {btc(HEAT_SPAN * floor)} BTC por faixa de {usdt(data.band)} USDT (média no candle). Barra cheia na borda direita = {btc(NOW_SPAN * floor)} BTC.
          </p>
          <p className="muted">Traço = ordens paradas naquele preço; comprimento = por quantos candles seguidos a média passou do piso.</p>
          {first && last && (
            <p className="muted">
              Gravado de {formatDateTime(first.openTime)} a {formatClock(last.openTime)} · {data.columns.length} candles
            </p>
          )}
          <p>{data.now ? `Agora (${formatClock(data.now.t)}): livro conhecido de ${usdt(data.now.from)} a ${usdt(data.now.to)}` : "Agora: sem livro recente"}</p>
        </>
      )}
    </div>
  );
}
