// Local market-data chart. Deliberately separate from trading: it imports
// nothing from the order, wallet or engine code, and nothing there imports it.

import { useEffect, useMemo, useRef, useState } from "react";
import { daysFromHours, fetchClosedHours, fetchInstrumentMeta, INTERVAL_MS, missingOpenTimes, type Candle, type InstrumentMeta, type Interval } from "../marketdata";
import { CandleChart } from "./CandleChart";
import { hoursAreBehind } from "./daily";
import { retryDelayMs } from "./draw";
import "./chart.css";
import { DEFAULT_FLOOR, FLOORS } from "../liquidity";
import { Fold } from "./Fold";
import { HeatView } from "./HeatView";
import { heatSource } from "./useHeat";
import { LiquidityPanel, liquidityReading } from "./LiquidityPanel";
import { marksAt } from "./marks";
import { DAY_CUT_UTC_MS, OVERLAY_ENABLED } from "../overlay";
import { LevelsPanel } from "./LevelsPanel";
import { useVolume } from "./useVolume";
import { volumeReading, VolumePanel, WINDOW_NAMES } from "./VolumePanel";
import { DEFAULT_VOLUME_FULL, VOLUME_FULLS } from "./volumePlan";
import type { VolumeWindowName } from "../volume";
import { LinesTable, OverlayPanel, stateText } from "./OverlayPanel";
import { decimalsOf, formatClock, formatCountdown, formatDateTime, formatPrice, formatUtcDay } from "./time";
import { useCandleFeed } from "./useCandleFeed";
import { useLiquidity } from "./useLiquidity";
import { useOverlay } from "./useOverlay";

const SYMBOL = "BTCUSDT";
const INTERVALS: { value: Interval; label: string }[] = [
  { value: "5m", label: "5 min" },
  { value: "1h", label: "60 min" },
];
const DAYS = 3;
/** Complete days handed to the overlay; the table below shows only the last DAYS. */
const DAYS_LOADED = 30;
const LIQUIDITY_KEY = "foxy.chart.liquidity";
const LIQUIDITY_FLOOR_KEY = "foxy.chart.liquidity.floor";
const VOLUME_KEY = "foxy.chart.volume";
const VOLUME_WINDOW_KEY = "foxy.chart.volume.window";
const VOLUME_FULL_KEY = "foxy.chart.volume.full";
const VIEW_KEY = "foxy.chart.view";
/** The grid view is offered only when it has a source (see useHeat.ts). */
const HEAT_SOURCE = heatSource(location.search, import.meta.env.DEV, import.meta.env.VITE_HEAT);
const LINES_KEY = "foxy.chart.lines";
const MARKS_KEY = "foxy.chart.marks";
/** Up to this width the chart drops the names written over the candles. */
const NARROW = "(max-width: 640px)";

function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches);
  useEffect(() => {
    const query = matchMedia(NARROW);
    const on = () => setNarrow(query.matches);
    query.addEventListener("change", on);
    return () => query.removeEventListener("change", on);
  }, []);
  return narrow;
}

/** An on/off choice remembered on this device; on unless it was switched off. */
function useSwitch(key: string): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => localStorage.getItem(key) !== "0");
  return [
    on,
    (next) => {
      localStorage.setItem(key, next ? "1" : "0");
      setOn(next);
    },
  ];
}

