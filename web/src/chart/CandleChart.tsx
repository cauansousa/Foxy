import { CandlestickSeries, createChart, createSeriesMarkers, LineStyle, type IChartApi, type IPriceLine, type ISeriesApi, type ISeriesMarkersPluginApi, type SeriesMarker, type Time, type UTCTimestamp } from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import { INTERVAL_MS, type Candle, type Interval } from "../marketdata";
import type { OverlayLine, OverlayMark, OverlaySide } from "../overlay";
import { draw, type Drawn } from "./draw";
import { LiquidityLayer, type LiquidityShown } from "./liquidityLayer";
import { VolumeLayer, type VolumeShown } from "./volumeLayer";
import { drawMarks, type MarkDrawing } from "./marks";
import { toChartTime } from "./time";

const UP = "#2ebd85";
const DOWN = "#ff6b81";
const NEUTRAL = "#8f9aab";
const SIDE_COLOR: Record<OverlaySide, string> = { up: UP, down: DOWN, none: NEUTRAL };

const NO_LINES: readonly OverlayLine[] = [];
const NO_MARKS: readonly OverlayMark[] = [];

const toMarker = ({ openTime, ...rest }: MarkDrawing): SeriesMarker<Time> => ({ time: toChartTime(openTime) as UTCTimestamp, ...rest });

interface Props {
  candles: readonly Candle[];
  interval: Interval;
  priceDecimals: number;
  /** Labelled price lines over the candles. Pass the same array while nothing changed. */
  lines?: readonly OverlayLine[];
  /** Marks on candles. Pass the same array while nothing changed. */
  marks?: readonly OverlayMark[];
  /** Recorded order book painted under the candles; undefined = none. */
  liquidity?: LiquidityShown;
  volume?: VolumeShown;
  /** Narrow screen: lines keep only the coloured price on the axis and marks only the arrow; the names are in the panels and on the legend. */
  compact?: boolean;
  /** The candle and the price under the pointer, or undefined when the pointer leaves the chart. */
  onHover(candle: Candle | undefined, price: number | undefined): void;
}

export function CandleChart({ candles, interval, priceDecimals, lines = NO_LINES, marks = NO_MARKS, liquidity, volume, compact = false, onHover }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi>();
  const series = useRef<ISeriesApi<"Candlestick">>();
  const byTime = useRef(new Map<number, Candle>());
  const drawn = useRef<Drawn>();
  const markers = useRef<ISeriesMarkersPluginApi<Time>>();
  const priceLines = useRef<IPriceLine[]>([]);
  const liquidityLayer = useRef<LiquidityLayer>();
  const volumeLayer = useRef<VolumeLayer>();
  // True after the price axis was dragged or zoomed by hand: it then stops following the candles.
  const [manualPrice, setManualPrice] = useState(false);
  const hover = useRef(onHover);
  hover.current = onHover;

  useEffect(() => {
    const c = createChart(container.current!, {
      autoSize: true,
      layout: { background: { color: "#11151c" }, textColor: "#8f9aab", fontSize: 12 },
      grid: { vertLines: { color: "#1a202b" }, horzLines: { color: "#1a202b" } },
      rightPriceScale: { borderColor: "#212835" },
      timeScale: { borderColor: "#212835", timeVisible: true, secondsVisible: false, rightOffset: 4 },
      localization: { locale: "pt-BR" },
      crosshair: { mode: 0 },
    });
    const s = c.addSeries(CandlestickSeries, {
      upColor: UP,
      downColor: DOWN,
      borderUpColor: UP,
      borderDownColor: DOWN,
      wickUpColor: UP,
      wickDownColor: DOWN,
    });
    c.subscribeCrosshairMove((param) => {
      const candle = typeof param.time === "number" ? byTime.current.get(param.time) : undefined;
      const price = candle && param.point ? s.coordinateToPrice(param.point.y) : null;
      hover.current(candle, price ?? undefined);
    });
    // The library has no event for "auto-scale was switched off", so it is read after every gesture.
    const el = container.current!;
    const check = () => setTimeout(() => chart.current && setManualPrice(!chart.current.priceScale("right").options().autoScale), 0);
    const gestures = ["pointerup", "touchend", "wheel", "dblclick"] as const;
    for (const g of gestures) el.addEventListener(g, check, { passive: true });
    chart.current = c;
    series.current = s;
    markers.current = createSeriesMarkers(s, []);
    liquidityLayer.current = new LiquidityLayer();
    s.attachPrimitive(liquidityLayer.current);
    volumeLayer.current = new VolumeLayer();
    s.attachPrimitive(volumeLayer.current);
    return () => {
      for (const g of gestures) el.removeEventListener(g, check);
      c.remove();
      chart.current = series.current = drawn.current = markers.current = liquidityLayer.current = volumeLayer.current = undefined;
      priceLines.current = [];
    };
  }, []);

  /** Back to the price axis fitted to the visible candles (nothing painted under them counts). */
  const reframe = () => {
    chart.current?.priceScale("right").applyOptions({ autoScale: true });
    setManualPrice(false);
  };

  useEffect(() => {
    series.current?.applyOptions({ priceFormat: { type: "price", precision: priceDecimals, minMove: 10 ** -priceDecimals } });
  }, [priceDecimals]);

  useEffect(() => {
    const s = series.current;
    if (!s) return;
    const map = new Map<number, Candle>();
    for (const c of candles) map.set(toChartTime(c.openTime), c);
    byTime.current = map;

    const result = draw(s, drawn.current, candles, interval);
    drawn.current = { interval, candles };
    if (result === "new") {
      chart.current?.timeScale().scrollToRealTime();
      reframe();
    }
  }, [candles, interval]);

  useEffect(() => {
    const s = series.current;
    if (!s) return;
    for (const l of priceLines.current) s.removePriceLine(l);
    priceLines.current = lines.map((l) =>
      s.createPriceLine({ price: l.price, title: compact ? "" : l.label, color: SIDE_COLOR[l.side], lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true }),
    );
  }, [lines, compact]);

  useEffect(() => {
    markers.current?.setMarkers(drawMarks(marks, INTERVAL_MS[interval], compact ? 0 : undefined).map(toMarker));
  }, [marks, interval, compact]);

  useEffect(() => {
    liquidityLayer.current?.set(liquidity);
  }, [liquidity]);

  useEffect(() => {
    volumeLayer.current?.set(volume);
  }, [volume]);

  return (
    <>
      <div className="chart-canvas" ref={container} />
      {manualPrice && (
        <button type="button" className="btn btn-small chart-reframe" onClick={reframe}>
          Reenquadrar
        </button>
      )}
    </>
  );
}
