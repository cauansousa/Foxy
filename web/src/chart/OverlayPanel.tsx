// What the overlay says, in words. Every fixed warning is written here, in the
// tracked code, so it is on screen whatever the private module answers.

import type { FeedStatus } from "../marketdata";
import { formatClock, formatDateTime } from "./time";
import type { OverlayState } from "./useOverlay";

interface Props {
  overlay: OverlayState;
  feedStatus: FeedStatus;
  formatPrice(value: number): string;
}

export const FIXED_NOTICES = [
  "Mesma conta do seu indicador, sobre preço da Binance. Os níveis e sinais NÃO são os do Profit.",
  "Descreve o gráfico. Não é recomendação de compra ou venda.",
  "Confirmação desligada nesta versão.",
  "Corte do dia: 00:00 UTC (21:00 em São Paulo). Sábado e domingo contam como dias normais.",
];

function stateText(overlay: OverlayState): string | undefined {
  if (overlay.module === "loading") return "Carregando o indicador…";
  if (overlay.module === "missing") return "Indicador não instalado: a pasta indicators/ não existe nesta máquina.";
  if (overlay.module === "broken") return "Indicador não carregou: o arquivo de entrada falhou ou não segue o contrato.";
  switch (overlay.view?.kind) {
    case "waiting":
      return "Aguardando candles e tick mínimo.";
    case "incomplete":
      return "Série incompleta: níveis, marcas e leitura ficam suspensos até o buraco ser preenchido.";
    case "warming":
      return "Aquecendo: ainda não há histórico suficiente. Nenhum nível, marca ou leitura.";
    case "failed":
      return "O indicador falhou ao calcular. Nada é mostrado.";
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
  const notices = view?.kind === "ok" || view?.kind === "warming" ? view.notices : [];
  const readAt = shown?.phrases[0]?.openTime;

  return (
    <section className="panel chart-overlay">
      <h2 className="panel-title">Indicador e leitura</h2>
      <ul className="chart-overlay-fixed">
        {FIXED_NOTICES.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      {state && (
        <p className="chart-overlay-state" role="status">
          {state}
        </p>
      )}
      {shown && feedStatus !== "live" && (
        <p className="chart-overlay-state" role="status">
          Dados atrasados: o que está abaixo vale para o candle indicado, não para este momento.
        </p>
      )}
      {shown && (
        <div className="chart-overlay-body">
          <div>
            <h3>Leitura{readAt !== undefined && ` do candle fechado das ${formatClock(readAt)}`}</h3>
            {shown.phrases.length > 0 ? (
              <ul>
                {shown.phrases.map((p, i) => (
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
            <h3>Níveis (corte do dia às 00:00 UTC)</h3>
            {shown.lines.length > 0 ? (
              <table className="num">
                <tbody>
                  {[...shown.lines]
                    .sort((a, b) => b.price - a.price)
                    .map((l, i) => (
                      <tr key={i}>
                        <td>“{l.label}”</td>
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
      {notices.length > 0 && (
        <ul className="chart-overlay-notices muted">
          {notices.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