function useNowMs(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

type Loaded<T> = { data?: T; error?: boolean };

/** Loads once and, on failure, keeps trying with growing waits (a page opened offline recovers by itself). */
function useInstrumentMeta(symbol: string): Loaded<InstrumentMeta> {
  const [state, setState] = useState<Loaded<InstrumentMeta>>({});
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = (attempt: number) => {
      fetchInstrumentMeta(symbol).then(
        (data) => live && setState({ data }),
        (err: unknown) => {
          if (!live) return;
          setState({ error: true });
          timer = setTimeout(() => load(attempt + 1), retryDelayMs(attempt, err, Date.now()));
        },
      );
    };
    // Deferred, like the feed, so the development double-mount asks once.
    timer = setTimeout(() => load(0), 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [symbol]);
  return state;
}

/** Hours asked of the source: the whole days below plus the day in progress. One request. */
const HOURS_LOADED = (DAYS_LOADED + 1) * 24;

/**
 * The last closed 1-hour candles. Asked once at start and again whenever the feed shows a candle of an
 * hour the list does not cover yet (see daily.ts); the local clock does not decide it.
 */
function useClosedHours(symbol: string, hours: number, newestOpenTime: number | undefined): Loaded<Candle[]> {
  const [state, setState] = useState<Loaded<Candle[]>>({});
  const newest = useRef(newestOpenTime);
  newest.current = newestOpenTime;
  const behind = hoursAreBehind(state.data, newestOpenTime);
  useEffect(() => {
    if (!behind) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = (attempt: number) => {
      fetchClosedHours(symbol, hours).then(
        (data) => {
          if (!live) return;
          setState({ data });
          // The source has not published the hour that just ended yet: ask again, with growing waits.
          if (hoursAreBehind(data, newest.current)) timer = setTimeout(() => load(attempt + 1), retryDelayMs(attempt, undefined, Date.now()));
        },
        (err: unknown) => {
          if (!live) return;
          setState((s) => ({ ...s, error: true }));
          timer = setTimeout(() => load(attempt + 1), retryDelayMs(attempt, err, Date.now()));
        },
      );
    };
    timer = setTimeout(() => load(0), 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [symbol, hours, behind]);
  return state;
}

export default function ChartPage() {
  const [interval, setIntervalValue] = useState<Interval>("5m");
  const feed = useCandleFeed(SYMBOL, interval);
  const meta = useInstrumentMeta(SYMBOL);
  const hours = useClosedHours(SYMBOL, HOURS_LOADED, feed.candles[feed.candles.length - 1]?.openTime);
  // Whole days at the day cut, put together from the hours (the source only publishes days cut at 00:00 UTC).
  const days = useMemo<Loaded<Candle[]>>(() => ({ data: hours.data && daysFromHours(hours.data, DAY_CUT_UTC_MS).slice(-DAYS_LOADED), error: hours.error }), [hours.data, hours.error]);
  const now = useNowMs();
  const [hovered, setHovered] = useState<Candle>();
  const [hoveredPrice, setHoveredPrice] = useState<number>();
  const [liquidityOn, setLiquidityOn] = useState(() => localStorage.getItem(LIQUIDITY_KEY) !== "0");
  const [liquidityFloor, setLiquidityFloorValue] = useState(() => {
    const saved = Number(localStorage.getItem(LIQUIDITY_FLOOR_KEY));
    return (FLOORS as readonly number[]).includes(saved) ? saved : DEFAULT_FLOOR;
  });
  const setLiquidityFloor = (floor: number) => {
    localStorage.setItem(LIQUIDITY_FLOOR_KEY, String(floor));
    setLiquidityFloorValue(floor);
  };
  const liquidity = useLiquidity(liquidityOn, interval, liquidityFloor, OVERLAY_ENABLED);
  const [volumeOn, setVolumeOn] = useState(() => localStorage.getItem(VOLUME_KEY) !== "0");
  const [volumeWindow, setVolumeWindowValue] = useState<VolumeWindowName>(() => (localStorage.getItem(VOLUME_WINDOW_KEY) === "week" ? "week" : "day"));
  // One scale per window: a week holds several times a day.
  const [volumeFulls, setVolumeFulls] = useState<Record<VolumeWindowName, number>>(() => {
    const saved = (w: VolumeWindowName) => {
      const v = Number(localStorage.getItem(`${VOLUME_FULL_KEY}.${w}`));
      return (VOLUME_FULLS as readonly number[]).includes(v) ? v : DEFAULT_VOLUME_FULL[w];
    };
    return { day: saved("day"), week: saved("week") };
  });
  const volume = useVolume(volumeOn, volumeWindow, volumeFulls[volumeWindow]);
  const toggleVolume = (on: boolean) => {
    localStorage.setItem(VOLUME_KEY, on ? "1" : "0");
    setVolumeOn(on);
  };
  const setVolumeWindow = (w: VolumeWindowName) => {
    localStorage.setItem(VOLUME_WINDOW_KEY, w);
    setVolumeWindowValue(w);
  };
  const setVolumeFull = (full: number) => {
    localStorage.setItem(`${VOLUME_FULL_KEY}.${volumeWindow}`, String(full));
    setVolumeFulls((f) => ({ ...f, [volumeWindow]: full }));
  };
  const toggleLiquidity = (on: boolean) => {
    localStorage.setItem(LIQUIDITY_KEY, on ? "1" : "0");
    setLiquidityOn(on);
  };
  const [linesOn, setLinesOn] = useSwitch(LINES_KEY);
  const [marksOn, setMarksOn] = useSwitch(MARKS_KEY);
  const narrow = useNarrow();
  const [mapView, setMapViewValue] = useState(() => HEAT_SOURCE !== undefined && localStorage.getItem(VIEW_KEY) === "mapa");
  const setMapView = (on: boolean) => {
    localStorage.setItem(VIEW_KEY, on ? "mapa" : "candles");
    setMapViewValue(on);
  };

  const decimals = meta.data ? decimalsOf(meta.data.tickSize) : 2;
  const price = (v: string) => formatPrice(v, decimals);
  const priceOf = (v: number) => formatPrice(v.toFixed(decimals), decimals);
  const last = feed.candles[feed.candles.length - 1];
  const shown = hovered ?? last;
  const closedCount = feed.candles.filter((c) => c.closed).length;
  const overlay = useOverlay({ candles: feed.candles, daily: days.data, interval, tickSize: meta.data?.tickSize, hourly: hours.data, recorded: liquidity.data });
  const view = overlay.view?.kind === "ok" ? overlay.view : undefined;
  // The same arrays until something drawn changes, so the chart is not touched on every tick.
  const { lines, marks } = useMemo(
    () => (overlay.view?.kind === "ok" ? { lines: overlay.view.lines, marks: overlay.view.marks } : { lines: undefined, marks: undefined }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [overlay.drawKey],
  );
  const missing = missingOpenTimes(feed.candles, INTERVAL_MS[interval]).length;
  // Summary line: the first reader block, exactly as the module sent it. Nothing here is picked by the page.
  const headline = view?.phrases.find((p) => p.block !== undefined);
  // What a closed panel says on its line: the state when there is one, so a failure is never hidden by a fold.
  const overlayState = stateText(overlay) ?? (view && feed.status !== "live" ? "Atrasado: leitura do último candle fechado." : undefined);
  const bookState = !liquidityOn ? "desligado" : liquidity.status === "unavailable" ? "servidor não respondeu" : liquidity.status === "loading" ? "carregando…" : liquidity.data && !liquidity.data.now ? "sem livro recente" : undefined;
  const volumeState = !volumeOn ? "desligado" : volume.status === "unavailable" ? "servidor não respondeu" : volume.status === "loading" ? "carregando…" : volume.data?.stale ? "atrasado" : undefined;
  const QUIET = ["desligado", "carregando…", "Carregando o indicador…"];
  const stateHint = (state: string | undefined, otherwise: string | undefined) => (state === undefined ? otherwise : QUIET.includes(state) ? state : <span className="chart-liquidity-off">{state}</span>);
  // The line nearest to the pointed price, by name: on a narrow screen the names are not written over the candles.
  const pointedLine = linesOn && lines && hoveredPrice !== undefined && lines.length > 0 ? lines.reduce((a, l) => (Math.abs(l.price - hoveredPrice) < Math.abs(a.price - hoveredPrice) ? l : a)) : undefined;
  const bookLine = liquidityOn ? liquidityReading(liquidity.data, hovered, hoveredPrice) : undefined;
  const volumeLine = volumeOn ? volumeReading(volume.data, volumeWindow, hoveredPrice) : undefined;
  const hoveredMarks = marks && shown ? marksAt(marks, shown.openTime) : [];
  const layers: { name: string; on: boolean; set(on: boolean): void }[] = [
    { name: "Livro", on: liquidityOn, set: toggleLiquidity },
    { name: "Volume", on: volumeOn, set: toggleVolume },
    ...(overlay.module === "off"
      ? []
      : [
          { name: "Linhas", on: linesOn, set: setLinesOn },
          { name: "Marcas", on: marksOn, set: setMarksOn },
        ]),
  ];

  return (
    <div className="chart-page">
      <header className="chart-head">
        <a className="chart-back" href="/" aria-label="Voltar para a negociação" title="Voltar para a negociação">
          ←
        </a>
        <strong className="chart-symbol">{SYMBOL}</strong>
        <span className="muted chart-market">{mapView ? "futuros" : "spot"}</span>
        {HEAT_SOURCE && (
          <div className="chart-intervals" role="group" aria-label="O que a tela mostra">
            <button className={`chart-chip${mapView ? "" : " chart-chip-on"}`} aria-pressed={!mapView} onClick={() => setMapView(false)}>
              Candles
            </button>
            <button className={`chart-chip${mapView ? " chart-chip-on" : ""}`} aria-pressed={mapView} onClick={() => setMapView(true)}>
              Mapa
            </button>
          </div>
        )}
        {!mapView && (
          <div className="chart-intervals" role="group" aria-label="Intervalo do candle">
            {INTERVALS.map((i) => (
              <button key={i.value} className={`chart-chip${i.value === interval ? " chart-chip-on" : ""}`} aria-pressed={i.value === interval} onClick={() => setIntervalValue(i.value)}>
                {i.label}
              </button>
            ))}
          </div>
        )}
        {/* The state of the candle feed says nothing about the grid, which has its own. */}
        <div className={`chart-status chart-status-${feed.status}`} role="status" hidden={mapView}>
          {feed.status === "loading" && "Carregando…"}
          {feed.status === "live" && "Ao vivo"}
          {feed.status === "stale" && `Atrasado · ${feed.lastDataAt === null ? "—" : formatClock(feed.lastDataAt)}`}
          {feed.status === "no-data" && "Sem dados"}
        </div>
      </header>

      {mapView && HEAT_SOURCE && <HeatView source={HEAT_SOURCE} formatPrice={priceOf} />}

      {!mapView && (<>
      <div className="chart-summary">
        <div className="chart-summary-price num">
          <strong>{last ? price(last.close) : "—"}</strong>
          {last && !last.closed && <span className="muted">fecha em {formatCountdown(last.openTime + INTERVAL_MS[interval] - now)}</span>}
        </div>
        {headline && (
          <div className="chart-summary-item">
            <span className="chart-summary-key">{headline.block}</span>
            <span>{headline.text}</span>
          </div>
        )}
      </div>

      {feed.status === "no-data" && (
        <div className="banner banner-error" role="alert">
          Binance sem resposta, tentando de novo.
        </div>
      )}
      {missing > 0 && (
        <div className="banner banner-warn" role="note">
          {missing === 1 ? "1 candle não existe na fonte" : `${missing} candles não existem na fonte`}: aparecem como espaço vazio, nada é preenchido.
        </div>
      )}

      <div className="chart-body">
      <div className="chart-main">
        <div className="chart-frame">
          <CandleChart candles={feed.candles} interval={interval} priceDecimals={decimals} lines={linesOn ? lines : undefined} marks={marksOn ? marks : undefined} liquidity={liquidity.shown} volume={volume.shown} compact={narrow}
            onHover={(candle, price) => {
              setHovered(candle);
              setHoveredPrice(price);
            }} />
          <div className="chart-legend num" aria-live="off">
            {shown && (
              <>
                <div>
                  <span className="muted">{formatDateTime(shown.openTime)}</span>
                  <span>A {price(shown.open)}</span>
                  <span>Máx {price(shown.high)}</span>
                  <span>Mín {price(shown.low)}</span>
                  <span>F {price(shown.close)}</span>
                  <span className="muted">Vol {Number(shown.volume).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} BTC</span>
                  {!shown.closed && <span className="chart-forming">em formação</span>}
                </div>
                {marksOn && hoveredMarks.length > 0 && <div className="chart-legend-marks">{hoveredMarks.join(" · ")}</div>}
                {narrow && hovered && pointedLine && (
                  <div>
                    linha mais perto do dedo: {pointedLine.label} {priceOf(pointedLine.price)}
                  </div>
                )}
                {bookLine && <div>{bookLine}</div>}
                {volumeLine && <div>{volumeLine}</div>}
              </>
            )}
          </div>
        </div>
        <div className="chart-layers" role="group" aria-label="Camadas do gráfico">
          {layers.map((l) => (
            <button key={l.name} className={`chart-chip${l.on ? " chart-chip-on" : ""}`} aria-pressed={l.on} onClick={() => l.set(!l.on)}>
              {l.name}
            </button>
          ))}
        </div>
      </div>

      <div className="chart-side">
        <Fold id="leitura" title="Leitura" hint={stateHint(overlayState, (view && view.phrases[0] ? `candle das ${formatClock(view.phrases[0].openTime)}` : undefined))}>
          <OverlayPanel overlay={overlay} feedStatus={feed.status} />
        </Fold>

        {overlay.module !== "off" && (
          <Fold id="niveis" title="Níveis acima e abaixo" hint={stateHint(overlayState, (view?.levels ? `${view.levels.above.length} acima · ${view.levels.below.length} abaixo` : undefined))}>
            <LevelsPanel levels={view?.levels} formatPrice={priceOf} />
          </Fold>
        )}

        {overlay.module !== "off" && (
          <Fold id="linhas" title="Linhas do gráfico" hint={stateHint(overlayState, (view ? String(view.lines.length) : undefined))}>
            {view ? <LinesTable lines={view.lines} formatPrice={priceOf} /> : <p className="muted">Sem linhas.</p>}
          </Fold>
        )}

        <Fold id="livro" title="Livro (spot)" hint={stateHint(bookState, `piso ${liquidityFloor} BTC`)}>
          <LiquidityPanel on={liquidityOn} floor={liquidityFloor} onFloor={setLiquidityFloor} liquidity={liquidity} />
        </Fold>

        <Fold id="volume" title="Volume por preço" hint={stateHint(volumeState, WINDOW_NAMES[volumeWindow])}>
          <VolumePanel on={volumeOn} window={volumeWindow} onWindow={setVolumeWindow} full={volumeFulls[volumeWindow]} onFull={setVolumeFull} volume={volume} />
        </Fold>

        <Fold id="dias" title={`Últimos ${DAYS} dias`} hint="vira 00:00 de Brasília">
          {days.data && days.data.length > 0 ? (
            <table className="num chart-days">
              <thead>
                <tr>
                  <th>Dia</th>
                  <th>Máxima</th>
                  <th>Mínima</th>
                  <th>Fechamento</th>
                </tr>
              </thead>
              <tbody>
                {days.data.slice(-DAYS).reverse().map((d) => (
                  <tr key={d.openTime}>
                    <td>{formatUtcDay(d.openTime - DAY_CUT_UTC_MS)}</td>
                    <td>{price(d.high)}</td>
                    <td>{price(d.low)}</td>
                    <td>{price(d.close)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">{days.error ? "Sem dados diários: a Binance não respondeu. Tentando de novo." : "Carregando…"}</p>
          )}
          {days.data && days.error && <p className="muted">Não foi possível atualizar; os valores acima podem ser de ontem.</p>}
        </Fold>

        <Fold id="dados" title="Dados" hint="Binance spot · USDT">
          <dl className="chart-meta">
            <dt>Tick mínimo</dt>
            <dd className="num">{meta.data ? meta.data.tickSize : meta.error ? "indisponível, tentando de novo" : "…"}</dd>
            <dt>Candles fechados carregados</dt>
            <dd className="num">{closedCount}</dd>
            <dt>Moeda do preço</dt>
            <dd>USDT</dd>
            <dt>Fonte</dt>
            <dd>Binance spot</dd>
          </dl>
        </Fold>
      </div>
      </div>
      </>)}
    </div>
  );
}
