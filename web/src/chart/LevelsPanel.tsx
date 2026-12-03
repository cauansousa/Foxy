// Levels above and below the last closed candle, as text. Nothing here is
// drawn on the chart, and nothing is chosen or ordered: the list is shown as
// the overlay module sent it, nearest first on each side.

import type { OverlayLevel, OverlayLevels } from "../overlay";
import { levelDays, levelNames, levelPct } from "./levels";
import { formatClock } from "./time";

interface Props {
  levels: OverlayLevels | undefined;
  formatPrice(value: number): string;
}

function Side({ title, rows, formatPrice }: { title: string; rows: OverlayLevel[]; formatPrice(value: number): string }) {
  return (
    <div>
      <h3>{title}</h3>
      {rows.length > 0 ? (
        <table className="num">
          <thead>
            <tr>
              <th>Nível</th>
              <th>Preço</th>
              <th>Distância</th>
              <th>Em amplitudes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l, i) => (
              <tr key={i}>
                <td>{levelNames(l)}</td>
                <td>{formatPrice(l.price)}</td>
                <td>{levelPct(l)}</td>
                <td>{levelDays(l)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted">Nenhum.</p>
      )}
    </div>
  );
}

export function LevelsPanel({ levels, formatPrice }: Props) {
  return (
    <section className="panel chart-overlay chart-levels">
      <h2 className="panel-title">Níveis acima e níveis abaixo</h2>
      {levels ? (
        <>
          <p className="muted num">
            Distância medida do fechamento do último candle fechado
            {levels.openTime !== undefined && ` (${formatClock(levels.openTime)})`}
            {levels.price !== undefined && `: ${formatPrice(levels.price)}`}
            {levels.dayRange !== undefined && ` · amplitude média de um dia (só dias fechados): ${formatPrice(levels.dayRange)}`}
            {" · do mais perto ao mais longe"}
          </p>
          <div className="chart-overlay-body">
            <Side title="Níveis acima" rows={levels.above} formatPrice={formatPrice} />
            <Side title="Níveis abaixo" rows={levels.below} formatPrice={formatPrice} />
          </div>
        </>
      ) : (
        <p className="muted">Sem níveis.</p>
      )}
    </section>
  );
}
