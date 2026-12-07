/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENGINE_URL?: string;
  readonly VITE_RPC_URL?: string;
  readonly VITE_CHAIN_ID?: string;
  readonly VITE_EXCHANGE_ADDRESS?: string;
  readonly VITE_USDC_ADDRESS?: string;
  readonly VITE_MOCK?: string;
  /** Market-data chart at /grafico: on in dev unless "0"; in builds only when "1". */
  readonly VITE_CHART?: string;
  /** Private indicators over the chart: dev server only, and only when "1". Ignored by builds. */
  readonly VITE_INDICATORS?: string;
  /** Time-and-price grid view on the chart page, read from files on this machine: dev server only, and only when "1". */
  readonly VITE_HEAT?: string;
  /** Optional block-explorer base URL for chains the app has no built-in definition for. */
  readonly VITE_EXPLORER_URL?: string;
}

/** Injected by vite.config.ts: contents of contracts/deployments/*.json in dev, [] in builds. */
declare const __DEV_DEPLOYMENTS__: unknown[];
