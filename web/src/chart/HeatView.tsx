// The time-and-price grid, drawn by hand on a canvas: two colours (what lies
// above the price, what lies below), strength relative to the largest cell of
// the window, a floor chosen here, the price as a line. The page knows nothing
// about how the values were reached; names and units are shown as they came.

import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_HEAT_FLOOR, DEFAULT_HEAT_REACH, HEAT_REACHES, distancePct, heatIsStale, HEAT_FLOORS, HEAT_STEPS, HEAT_WINDOWS, planHeat, readHeat, shortQty, signedPct, SUM_DISTANCES, sumSides, type HeatLevel, type HeatSide, type HeatWindow } from "../heat";
import { Fold } from "./Fold";
import { formatDateTime } from "./time";
import { useHeat, type HeatSource } from "./useHeat";

const WINDOW_KEY = "foxy.chart.heat.window";
const FLOOR_KEY = "foxy.chart.heat.floor";
const REACH_KEY = "foxy.chart.heat.reach";
/** Neither is a candle colour: here colour says the side of the price, not a direction. */
export const HEAT_RGB: Record<HeatSide, string> = { above: "227, 169, 60", below: "91, 141, 239" };
const alphaOf = (step: number) => 0.12 + (0.88 * step) / HEAT_STEPS;
const AXIS_W = 64;
const AXIS_H = 22;
const TEXT = "#dbe1ea";
const MUTED = "#8f9aab";
const GRID = "#1a202b";

/** A round step that gives about `count` marks over `range`. */
function niceStep(range: number, count: number): number {
  const raw = range / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / pow;
  return (unit < 1.5 ? 1 : unit < 3.5 ? 2 : unit < 7.5 ? 5 : 10) * pow;
}

interface Props {
  source: HeatSource;
  formatPrice(value: number): string;
}

