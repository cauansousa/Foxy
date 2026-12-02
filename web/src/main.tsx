import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { WagmiProvider } from "wagmi";
import { connect } from "wagmi/actions";
import { App } from "./App";
import { MOCK } from "./config";
import "./styles.css";
import { wagmiConfig } from "./wagmi";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 1000, refetchOnWindowFocus: false } },
});

// The market-data chart is a local tool: always available in `npm run dev`,
// and compiled out of builds unless VITE_CHART=1. It renders outside the
// wallet and engine providers, so it needs neither.
const CHART_ENABLED = import.meta.env.DEV ? import.meta.env.VITE_CHART !== "0" : import.meta.env.VITE_CHART === "1";
const ChartPage = CHART_ENABLED ? lazy(() => import("./chart/ChartPage")) : null;
const onChartRoute = window.location.pathname.replace(/\/+$/, "") === "/grafico";

const root = createRoot(document.getElementById("root")!);

if (ChartPage && onChartRoute) {
  root.render(
    <StrictMode>
      <Suspense fallback={<p className="muted" style={{ padding: 12 }}>Carregando gráfico…</p>}>
        <ChartPage />
      </Suspense>
    </StrictMode>,
  );
} else {
  root.render(
    <StrictMode>
      <WagmiProvider config={wagmiConfig} reconnectOnMount={!MOCK}>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </WagmiProvider>
    </StrictMode>,
  );

  if (import.meta.env.DEV && MOCK) {
    // Dev-only: start with the fake wallet already connected. Deferred so it
    // runs after WagmiProvider's mount effect, which resets connections.
    setTimeout(() => {
      connect(wagmiConfig, { connector: wagmiConfig.connectors[0]! }).catch(console.error);
    }, 0);
  }
}
