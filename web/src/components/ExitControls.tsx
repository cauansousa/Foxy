import { useState } from "react";
import { isAddress, isAddressEqual, maxUint256 } from "viem";
import { useWriteContract } from "wagmi";
import { readContract } from "wagmi/actions";
import { config } from "../config";
import type { ChainPosition } from "../hooks/useChain";
import { useNowSeconds } from "../hooks/useNow";
import { useTxFlow } from "../hooks/useTx";
import { exitTimeline, formatBpsPercent, formatCountdown, isOppositeSide, parseSlippagePercent } from "../lib/exit";
import { exchangeAbi, wagmiConfig } from "../wagmi";
import { TxStatus } from "./TxStatus";

interface Props {
  position: ChainPosition;
  symbol: string;
  /** Connected address on the right network; undefined disables transactions. */
  trader: `0x${string}` | undefined;
  /** The contract's emergency freeze is in force: exits are blocked. */
  emergency: boolean;
  /** Width of the fill price band, the most a trader can offer as discount. */
  bandBps: bigint;
}

const dateTime = (seconds: bigint) =>
  new Date(Number(seconds) * 1000).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/**
 * Leaving a position without the operator: file a request on the contract, then
 * either wait for any account to take the position over, or close it against an
 * account on the other side once the longer delay has passed.
 */
