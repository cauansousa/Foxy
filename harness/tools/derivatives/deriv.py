#!/usr/bin/env python3
"""Gravador dos dados públicos de derivativos: futuros perpétuos BTCUSDT da Binance (USDⓈ-M).

Só leitura, sem chave, sem custo. É outro mercado: preço de futuros, não o spot do gráfico.

  python3 harness/tools/derivatives/deriv.py record [--minutes N] [--quiet]
  python3 harness/tools/derivatives/deriv.py summary

Arquivo: harness/tools/derivatives/data/deriv-AAAA-MM-DD.csv (dia UTC; dias fechados compactados).
Uma linha por fato, primeiro campo = tipo:

  M,ms,marcação,índice,funding,próximo_funding_ms   preço de marcação e taxa de funding (fluxo; 1 por minuto)
  O,ms,contratos_em_aberto                          em BTC, lido a cada minuto (ms = hora da Binance)
  R,tipo,ms,campos...,chegada_ms                    estatística de 5 min publicada pela Binance.
      ms = hora que a Binance põe no ponto; chegada_ms = relógio local quando a resposta chegou aqui.
      Ponto repreenchido (gravador esteve parado) tem chegada muito depois do ms: ao vivo ele não existia.
      Linhas de antes de 04/dez/2026 não têm chegada_ms.
      global,ms,comprados,vendidos,razão            proporção de CONTAS, todas
      top_acc,ms,comprados,vendidos,razão           proporção de contas, maiores operadores
      top_pos,ms,comprados,vendidos,razão           proporção de POSIÇÕES, maiores operadores
      taker,ms,volume_compra,volume_venda,razão     volume agressor em BTC
      oi,ms,contratos,valor_usdt                    contratos em aberto, série de 5 min
  L,ms_evento,ms_negócio,lado,preço,preço_médio,quantidade,executado,estado
      liquidação. A Binance envia só a MAIOR de cada segundo: é amostra, não total.
      lado SELL = posição comprada liquidada; BUY = posição vendida liquidada.
  H,ms,motivo     buraco no fluxo: daqui até a próxima linha "K" liquidações e marcação não foram vistas
  K,ms            fluxo de volta
  E,ms,o_quê      pedido que falhou ou foi adiado (as séries R são repreenchidas depois; O não)
"""
import argparse
import collections
import gzip
import importlib.util
import json
import signal
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE / "data"
SYMBOL = "BTCUSDT"
REST = "https://fapi.binance.com"
WS_HOST = "fstream.binance.com"
# Caminho /market: conferido em 04/dez/2026; em /stream e /ws a conexão abre e não entrega nada.
# A marcação vem a cada 3 s e serve também de sinal de vida: liquidação pode passar minutos sem vir.
WS_PATH = f"/market/stream?streams={SYMBOL.lower()}@forceOrder/{SYMBOL.lower()}@markPrice"

# Orçamento. Os futuros têm contador próprio (2400 de peso por minuto, por IP), separado do spot,
# mas o banimento é por IP e derruba tudo que sai desta máquina. Uso: 1 pedido por minuto
# (contratos em aberto, peso 1) e 5 a cada 5 min (estatísticas, limite próprio de 1000 pedidos por
# 5 min). Cada resposta traz o peso que a Binance já contou; acima do teto, para.
IP_WEIGHT_CEILING = 600  # um quarto do limite oficial dos futuros
OI_EVERY_S = 60
STATS_EVERY_S = 300
STATS_DELAY_S = 25  # a Binance publica o ponto de 5 min alguns segundos depois da virada
STATS_BACKFILL = 500  # máximo por pedido (~41 h); a Binance guarda só os últimos 30 dias
SPACING_S = 1.0  # entre pedidos da mesma leva
BACKOFF_BASE_S = 60
BACKOFF_MAX_S = 1800
RECONNECT_BASE_S = 2
RECONNECT_MAX_S = 120
SILENT_S = 20

STATS = {  # tipo -> (caminho, campos na ordem gravada)
    "global": ("/futures/data/globalLongShortAccountRatio", ("longAccount", "shortAccount", "longShortRatio")),
    "top_acc": ("/futures/data/topLongShortAccountRatio", ("longAccount", "shortAccount", "longShortRatio")),
    "top_pos": ("/futures/data/topLongShortPositionRatio", ("longAccount", "shortAccount", "longShortRatio")),
    "taker": ("/futures/data/takerlongshortRatio", ("buyVol", "sellVol", "buySellRatio")),
    "oi": ("/futures/data/openInterestHist", ("sumOpenInterest", "sumOpenInterestValue")),
}


