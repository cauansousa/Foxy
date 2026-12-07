#!/usr/bin/env python3
"""Mede a diferença entre o preço BTCUSDT da Binance (o do gráfico) e o preço
BTC/USD do oráculo Chainlink na Arbitrum (o que a Foxy usa para liquidar).

Só leitura: RPC público, sem chave, sem carteira, sem dependência fora do Python.

  python3 harness/tools/oracle-gap/gap.py collect            # roda até ser interrompido
  python3 harness/tools/oracle-gap/gap.py collect --minutes 5
  python3 harness/tools/oracle-gap/gap.py summary

Os CSVs ficam em harness/tools/oracle-gap/data/ (fora do git), um por dia UTC.
Atenção: a Binance cota em USDT e o oráculo em dólar. O resumo mostra a
diferença bruta e a corrigida pelo feed USDT/USD.
"""
import argparse
import csv
import json
import statistics
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data"
BINANCE = "https://data-api.binance.vision/api/v3/ticker/price?symbol=BTCUSDT"

# Endereços e parâmetros: diretório de feeds que a página oficial
# docs.chain.link/data-feeds/price-feeds/addresses carrega (lido em 02/dez/2026).
# "one" é a Arbitrum de produção; "sep" é a Arbitrum Sepolia (rede do deploy de teste).
RPC = {"one": "https://arb1.arbitrum.io/rpc", "sep": "https://sepolia-rollup.arbitrum.io/rpc"}
FEEDS = {  # nome: (rede, proxy, casas decimais)
    "one_btc": ("one", "0x6ce185860a4963106506C203335A2910413708e9", 8),
    "one_usdt": ("one", "0x3f3f5dF88dC9F13eac63DF89EC16ef6e7E25DdE7", 8),
    "sep_btc": ("sep", "0x56a43EB56Da12C0dc1D972ACb089c06a5dEF8e69", 8),
}
LATEST_ROUND_DATA = "0xfeaf968c"
COLUMNS = ["local_ts", "binance_btcusdt"]
for _n in FEEDS:
    COLUMNS += [f"{_n}_price", f"{_n}_round", f"{_n}_updated_at"]
COLUMNS += ["one_block_ts", "sep_block_ts", "errors"]


def http_json(url, body=None):
    headers = {"User-Agent": "oracle-gap/1", "Content-Type": "application/json"}
    data = json.dumps(body).encode() if body is not None else None
    with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=15) as res:
        return json.load(res)


def rpc(net, method, params):
    out = http_json(RPC[net], {"jsonrpc": "2.0", "id": 1, "method": method, "params": params})
    if "result" not in out or out["result"] is None:
        raise RuntimeError(str(out.get("error", "sem resultado"))[:80])
    return out["result"]


def read_feed(net, proxy, decimals):
    raw = rpc(net, "eth_call", [{"to": proxy, "data": LATEST_ROUND_DATA}, "latest"])
    words = [int(raw[2 + i * 64 : 66 + i * 64], 16) for i in range(5)]
    round_id, answer, _started, updated_at, _ = words
    if answer >= 1 << 255:
        answer -= 1 << 256
    # roundId do proxy = fase << 64 | rodada do agregador
    return f"{answer / 10 ** decimals:.{decimals}f}", f"{round_id >> 64}:{round_id & (1 << 64) - 1}", str(updated_at)


def sample():
    row = {c: "" for c in COLUMNS}
    errors = []
    row["local_ts"] = f"{time.time():.3f}"
    try:
        row["binance_btcusdt"] = http_json(BINANCE)["price"]
    except Exception as e:  # noqa: BLE001 - qualquer falha vira campo vazio, o coletor não para
        errors.append(f"binance:{type(e).__name__}")
    for name, (net, proxy, dec) in FEEDS.items():
        try:
            row[f"{name}_price"], row[f"{name}_round"], row[f"{name}_updated_at"] = read_feed(net, proxy, dec)
        except Exception as e:  # noqa: BLE001
            errors.append(f"{name}:{type(e).__name__}")
    for net in RPC:
        try:
            row[f"{net}_block_ts"] = str(int(rpc(net, "eth_getBlockByNumber", ["latest", False])["timestamp"], 16))
        except Exception as e:  # noqa: BLE001
            errors.append(f"{net}_block:{type(e).__name__}")
    row["errors"] = " ".join(errors)
    return row


def collect(args):
    DATA.mkdir(parents=True, exist_ok=True)
    end = time.time() + args.minutes * 60 if args.minutes else None
    nxt = time.time()
    while True:
        row = sample()
        day = datetime.fromtimestamp(float(row["local_ts"]), timezone.utc).strftime("%Y-%m-%d")
        path = DATA / f"oracle-gap-{day}.csv"
        new = not path.exists()
        with path.open("a", newline="") as f:
            w = csv.DictWriter(f, fieldnames=COLUMNS)
            if new:
                w.writeheader()
            w.writerow(row)
        if not args.quiet:
            print(row["local_ts"], row["binance_btcusdt"], row["one_btc_price"], row["sep_btc_price"], row["errors"], flush=True)
        nxt += args.interval
        if nxt < time.time() - args.interval:
            # Atrasou mais que um intervalo (o Mac dormiu, a rede travou): recomeça do agora, sem rajada para alcançar.
            nxt = time.time() + args.interval
        if end and nxt > end:
            return
        time.sleep(max(1.0, nxt - time.time()))


def pct(values, p):
    s = sorted(values)
    return s[min(len(s) - 1, int(p * len(s)))]


