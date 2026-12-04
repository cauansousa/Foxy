// Local market-data chart. Deliberately separate from trading: it imports
// nothing from the order, wallet or engine code, and nothing there imports it.

import { useEffect, useMemo, useRef, useState } from "react";
import { daysFromHours, fetchClosedHours, fetchInstrumentMeta, INTERVAL_MS, missingOpenTimes, type Candle, type InstrumentMeta, type Interval } from "../marketdata";
import { CandleChart } from "./CandleChart";
import { hoursAreBehind } from "./daily";
import { retryDelayMs } from "./draw";
import "./chart.css";
import { DEFAULT_FLOOR, FLOORS } from "../liquidity";
import { LiquidityPanel } from "./LiquidityPanel";
import { marksAt } from "./marks";
import { DAY_CUT_UTC_MS, OVERLAY_ENABLED } from "../overlay";
import { LevelsPanel } from "./LevelsPanel";
import { useVolume } from "./useVolume";
import { VolumePanel } from "./VolumePanel";
import { DEFAULT_VOLUME_FULL, VOLUME_FULLS } from "./volumePlan";
import type { VolumeWindowName } from "../volume";
import { OverlayPanel } from "./OverlayPanel";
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

  const decimals = meta.data ? decimalsOf(meta.data.tickSize) : 2;
  const price = (v: string) => formatPrice(v, decimals);
  const last = feed.candles[feed.candles.length - 1];
  const shown = hovered ?? last;
  const closedCount = feed.candles.filter((c) => c.closed).length;
  const overlay = useOverlay({ candles: feed.candles, daily: days.data, interval, tickSize: meta.data?.tickSize, hourly: hours.data, recorded: liquidity.data });
  // The same arrays until something drawn changes, so the chart is not touched on every tick.
  const { lines, marks } = useMemo(
    () => (overlay.view?.kind === "ok" ? { lines: overlay.view.lines, marks: overlay.view.marks } : { lines: undefined, marks: undefined }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [overlay.drawKey],
  );
  const missing = missingOpenTimes(feed.candles, INTERVAL_MS[interval]).length;

  return (
    <div className="chart-page">
      <header className="chart-head">
        <div className="chart-title">
          <strong>{SYMBOL}</strong>
          <span className="muted">Binance · USDT</span>
        </div>
        <div className="chart-intervals" role="group" aria-label="Intervalo do candle">
          {INTERVALS.map((i) => (
            <button key={i.value} className={`btn btn-small${i.value === interval ? " chart-interval-on" : ""}`} aria-pressed={i.value === interval} onClick={() => setIntervalValue(i.value)}>
              {i.label}
            </button>
          ))}
        </div>
        <div className={`chart-status chart-status-${feed.status}`} role="status">
          {feed.status === "loading" && "Carregando…"}
          {feed.status === "live" && "Ao vivo"}
          {feed.status === "stale" && `Atrasado · último dado às ${feed.lastDataAt === null ? "—" : formatClock(feed.lastDataAt)}`}
          {feed.status === "no-data" && "Sem dados"}
        </div>
        <a className="chart-back" href="/">
          Voltar para a negociação
        </a>
      </header>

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

      <div className="chart-legend num" aria-live="off">
        {shown ? (
          <>
            <span className="muted">{formatDateTime(shown.openTime)}</span>
            <span>A {price(shown.open)}</span>
            <span>Máx {price(shown.high)}</span>
            <span>Mín {price(shown.low)}</span>
            <span>F {price(shown.close)}</span>
            <span className="muted">Vol {Number(shown.volume).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} BTC</span>
            {shown.closed ? (
              <span className="muted">fechado</span>
            ) : (
              <span className="chart-forming">em formação · fecha em {formatCountdown(shown.openTime + INTERVAL_MS[interval] - now)}</span>
            )}
            {marks && marksAt(marks, shown.openTime).length > 0 && <span className="chart-legend-marks">{marksAt(marks, shown.openTime).join(" · ")}</span>}
          </>
        ) : (
          <span className="muted">—</span>
        )}
      </div>

      <div className="chart-frame">
        <CandleChart candles={feed.candles} interval={interval} priceDecimals={decimals} lines={lines} marks={marks} liquidity={liquidity.shown} volume={volume.shown}
          onHover={(candle, price) => {
            setHovered(candle);
            setHoveredPrice(price);
          }} />
      </div>

      <LiquidityPanel on={liquidityOn} onToggle={toggleLiquidity} floor={liquidityFloor} onFloor={setLiquidityFloor} liquidity={liquidity} hovered={hovered} hoveredPrice={hoveredPrice} />

      <VolumePanel on={volumeOn} onToggle={toggleVolume} window={volumeWindow} onWindow={setVolumeWindow} full={volumeFulls[volumeWindow]} onFull={setVolumeFull} volume={volume} hoveredPrice={hoveredPrice} />

      <OverlayPanel overlay={overlay} feedStatus={feed.status} formatPrice={(v) => formatPrice(String(v), decimals)} />

      {overlay.module !== "off" && (
        <LevelsPanel levels={overlay.view?.kind === "ok" ? overlay.view.levels : undefined} formatPrice={(v) => formatPrice(v.toFixed(decimals), decimals)} />
      )}

      <footer className="chart-foot">
        <section className="panel chart-days">
          <h2 className="panel-title">Últimos {DAYS} dias (o dia vira 00:00 de Brasília)</h2>
          {days.data && days.data.length > 0 ? (
            <table className="num">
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
        </section>
        <section className="panel chart-meta">
          <h2 className="panel-title">Dados</h2>
          <dl>
            <dt>Tick mínimo</dt>
            <dd className="num">{meta.data ? meta.data.tickSize : meta.error ? "indisponível, tentando de novo" : "…"}</dd>
            <dt>Candles fechados carregados</dt>
            <dd className="num">{closedCount}</dd>
            <dt>Moeda do preço</dt>
            <dd>USDT</dd>
            <dt>Fonte</dt>
            <dd>Binance spot</dd>
          </dl>
        </section>
      </footer>
    </div>
  );
}