export function ExitControls({ position, symbol, trader, emergency, bandBps }: Props) {
  const now = useNowSeconds();
  const { writeContractAsync } = useWriteContract();
  const tx = useTxFlow();
  const [slippage, setSlippage] = useState("0");
  const [counterparty, setCounterparty] = useState("");

  const { exchange, chainId } = config;
  const marketId = position.marketId;
  const isLong = position.size > 0n;
  const timeline = position.exit ? exitTimeline(position.exit.requestedAt, now) : undefined;
  const live = timeline !== undefined && timeline.phase !== "expired";
  const parsedSlippage = parseSlippagePercent(slippage, bandBps);
  const ready = !!trader && !!exchange && !emergency && !tx.busy;

  const counterpartyText = counterparty.trim();
  const counterpartyError =
    counterpartyText === ""
      ? undefined
      : !isAddress(counterpartyText)
        ? "Endereço inválido."
        : trader && isAddressEqual(counterpartyText, trader)
          ? "A contraparte não pode ser a sua própria conta."
          : undefined;

  const request = () => {
    if (!exchange || !parsedSlippage.ok) return;
    const bps = parsedSlippage.bps;
    void tx.run(
      () => [
        {
          label: live ? "Alterar desconto da saída" : "Pedir saída",
          send: () => writeContractAsync({ abi: exchangeAbi, address: exchange, chainId, functionName: "requestExit", args: [marketId, bps] }),
        },
      ],
      live ? "Desconto alterado." : "Pedido de saída registrado.",
    );
  };

  const cancel = () => {
    if (!exchange) return;
    void tx.run(
      () => [
        {
          label: "Cancelar pedido de saída",
          send: () => writeContractAsync({ abi: exchangeAbi, address: exchange, chainId, functionName: "cancelExit", args: [marketId] }),
        },
      ],
      "Pedido de saída cancelado.",
    );
  };

  const force = () => {
    if (!exchange || !isAddress(counterpartyText)) return;
    const other = counterpartyText;
    void tx.run(async () => {
      // Checked first so that the wallet is not asked to sign something that can only revert.
      const theirs = await readContract(wagmiConfig, { abi: exchangeAbi, address: exchange, chainId, functionName: "getPosition", args: [other, marketId] });
      if (!isOppositeSide(position.size, theirs.size)) {
        throw new Error(`Essa conta não tem posição ${isLong ? "vendida" : "comprada"} em ${symbol}.`);
      }
      return [
        {
          label: "Forçar saída",
          send: () =>
            writeContractAsync({ abi: exchangeAbi, address: exchange, chainId, functionName: "forceExit", args: [marketId, other, maxUint256] }),
        },
      ];
    }, "Saída forçada executada. Se a contraparte era menor que a sua posição, repita com outra conta.");
  };

  const slippageField = (
    <label className="exit-field">
      <span className="field-label">Desconto oferecido a quem assumir (%)</span>
      <input
        inputMode="decimal"
        value={slippage}
        onChange={(e) => setSlippage(e.target.value)}
        aria-invalid={!parsedSlippage.ok}
        aria-label={`Desconto oferecido na saída de ${symbol}, em porcento`}
      />
    </label>
  );

  return (
    <div className="exit-controls">
      <p className="exit-lead">
        <strong>Saída sem operador · {symbol}.</strong> Funciona direto no contrato, mesmo com o motor fora do ar. Você paga a taxa de taker e
        precisa estar acima da margem de manutenção.
      </p>
      {emergency && (
        <p className="note note-warn" role="alert">
          Modo de emergência: saídas ficam bloqueadas até ele terminar. Pedir ou cancelar continua permitido, e o prazo segue correndo.
        </p>
      )}

      {!live ? (
        <>
          {timeline?.phase === "expired" && (
            <p className="note note-warn">O pedido anterior venceu em {dateTime(timeline.expiresAt)}. Um novo pedido começa a contar do zero.</p>
          )}
          <ol className="exit-steps">
            <li>Depois de 10 minutos, qualquer conta pode assumir a posição pelo preço índice, menos o desconto que você oferecer.</li>
            <li>Depois de 4 horas, você mesmo pode fechar contra uma conta que esteja do outro lado, pelo preço índice.</li>
            <li>O pedido vale 3 dias. Enquanto ele estiver ativo, suas ordens neste mercado só podem reduzir a posição.</li>
          </ol>
          <div className="exit-row">
            {slippageField}
            <button className="btn btn-small" disabled={!trader || !exchange || tx.busy || !parsedSlippage.ok} onClick={request}>
              Pedir saída
            </button>
          </div>
          {!parsedSlippage.ok && <p className="field-error">{parsedSlippage.error}</p>}
        </>
      ) : (
        <>
          <dl className="summary exit-summary">
            <div>
              <dt>Pedido feito em</dt>
              <dd className="num">{dateTime(position.exit!.requestedAt)}</dd>
            </div>
            <div>
              <dt>Desconto oferecido</dt>
              <dd className="num">{formatBpsPercent(position.exit!.maxSlippageBps)}%</dd>
            </div>
            <div>
              <dt>Qualquer conta pode assumir</dt>
              <dd className="num">{timeline.phase === "waiting" ? `em ${formatCountdown(timeline.takeableAt - now)}` : "já pode"}</dd>
            </div>
            <div>
              <dt>Saída forçada</dt>
              <dd className="num">{timeline.phase === "forceable" ? "disponível" : `em ${formatCountdown(timeline.forceableAt - now)}`}</dd>
            </div>
            <div>
              <dt>Pedido vence</dt>
              <dd className="num">
                {dateTime(timeline.expiresAt)} (em {formatCountdown(timeline.expiresAt - now)})
              </dd>
            </div>
          </dl>

          <div className="exit-row">
            <label className="exit-field exit-field-wide">
              <span className="field-label">Contraparte da saída forçada (conta com posição {isLong ? "vendida" : "comprada"})</span>
              <input
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                placeholder="0x…"
                spellCheck={false}
                autoComplete="off"
                aria-invalid={!!counterpartyError}
                aria-label={`Endereço da contraparte da saída forçada em ${symbol}`}
              />
            </label>
            <button
              className="btn btn-small"
              disabled={!ready || timeline.phase !== "forceable" || counterpartyText === "" || !!counterpartyError}
              onClick={force}
            >
              Forçar saída
            </button>
          </div>
          {counterpartyError && <p className="field-error">{counterpartyError}</p>}
          <p className="footnote">
            A contraparte tem a posição reduzida pelo preço índice sem precisar concordar. Os endereços de quem negociou aparecem nos
            eventos <code>Fill</code> do contrato, no explorador de blocos.
          </p>

          <div className="exit-row">
            {slippageField}
            <button className="btn btn-small" disabled={!trader || !exchange || tx.busy || !parsedSlippage.ok} onClick={request}>
              Alterar desconto
            </button>
            <button className="btn btn-small" disabled={!trader || !exchange || tx.busy} onClick={cancel}>
              Cancelar pedido
            </button>
          </div>
          {!parsedSlippage.ok && <p className="field-error">{parsedSlippage.error}</p>}
        </>
      )}
      <TxStatus state={tx.state} onDismiss={tx.dismiss} />
    </div>
  );
}