export function HeatView({ source, formatPrice }: Props) {
  const [window, setWindowValue] = useState<HeatWindow>(() => {
    const saved = localStorage.getItem(WINDOW_KEY);
    return (HEAT_WINDOWS as readonly string[]).includes(saved ?? "") ? (saved as HeatWindow) : "24h";
  });
  const [floor, setFloorValue] = useState(() => {
    const saved = Number(localStorage.getItem(FLOOR_KEY) ?? Number.NaN);
    return (HEAT_FLOORS as readonly number[]).includes(saved) ? saved : DEFAULT_HEAT_FLOOR;
  });
  const [reach, setReachValue] = useState(() => {
    const saved = Number(localStorage.getItem(REACH_KEY) ?? Number.NaN);
    return (HEAT_REACHES as readonly number[]).includes(saved) ? saved : DEFAULT_HEAT_REACH;
  });
  const setReach = (r: number) => {
    localStorage.setItem(REACH_KEY, String(r));
    setReachValue(r);
  };
  const { status, grid } = useHeat(source, window);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [pointer, setPointer] = useState<{ x: number; y: number }>();
  // The clock only decides when the data is old; it is looked at twice a minute.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const el = frame.current!;
    const observer = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const plotW = Math.max(0, size.w - AXIS_W);
  const plotH = Math.max(0, size.h - AXIS_H);
  const plan = useMemo(() => (grid ? planHeat(grid, plotW, plotH, floor, reach) : undefined), [grid, plotW, plotH, floor, reach]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || size.w === 0 || size.h === 0) return;
    const ratio = globalThis.devicePixelRatio || 1;
    c.width = Math.round(size.w * ratio);
    c.height = Math.round(size.h * ratio);
    const g = c.getContext("2d")!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, size.w, size.h);
    if (!plan || !grid || plan.line.length === 0) return;
    const yOf = (p: number) => ((plan.high - p) / (plan.high - plan.low)) * plotH;
    const xOf = (t: number) => ((t - plan.from) / (plan.to - plan.from)) * plotW;
    g.font = "12px system-ui, -apple-system, sans-serif";
    g.textBaseline = "middle";

    // Price marks.
    const step = niceStep(plan.high - plan.low, Math.max(3, Math.floor(plotH / 56)));
    g.fillStyle = MUTED;
    g.strokeStyle = GRID;
    g.lineWidth = 1;
    for (let p = Math.ceil(plan.low / step) * step; p < plan.high; p += step) {
      const y = Math.round(yOf(p)) + 0.5;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(plotW, y);
      g.stroke();
      g.fillText(p.toLocaleString("pt-BR", { maximumFractionDigits: 0 }), plotW + 6, y);
    }
    // Time marks.
    const marks = Math.max(2, Math.floor(plotW / 130));
    g.textAlign = "center";
    for (let i = 1; i <= marks; i++) {
      const t = plan.from + ((plan.to - plan.from) * i) / (marks + 1);
      const label = formatDateTime(t);
      // Longer windows show the day and the hour: several marks fall on the same day.
      g.fillText(window === "24h" ? label.slice(label.indexOf(",") + 2) : `${label.slice(0, label.indexOf(","))} ${label.slice(label.indexOf(",") + 2, label.indexOf(":"))}h`, xOf(t), plotH + AXIS_H / 2);
    }
    g.textAlign = "left";

    // Cells.
    for (const r of plan.rects) {
      g.fillStyle = `rgba(${HEAT_RGB[r.side]}, ${alphaOf(r.step)})`;
      g.fillRect(r.x, r.y, r.w, r.h);
    }
    // The price travelled, then where it is now.
    g.strokeStyle = TEXT;
    g.lineWidth = 1.25;
    g.beginPath();
    plan.line.forEach((pt, i) => (i === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y)));
    g.stroke();
    if (plan.lastPrice !== undefined) {
      const y = Math.round(yOf(plan.lastPrice)) + 0.5;
      g.setLineDash([3, 3]);
      g.strokeStyle = MUTED;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(plotW, y);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = TEXT;
      g.fillRect(plotW, y - 9, AXIS_W, 18);
      g.fillStyle = "#0a0d12";
      g.fillText(plan.lastPrice.toLocaleString("pt-BR", { maximumFractionDigits: 0 }), plotW + 6, y);
    }
    // Pointer.
    if (pointer && pointer.x <= plotW && pointer.y <= plotH) {
      g.strokeStyle = MUTED;
      g.beginPath();
      g.moveTo(Math.round(pointer.x) + 0.5, 0);
      g.lineTo(Math.round(pointer.x) + 0.5, plotH);
      g.moveTo(0, Math.round(pointer.y) + 0.5);
      g.lineTo(plotW, Math.round(pointer.y) + 0.5);
      g.stroke();
    }
  }, [plan, grid, size, plotW, plotH, pointer, window]);

  const setWindow = (w: HeatWindow) => {
    localStorage.setItem(WINDOW_KEY, w);
    setWindowValue(w);
  };
  const setFloor = (f: number) => {
    localStorage.setItem(FLOOR_KEY, String(f));
    setFloorValue(f);
  };

  const names = grid?.names ?? { above: "acima", below: "abaixo" };
  const last = plan?.lastPrice;
  const lastColumn = grid?.columns[grid.columns.length - 1];
  const until = grid && lastColumn ? lastColumn.t + grid.columnMs : undefined;
  const late = grid !== undefined && grid.columns.length > 0 && heatIsStale(grid, now);
  // Old data is still drawn (it is what the map said then), but nothing is read out of its last column as if it were now.
  const fresh = !late;
  const sums = grid && fresh ? sumSides(grid) : undefined;
  const reading =
    grid && plan && pointer && plotW > 0 && pointer.x <= plotW && pointer.y <= plotH
      ? readHeat(grid, plan.from + (pointer.x / plotW) * (plan.to - plan.from), plan.high - (pointer.y / plotH) * (plan.high - plan.low))
      : undefined;
  const level = (l: HeatLevel) => (last === undefined ? "" : `${formatPrice(l.price)} (${signedPct(distancePct(l.price, last))}, ${shortQty(l.value)})`);
  const nearest = (side: HeatSide) => grid?.strongest?.[side][0];
  const move = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    setPointer({ x: e.clientX - box.left, y: e.clientY - box.top });
  };

  return (
    <>
      <div className="chart-summary">
        <div className="chart-summary-price num">
          <strong>{last !== undefined ? formatPrice(last) : "—"}</strong>
          {grid && <span className="muted">{grid.label}</span>}
        </div>
        {grid?.strongest && last !== undefined && fresh && (
          <div className="chart-summary-item num">
            <span className="chart-summary-key">mais fortes</span>
            <span>
              <i className="chart-heat-dot" style={{ background: `rgb(${HEAT_RGB.above})` }} /> ↑ {nearest("above") ? level(nearest("above")!) : "nenhum"}
            </span>
            <span>
              <i className="chart-heat-dot" style={{ background: `rgb(${HEAT_RGB.below})` }} /> ↓ {nearest("below") ? level(nearest("below")!) : "nenhum"}
            </span>
          </div>
        )}
        {status === "loading" && <span className="muted">Carregando…</span>}
        {status === "unavailable" && <span className="chart-liquidity-off">{grid ? "Mapa sem atualização; mostrando o último lido." : "Mapa sem dado nesta janela."}</span>}
        {late && grid && until !== undefined && <span className="chart-liquidity-off">Atrasado · até {formatDateTime(grid.asOf ?? until)}</span>}
      </div>

      <div className="chart-body">
        <div className="chart-main">
          <div className="chart-frame chart-heat" ref={frame} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setPointer(undefined)}>
            <canvas ref={canvas} className="chart-canvas" />
            <div className="chart-legend num">
              {grid && reading ? (
                <div>
                  <span className="muted">{formatDateTime(reading.t)}</span>
                  <span>
                    {formatPrice(reading.price)}–{formatPrice(reading.price + grid.band)}
                  </span>
                  <span>{reading.value > 0 ? `${shortQty(reading.value)} ${grid.unit} · ${names[reading.side]}` : "nada"}</span>
                </div>
              ) : (
                grid &&
                until !== undefined && (
                  <div>
                    <span className="muted">
                      {formatDateTime(grid.columns[0]!.t)} a {formatDateTime(until)}
                    </span>
                  </div>
                )
              )}
            </div>
          </div>
          <div className="chart-layers" role="group" aria-label="Janela e piso do mapa">
            {HEAT_WINDOWS.map((w) => (
              <button key={w} className={`chart-chip${w === window ? " chart-chip-on" : ""}`} aria-pressed={w === window} onClick={() => setWindow(w)}>
                {w}
              </button>
            ))}
            <label className="chart-heat-floor">
              <span className="muted">Alcance</span>
              <select value={reach} onChange={(e) => setReach(Number(e.target.value))} aria-label="Até onde o eixo de preço vai">
                {HEAT_REACHES.map((r) => (
                  <option key={r} value={r}>
                    {r === 0 ? "tudo" : `±${Math.round(r * 100)}%`}
                  </option>
                ))}
              </select>
            </label>
            <label className="chart-heat-floor chart-heat-floor-2">
              <span className="muted">Piso</span>
              <select value={floor} onChange={(e) => setFloor(Number(e.target.value))} aria-label="Piso de intensidade">
                {HEAT_FLOORS.map((f) => (
                  <option key={f} value={f}>
                    {f === 0 ? "sem piso" : `${Math.round(f * 100)}% do maior`}
                  </option>
                ))}
              </select>
              {plan && plan.max > 0 && floor > 0 && grid && (
                <span className="muted num">
                  ≥ {shortQty(floor * plan.max)} {grid.unit}
                </span>
              )}
            </label>
          </div>
          {grid && plan && (
            <div className="chart-heat-scale num">
              {plan.max > 0 &&
                (["above", "below"] as const).map((side) => (
                  <span key={side}>
                    {names[side]}{" "}
                    <span className="chart-liquidity-ramp" aria-hidden="true">
                      {Array.from({ length: HEAT_STEPS }, (_, i) => (
                        <i key={i} style={{ background: `rgba(${HEAT_RGB[side]}, ${alphaOf(i + 1)})` }} />
                      ))}
                    </span>
                  </span>
                ))}
              {plan.max > 0 && (
                <span>
                  cor cheia = {shortQty(plan.max)} {grid.unit} por faixa de {formatPrice(grid.band)}
                </span>
              )}
              {/* Always there, also with an empty or an old map: that is when "it covers almost nothing" matters most. */}
              {grid.stats?.map((st) => (
                <span key={st.name}>
                  <span className="muted">{st.name}:</span> {st.value}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="chart-side">
          {grid?.strongest && last !== undefined && fresh && (
          <Fold id="mapa-fortes" title="Níveis mais fortes" hint="última coluna" defaultOpen>
            {(["above", "below"] as const).map((side) => (
                <div key={side}>
                  <h3>
                    <i className="chart-heat-dot" style={{ background: `rgb(${HEAT_RGB[side]})` }} /> {names[side]}
                  </h3>
                  {grid.strongest![side].length > 0 ? (
                    <table className="num">
                      <thead>
                        <tr>
                          <th>Preço</th>
                          <th>Distância</th>
                          <th>{grid.unit}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {grid.strongest![side].map((l, i) => (
                          <tr key={i}>
                            <td>{formatPrice(l.price)}</td>
                            <td>{signedPct(distancePct(l.price, last))}</td>
                            <td>{shortQty(l.value)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="muted">Nenhum.</p>
                  )}
                </div>
              ))}
          </Fold>
          )}

          <Fold id="mapa-soma" title="Acumulado de cada lado" hint="última coluna" defaultOpen>
            {sums && grid ? (
              <table className="num">
                <thead>
                  <tr>
                    <th>Até</th>
                    <th>
                      <i className="chart-heat-dot" style={{ background: `rgb(${HEAT_RGB.above})` }} /> {names.above}
                    </th>
                    <th>
                      <i className="chart-heat-dot" style={{ background: `rgb(${HEAT_RGB.below})` }} /> {names.below}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {SUM_DISTANCES.map((d, i) => (
                    <tr key={d}>
                      <td>{d}% do preço</td>
                      <td>{shortQty(sums.above.within[i]!)}</td>
                      <td>{shortQty(sums.below.within[i]!)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">{late ? "Dado atrasado: nada é somado." : "Sem dado."}</p>
            )}
            {grid && fresh && <p className="muted chart-read-at">Em {grid.unit}. Soma simples das faixas, sem piso.</p>}
          </Fold>

          <Fold id="mapa-dado" title="Sobre o dado" hint={grid?.label}>
            {grid ? (
              <dl className="chart-meta">
                <dt>Dado</dt>
                <dd>{grid.label}</dd>
                <dt>Coluna</dt>
                <dd className="num">{Math.round(grid.columnMs / 60_000)} min</dd>
                <dt>Faixa de preço</dt>
                <dd className="num">{formatPrice(grid.band)}</dd>
                <dt>Cor</dt>
                <dd>relativa à maior faixa da janela ({shortQty(plan?.max ?? 0)})</dd>
                <dt>Preço</dt>
                <dd>o do próprio dado, não o do gráfico de candles</dd>
              </dl>
            ) : (
              <p className="muted">Sem dado.</p>
            )}
          </Fold>
        </div>
      </div>
    </>
  );
}