def now_ms():
    return int(time.time() * 1000)


def load_websocket():
    """O cliente WebSocket mínimo é o do gravador do livro (um só código para manter)."""
    spec = importlib.util.spec_from_file_location("orderbook_book", HERE.parent / "orderbook" / "book.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.WebSocket


class Paused(Exception):
    def __init__(self, seconds, why):
        super().__init__(why)
        self.seconds = seconds


def http_get(path):
    """(json, peso já contado pela Binance neste minuto ou None)."""
    req = urllib.request.Request(REST + path, headers={"User-Agent": "derivatives-recorder/1"})
    try:
        with urllib.request.urlopen(req, timeout=20) as res:
            used = res.headers.get("x-mbx-used-weight-1m")
            return json.load(res), int(used) if used else None
    except urllib.error.HTTPError as e:
        if e.code in (418, 429, 403):
            retry = int(e.headers.get("Retry-After") or 0)
            raise Paused(max(retry, 600 if e.code != 429 else 120), f"http {e.code}") from None
        raise


class Budget:
    """Um pedido por vez, com teto de peso, espera crescente e pausa que sobrevive a reinício."""

    def __init__(self, state_path, get=http_get):
        self.path, self.get = Path(state_path), get
        self.not_before, self.failures, self.used = 0.0, 0, 0
        try:
            saved = json.loads(self.path.read_text())
            self.not_before, self.failures = float(saved["not_before"]), int(saved["failures"])
        except (OSError, ValueError, KeyError):
            pass

    def _save(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps({"not_before": self.not_before, "failures": self.failures}))

    def request(self, path):
        """Resposta, ou levanta Paused (pausa em vigor, teto atingido, Binance mandou esperar) ou erro de rede."""
        t = time.time()
        if t < self.not_before:
            raise Paused(self.not_before - t, "em pausa")
        if self.used >= IP_WEIGHT_CEILING:
            self.used = 0  # o contador da Binance é por minuto: espera um minuto inteiro e volta a medir
            self.not_before = t + 60
            self._save()
            raise Paused(60, "teto de peso")
        try:
            body, used = self.get(path)
        except Paused as p:
            self.failures += 1
            self.not_before = time.time() + p.seconds
            self._save()
            raise
        except Exception:
            self.failures += 1
            self.not_before = time.time() + min(BACKOFF_MAX_S, BACKOFF_BASE_S * 2 ** (self.failures - 1))
            self._save()
            raise
        if used is not None:
            self.used = used
        if self.failures:
            self.failures = 0
            self._save()
        return body


class Writer:
    def __init__(self, data_dir):
        self.dir = Path(data_dir)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.day = self.f = None

    def line(self, text):
        day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if day != self.day:
            if self.f:
                self.f.close()
            for old in self.dir.glob("deriv-*.csv"):  # compacta os dias que já fecharam
                if old.name != f"deriv-{day}.csv":
                    with old.open("rb") as src, gzip.open(str(old) + ".gz", "ab") as dst:
                        dst.writelines(src)
                    old.unlink()
            self.day, self.f = day, (self.dir / f"deriv-{day}.csv").open("a")
        self.f.write(text + "\n")
        self.f.flush()


def open_day(path):
    return gzip.open(path, "rt") if path.suffix == ".gz" else path.open()


def last_stats(data_dir):
    """Último ms gravado de cada série R, lendo os dois arquivos mais recentes (para não regravar ao reiniciar)."""
    last = dict.fromkeys(STATS, 0)
    for path in sorted(Path(data_dir).glob("deriv-*.csv*"))[-2:]:
        with open_day(path) as f:
            for line in f:
                if line.startswith("R,"):
                    p = line.split(",", 3)
                    if p[1] in last:
                        last[p[1]] = max(last[p[1]], int(p[2]))
    return last


def stats_rows(kind, body, after_ms, arrived_ms):
    """Linhas R novas (ms > after_ms), em ordem, com a hora de chegada no fim. Devolve (linhas, último ms)."""
    fields = STATS[kind][1]
    rows = sorted((int(r["timestamp"]), r) for r in body)
    out = [f"R,{kind},{ts}," + ",".join(str(r[k]) for k in fields) + f",{arrived_ms}" for ts, r in rows if ts > after_ms]
    return out, max([after_ms] + [ts for ts, _ in rows])


def stats_limit(last_ms, t_ms):
    """Quantos pontos pedir para cobrir desde o último gravado, com folga de dois."""
    if not last_ms:
        return STATS_BACKFILL
    return max(3, min(STATS_BACKFILL, (t_ms - last_ms) // (STATS_EVERY_S * 1000) + 2))


def liquidation_row(ev):
    o = ev["o"]
    return f"L,{ev['E']},{o['T']},{o['S']},{o['p']},{o['ap']},{o['q']},{o['z']},{o['X']}"


def next_tick(due, every, t):
    """Próxima hora marcada. Se ficou para trás (Mac dormiu), recomeça do agora: sem rajada (33.3)."""
    due += every
    return due if due > t else t + every


def record(args):
    out = Writer(DATA)
    budget = Budget(DATA / "state.json")
    last = last_stats(DATA)
    websocket = load_websocket()
    end = time.time() + args.minutes * 60 if args.minutes else None
    ws, ws_fail, ws_retry_at, last_msg, hole_open = None, 0, 0.0, 0.0, True
    last_mark_min = None
    oi_due = time.time()
    stats_due = time.time()

    def say(text):
        if not args.quiet:
            print(datetime.now().strftime("%H:%M:%S"), text, flush=True)

    def hole(reason):
        nonlocal hole_open
        if not hole_open:
            out.line(f"H,{now_ms()},{reason}")
            say(f"buraco: {reason}")
        hole_open = True

    def ask(path, what):
        try:
            return budget.request(path)
        except Paused as p:
            if str(p) != "em pausa":
                out.line(f"E,{now_ms()},{what}: {p}")
                say(f"{what}: {p}; espera {p.seconds:.0f} s")
        except Exception as e:  # noqa: BLE001 - rede: a espera crescente já foi marcada
            out.line(f"E,{now_ms()},{what}: {type(e).__name__}")
            say(f"{what} falhou: {type(e).__name__}")
        return None

    def stop(*_):  # o launchd para o serviço com SIGTERM: fecha como o Ctrl+C, com a linha de parada
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, stop)
    out.line(f"H,{now_ms()},gravador iniciado")  # o que veio antes desta linha não liga com o que vem depois
    try:
        while not end or time.time() < end:
            if ws is None:
                if time.time() < ws_retry_at:
                    time.sleep(min(1.0, ws_retry_at - time.time()))
                else:
                    try:
                        ws = websocket(WS_HOST, WS_PATH)
                        last_msg = time.time()
                        say("fluxo conectado")
                    except Exception as e:  # noqa: BLE001
                        ws_fail += 1
                        ws_retry_at = time.time() + min(RECONNECT_MAX_S, RECONNECT_BASE_S * 2 ** (ws_fail - 1))
                        hole(f"sem conexão ({type(e).__name__})")
            if ws is not None:
                try:
                    msgs = ws.messages(1.0)
                except Exception as e:  # noqa: BLE001
                    msgs, reason = None, f"fluxo caiu ({type(e).__name__})"
                if msgs is None or (not msgs and time.time() - last_msg > SILENT_S):
                    ws.close()
                    ws = None
                    ws_fail += 1
                    ws_retry_at = time.time() + min(RECONNECT_MAX_S, RECONNECT_BASE_S * 2 ** (ws_fail - 1))
                    hole(reason if msgs is None else "fluxo mudo")
                    msgs = []
                for m in msgs:
                    last_msg = time.time()
                    ev = json.loads(m).get("data") or {}
                    kind = ev.get("e")
                    if hole_open and kind:
                        out.line(f"K,{now_ms()}")
                        hole_open, ws_fail = False, 0
                    if kind == "forceOrder":
                        out.line(liquidation_row(ev))
                    elif kind == "markPriceUpdate" and ev["E"] // 60_000 != last_mark_min:
                        last_mark_min = ev["E"] // 60_000
                        out.line(f"M,{ev['E']},{ev['p']},{ev['i']},{ev['r']},{ev['T']}")
            t = time.time()
            if t >= oi_due:
                oi_due = next_tick(oi_due, OI_EVERY_S, t)
                body = ask(f"/fapi/v1/openInterest?symbol={SYMBOL}", "contratos em aberto")
                if body:
                    out.line(f"O,{body['time']},{body['openInterest']}")
            elif t >= stats_due:
                # alinhado à virada de 5 min, com atraso para o ponto já estar publicado
                stats_due = (int(t) // STATS_EVERY_S + 1) * STATS_EVERY_S + STATS_DELAY_S
                for kind, (path, _) in STATS.items():
                    limit = stats_limit(last[kind], now_ms())
                    body = ask(f"{path}?symbol={SYMBOL}&period=5m&limit={limit}", f"estatística {kind}")
                    if body is None:
                        break  # em pausa: as outras ficam para a próxima leva e são repreenchidas
                    rows, last[kind] = stats_rows(kind, body, last[kind], now_ms())
                    for r in rows:
                        out.line(r)
                    time.sleep(SPACING_S)
    except KeyboardInterrupt:
        pass
    finally:
        if not hole_open:
            out.line(f"H,{now_ms()},gravador parado")
        if ws:
            ws.close()


def summary(_args):
    files = sorted(DATA.glob("deriv-*.csv*"))
    if not files:
        sys.exit(f"nenhum arquivo em {DATA}")
    fmt = lambda ms: datetime.fromtimestamp(ms / 1000, timezone.utc).strftime("%H:%M:%S")  # noqa: E731
    total = 0
    for path in files:
        n = collections.Counter()
        stats = collections.defaultdict(list)
        liq = {"SELL": [0, 0.0], "BUY": [0, 0.0]}
        holes, hole_at, reasons, errors, oi, first, last_ms = [], None, collections.Counter(), collections.Counter(), [], None, None
        with open_day(path) as f:
            for line in f:
                p = line.rstrip("\n").split(",")
                n[p[0]] += 1
                if p[0] == "R":
                    stats[p[1]].append(int(p[2]))
                    continue
                ms = int(p[1])
                first, last_ms = first or ms, ms
                if p[0] == "L":
                    liq[p[3]][0] += 1
                    liq[p[3]][1] += float(p[7]) * float(p[5])
                elif p[0] == "O":
                    oi.append(ms)
                elif p[0] == "H":
                    reasons[p[2]] += 1
                    hole_at = hole_at or ms
                elif p[0] == "K" and hole_at:
                    holes.append((hole_at, ms - hole_at))
                    hole_at = None
                elif p[0] == "E":
                    errors[p[2]] += 1
        size = path.stat().st_size
        total += size
        day = path.name[6:16]
        if first is None:
            print(f"{day}: vazio")
            continue
        print(f"\n{day}: {fmt(first)} a {fmt(last_ms)} UTC, {size / 1e6:.2f} MB{' compactado' if path.suffix == '.gz' else ''}")
        print(f"  marcação e funding: {n['M']} linhas; contratos em aberto: {n['O']} leituras"
              + (f", maior intervalo {max(b - a for a, b in zip(oi, oi[1:])) / 1000:.0f} s" if len(oi) > 1 else ""))
        for kind in STATS:
            ts = sorted(set(stats[kind]))
            gaps = sum(1 for a, b in zip(ts, ts[1:]) if b - a > STATS_EVERY_S * 1000)
            print(f"  5 min {kind}: {len(ts)} pontos, {gaps} falha(s) na sequência")
        print(f"  liquidações (amostra, a maior de cada segundo): comprados liquidados {liq['SELL'][0]} ({liq['SELL'][1] / 1e6:.2f} mi USDT); "
              f"vendidos liquidados {liq['BUY'][0]} ({liq['BUY'][1] / 1e6:.2f} mi USDT)")
        if holes:
            worst = max(holes, key=lambda h: h[1])
            print(f"  buracos no fluxo: {len(holes)}, somando {sum(h[1] for h in holes) / 60000:.1f} min; maior {worst[1] / 1000:.0f} s a partir de {fmt(worst[0])}")
        else:
            print("  buracos no fluxo: nenhum fechado")
        if reasons:
            print("  motivos: " + "; ".join(f"{k} ({v})" for k, v in reasons.items()))
        if errors:
            print("  pedidos que falharam: " + "; ".join(f"{k} ({v})" for k, v in errors.items()))
    print(f"\ntotal em disco: {total / 1e6:.2f} MB em {len(files)} arquivo(s)")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--data-dir", help="outra pasta de dados (para testar sem misturar com a gravação contínua)")
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("record", help="grava até ser interrompido")
    r.add_argument("--minutes", type=float, default=0)
    r.add_argument("--quiet", action="store_true")
    r.set_defaults(fn=record)
    sub.add_parser("summary", help="resume o que foi gravado").set_defaults(fn=summary)
    args = p.parse_args()
    if args.data_dir:
        global DATA
        DATA = Path(args.data_dir)
    args.fn(args)


if __name__ == "__main__":
    main()
