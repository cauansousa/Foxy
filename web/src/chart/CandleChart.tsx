import { CandlestickSeries, createChart, type IChartApi, type ISeriesApi } from "lightweight-charts";
import { useEffect, useRef } from "react";
import type { Candle, Interval } from "../marketdata";
import { draw, type Drawn } from "./draw";
import { toChartTime } from "./time";

const UP = "#2ebd85";
const DOWN = "#ff6b81";

interface Props {
  candles: readonly Candle[];
  interval: Interval;
  priceDecimals: number;
  /** The candle under the pointer, or undefined when the pointer leaves the chart. */
  onHover(candle: Candle | undefined): void;
}

export function CandleChart({ candles, interval, priceDecimals, onHover }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi>();
  const series = useRef<ISeriesApi<"Candlestick">>();
  const byTime = useRef(new Map<number, Candle>());
  const drawn = useRef<Drawn>();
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
    return () => {
      c.remove();
      chart.current = series.current = drawn.current = undefined;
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

  return <div className="chart-canvas" ref={container} />;
}
