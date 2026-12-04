// What the overlay says, in words.

import type { FeedStatus } from "../marketdata";
import { formatClock, formatDateTime } from "./time";
import type { OverlayState } from "./useOverlay";

interface Props {
  overlay: OverlayState;
  feedStatus: FeedStatus;
  formatPrice(value: number): string;
}

function stateText(overlay: OverlayState): string | undefined {
  if (overlay.module === "loading") return "Carregando o indicador…";
  if (overlay.module === "missing") return "Indicador não instalado (sem indicators/).";
  if (overlay.module === "broken") return "Indicador falhou ao carregar.";
  switch (overlay.view?.kind) {
    case "waiting":
      return "Aguardando candles e tick mínimo.";
    case "incomplete":
      return "Série incompleta, aguardando preencher.";
    case "warming":
      return "Aquecendo…";
    case "failed":
      return "Indicador falhou ao calcular.";
    default:
      return undefined;
  }
}

export function OverlayPanel({ overlay, feedStatus, formatPrice }: Props) {
  if (overlay.module === "off") {
    return (
      <section className="panel chart-overlay">
        <h2 className="panel-title">Indicador</h2>
        <p className="muted">Desligado. Liga só no servidor local: VITE_INDICATORS=1 em web/.env.local e `npm run dev`.</p>
      </section>
    );
  }
  const view = overlay.view;
  const state = stateText(overlay);
  const shown = view?.kind === "ok" ? view : undefined;
  // Phrases that name a block are the reader: one line per block, title and text exactly as the module sent
  // them, all in the same plain style whatever they say.
  const blocks = shown?.phrases.filter((p) => p.block !== undefined) ?? [];
  const plain = shown?.phrases.filter((p) => p.block === undefined) ?? [];
  const readAt = plain[0]?.openTime;

  return (
    <section className="panel chart-overlay">
      <h2 className="panel-title">Indicador e leitura</h2>
      {state && (
        <p className="chart-overlay-state" role="status">
          {state}
        </p>
      )}
      {shown && feedStatus !== "live" && (
        <p className="chart-overlay-state" role="status">
          Atrasado: leitura do último candle fechado.
        </p>
      )}
      {shown && blocks.length > 0 && (
        <dl className="chart-reader">
          {blocks.map((p) => (
            <div key={p.block}>
              <dt>{p.block}</dt>
              <dd>
                <span className="muted num">{formatDateTime(p.openTime)}</span> {p.text}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {shown && (
        <div className="chart-overlay-body">
          <div>
            <h3>Leitura{readAt !== undefined && ` do candle fechado das ${formatClock(readAt)}`}</h3>
            {plain.length > 0 ? (
              <ul>
                {plain.map((p, i) => (
                  <li key={i}>
                    <span className="muted num">{formatDateTime(p.openTime)}</span> {p.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Sem leitura para o último candle fechado.</p>
            )}
          </div>
          <div>
            <h3>Níveis</h3>
            {shown.lines.length > 0 ? (
              <table className="num">
                <tbody>
                  {[...shown.lines]
                    .sort((a, b) => b.price - a.price)
                    .map((l, i) => (
                      <tr key={i}>
                        <td>{l.label}</td>
                        <td>{formatPrice(l.price)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">Sem níveis para o candle atual.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
