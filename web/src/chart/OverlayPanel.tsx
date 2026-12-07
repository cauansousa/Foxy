// What the overlay says, in words.

import type { FeedStatus } from "../marketdata";
import type { OverlayLine } from "../overlay";
import { formatClock, formatDateTime } from "./time";
import type { OverlayState } from "./useOverlay";

interface Props {
  overlay: OverlayState;
  feedStatus: FeedStatus;
}

/** The state of the overlay in words when it is not simply working; undefined when there is nothing to say. */
export function stateText(overlay: OverlayState): string | undefined {
  if (overlay.module === "off") return "desligado";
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

export function OverlayPanel({ overlay, feedStatus }: Props) {
  if (overlay.module === "off") {
    return <p className="muted">Desligado. Liga só no servidor local: VITE_INDICATORS=1 em web/.env.local e `npm run dev`.</p>;
  }
  const view = overlay.view;
  const state = stateText(overlay);
  const shown = view?.kind === "ok" ? view : undefined;
  // Phrases that name a block are the reader: one line per block, title and text exactly as the module sent
  // them, all in the same plain style whatever they say.
  const blocks = shown?.phrases.filter((p) => p.block !== undefined) ?? [];
  const plain = shown?.phrases.filter((p) => p.block === undefined) ?? [];
  const readAt = (blocks[0] ?? plain[0])?.openTime;
  // The time is written once, in the heading; a phrase only repeats it when it is of another candle.
  const when = (openTime: number) => (openTime === readAt ? null : <span className="muted num">{formatDateTime(openTime)} </span>);

  return (
    <>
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
      {shown && readAt !== undefined && <p className="muted num chart-read-at">Candle fechado das {formatClock(readAt)}</p>}
      {shown && blocks.length > 0 && (
        <dl className="chart-reader">
          {blocks.map((p) => (
            <div key={p.block}>
              <dt>{p.block}</dt>
              <dd>
                {when(p.openTime)}
                {p.text}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {shown &&
        (plain.length > 0 ? (
          <ul className="chart-phrases">
            {plain.map((p, i) => (
              <li key={i}>
                {when(p.openTime)}
                {p.text}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Sem leitura para o último candle fechado.</p>
        ))}
    </>
  );
}

/** The labelled lines drawn on the chart, as a table, highest first. */
export function LinesTable({ lines, formatPrice }: { lines: readonly OverlayLine[]; formatPrice(value: number): string }) {
  if (lines.length === 0) return <p className="muted">Sem linhas para o candle atual.</p>;
  return (
    <table className="num chart-lines">
      <tbody>
        {[...lines]
          .sort((a, b) => b.price - a.price)
          .map((l, i) => (
            <tr key={i}>
              <td>{l.label}</td>
              <td>{formatPrice(l.price)}</td>
            </tr>
          ))}
      </tbody>
    </table>
  );
}