def fmt_time(ts):
    return datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")


def gap_block(title, pairs):
    """pairs: (local_ts, preço de referência, preço do oráculo)."""
    if not pairs:
        print(f"  {title}: sem amostras")
        return
    usd = [b - o for _, b, o in pairs]
    bps = [(b - o) / o * 1e4 for _, b, o in pairs]
    absb = [abs(x) for x in bps]
    worst = max(range(len(pairs)), key=lambda i: absb[i])
    print(f"  {title} ({len(pairs)} amostras; positivo = Binance acima do oráculo)")
    print(f"    média {statistics.mean(usd):+.2f} USD ({statistics.mean(bps):+.2f} bps, {statistics.mean(bps) / 100:+.4f}%)")
    print(f"    em módulo: mediana {statistics.median(absb):.2f} bps, p95 {pct(absb, 0.95):.2f} bps, p99 {pct(absb, 0.99):.2f} bps")
    print(f"    maior desvio: {usd[worst]:+.2f} USD ({bps[worst]:+.2f} bps, {bps[worst] / 100:+.4f}%) em {fmt_time(pairs[worst][0])}")


def summary(_args):
    rows = []
    for path in sorted(DATA.glob("oracle-gap-*.csv")):
        with path.open() as f:
            rows += list(csv.DictReader(f))
    if not rows:
        sys.exit(f"nenhum CSV em {DATA}")
    t0, t1 = float(rows[0]["local_ts"]), float(rows[-1]["local_ts"])
    bad = sum(1 for r in rows if r["errors"])
    print(f"{len(rows)} amostras de {fmt_time(t0)} a {fmt_time(t1)} ({(t1 - t0) / 3600:.2f} h); {bad} com alguma leitura falha")
    ts = [float(r["local_ts"]) for r in rows]
    steps = sorted(b - a for a, b in zip(ts, ts[1:]))
    if steps:
        usual = statistics.median(steps)
        i = max(range(len(ts) - 1), key=lambda k: ts[k + 1] - ts[k])
        holes = [d for d in steps if d > 3 * usual]
        print(f"intervalo entre amostras: normal {usual:.0f} s; maior {ts[i + 1] - ts[i]:.0f} s, a partir de {fmt_time(ts[i])}")
        print(f"buracos (mais de 3x o intervalo normal): {len(holes)}, somando {sum(holes) / 3600:.2f} h sem amostra")
    print("Binance = último negócio BTCUSDT (em USDT). Oráculo = Chainlink BTC/USD (em dólar).")
    for name, label in (("one_btc", "Arbitrum One (produção)"), ("sep_btc", "Arbitrum Sepolia (teste)")):
        net = FEEDS[name][0]
        print(f"\n== {label}: feed {FEEDS[name][1]} ==")
        ok = [r for r in rows if r["binance_btcusdt"] and r[f"{name}_price"]]
        gap_block("Binance x oráculo, bruto", [(float(r["local_ts"]), float(r["binance_btcusdt"]), float(r[f"{name}_price"])) for r in ok])
        adj = [r for r in ok if r["one_usdt_price"]]
        gap_block("Binance convertida para dólar pelo feed USDT/USD x oráculo", [(float(r["local_ts"]), float(r["binance_btcusdt"]) * float(r["one_usdt_price"]), float(r[f"{name}_price"])) for r in adj])
        # atualizações do oráculo: cada rodada nova vista, pelo updatedAt da própria rede
        seen, updates, skipped = None, [], 0
        for r in rows:
            rd = r[f"{name}_round"]
            if not rd or rd == seen:
                continue
            if seen is not None and rd.split(":")[0] == seen.split(":")[0]:
                skipped += int(rd.split(":")[1]) - int(seen.split(":")[1]) - 1
            seen = rd
            updates.append(int(r[f"{name}_updated_at"]))
        gaps = [b - a for a, b in zip(updates, updates[1:])]
        if gaps:
            print(f"  atualizações do oráculo: {len(updates)} rodadas vistas, {skipped} puladas entre amostras")
            print(f"    tempo entre rodadas vistas: mediana {statistics.median(gaps):.0f} s, maior {max(gaps)} s, menor {min(gaps)} s")
        else:
            print(f"  atualizações do oráculo: {len(updates)} rodada(s) vista(s), ainda sem intervalo para medir")
        ages = [int(r[f"{net}_block_ts"]) - int(r[f"{name}_updated_at"]) for r in rows if r[f"{net}_block_ts"] and r[f"{name}_updated_at"]]
        if ages:
            print(f"  idade do preço do oráculo na amostra (relógio da rede): mediana {statistics.median(ages):.0f} s, maior {max(ages)} s")
    usdt = [float(r["one_usdt_price"]) for r in rows if r["one_usdt_price"]]
    if usdt:
        print(f"\nUSDT/USD (Chainlink, Arbitrum One): média {statistics.mean(usdt):.5f}, mínimo {min(usdt):.5f}, máximo {max(usdt):.5f}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("collect", help="grava uma amostra a cada intervalo")
    c.add_argument("--interval", type=float, default=30.0, help="segundos entre amostras (padrão 30)")
    c.add_argument("--minutes", type=float, default=0, help="para depois de N minutos (padrão: não para)")
    c.add_argument("--quiet", action="store_true")
    c.set_defaults(fn=collect)
    sub.add_parser("summary", help="resume os CSVs gravados").set_defaults(fn=summary)
    args = p.parse_args()
    try:
        args.fn(args)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
