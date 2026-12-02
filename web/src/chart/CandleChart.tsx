import { CandlestickSeries, createChart, createSeriesMarkers, LineStyle, type IChartApi, type IPriceLine, type ISeriesApi, type ISeriesMarkersPluginApi, type SeriesMarker, type Time, type UTCTimestamp } from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { Candle, Interval } from "../marketdata";
import type { OverlayLine, OverlayMark, OverlaySide } from "../overlay";
import { draw, type Drawn } from "./draw";
import { toChartTime } from "./time";

const UP = "#2ebd85";
const DOWN = "#ff6b81";
const NEUTRAL = "#8f9aab";
const PROVISIONAL = "#e3a93c";
const SIDE_COLOR: Record<OverlaySide, string> = { up: UP, down: DOWN, none: NEUTRAL };

const NO_LINES: readonly OverlayLine[] = [];
const NO_MARKS: readonly OverlayMark[] = [];

function toMarker(m: OverlayMark): SeriesMarker<Time> {
  return {
    time: toChartTime(m.openTime) as UTCTimestamp,
    position: m.side === "down" ? "aboveBar" : "belowBar",
    shape: m.side === "up" ? "arrowUp" : m.side === "down" ? "arrowDown" : "circle",
    // A mark of the forming candle may still disappear: amber, like the candle itself.
    color: m.provisional ? PROVISIONAL : SIDE_COLOR[m.side],
    text: m.provisional ? `"${m.label}" (provisório)` : `"${m.label}"`,
  };
}

interface Props {
  candles: readonly Candle[];
  interval: Interval;
  priceDecimals: number;
  /** Labelled price lines over the candles. Pass the same array while nothing changed. */
  lines?: readonly OverlayLine[];
  /** Marks on candles. Pass the same array while nothing changed. */
  marks?: readonly OverlayMark[];
  /** The candle under the pointer, or undefined when the pointer leaves the chart. */
  onHover(candle: Candle | undefined): void;
}

export function CandleChart({ candles, interval, priceDecimals, lines = NO_LINES, marks = NO_MARKS, onHover }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi>();
  const series = useRef<ISeriesApi<"Candlestick">>();
  const byTime = useRef(new Map<number, Candle>());
  const drawn = useRef<Drawn>();
  const markers = useRef<ISeriesMarkersPluginApi<Time>>();
  const priceLines = useRef<IPriceLine[]>([]);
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
      hover.current(typeof param.time === "number" ? byTime.current.get(param.time) : undefined);
    });
    chart.current = c;
    series.current = s;
    markers.current = createSeriesMarkers(s, []);
    return () => {
      c.remove();
      chart.current = series.current = drawn.current = markers.current = undefined;
      priceLines.current = [];
    };
  }, []);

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
    if (result === "new") chart.current?.timeScale().scrollToRealTime();
  }, [candles, interval]);

  useEffect(() => {
    const s = series.current;
    if (!s) return;
    for (const l of priceLines.current) s.removePriceLine(l);
    priceLines.current = lines.map((l) =>
      s.createPriceLine({ price: l.price, title: `"${l.label}"`, color: SIDE_COLOR[l.side], lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true }),
    );
  }, [lines]);

  useEffect(() => {
    markers.current?.setMarkers(marks.map(toMarker));
  }, [marks]);

  return <div className="chart-canvas" ref={container} />;
}
