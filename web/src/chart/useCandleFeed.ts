import { useEffect, useState } from "react";
import { CandleFeed, type FeedSnapshot, type Interval } from "../marketdata";

const EMPTY: FeedSnapshot = { candles: [], status: "loading", lastDataAt: null };

/** One live candle series. Changing symbol or interval tears the feed down and starts another. */
export function useCandleFeed(symbol: string, interval: Interval, history = 500): FeedSnapshot {
  const [snapshot, setSnapshot] = useState<{ key: string; value: FeedSnapshot }>({ key: "", value: EMPTY });
  const key = `${symbol}/${interval}`;
  useEffect(() => {
    const feed = new CandleFeed({ symbol, interval, history, onUpdate: (value) => setSnapshot({ key, value }) });
    // Deferred so that React's development double-mount does not open a connection it immediately drops.
    const timer = setTimeout(() => feed.start(), 0);
    return () => {
      clearTimeout(timer);
      feed.stop();
    };
  }, [symbol, interval, history, key]);
  // A snapshot from the previous series is never shown under the new one.
  return snapshot.key === key ? snapshot.value : EMPTY;
}
