#!/usr/bin/env python3
"""Séries de 5 min dos futuros perpétuos de bitcoin em três bolsas: contratos em aberto e candle.

Só leitura de rotas públicas, sem chave. Cada bolsa tem o seu próprio controle de pedidos
(um por segundo no máximo, pausa crescente e guardada em disco quando a bolsa recusa);
na Binance vale ainda o teto de peso do gravador de derivativos.

Tudo aqui é série publicada pela bolsa, então buraco de máquina parada se cura sozinho:
a cada rodada o programa pede o que falta desde a última linha gravada, até onde a bolsa guarda.

Uso:
  python3 series.py record [--once] [--days 30] [--quiet]
  python3 series.py summary
  python3 series.py list binance|bybit|okx [--days 7]
  python3 series.py delay binance|bybit|okx

Arquivos em data/series/ (fora do git), uma linha por ponto, em ordem de tempo:
  <bolsa>-oi.csv    ms,contratos_em_aberto_em_BTC,chegada_ms        (foto no instante ms)
  <bolsa>-px.csv    abertura_ms,máxima,mínima,fechamento,chegada_ms  (só candle fechado)
  okx-oi1h.csv      igual ao -oi, de hora em hora (a OKX só guarda poucos dias em 5 min)
  events.csv        ms,série,o que falhou
"""
import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE / "data" / "series"
STEP = 300_000
DAY = 86_400_000
POLL_S = 60
POLL_OFFSET_S = 20
SPACING_S = 1.0
BACKOFF_BASE_S = 60
BACKOFF_MAX_S = 1800
BINANCE_WEIGHT_CEILING = 600  # o mesmo teto do deriv.py; o contador da Binance é por IP
MAX_PAGES = 400  # trava contra laço: 400 páginas cobrem anos em qualquer série


def now_ms():
    return int(time.time() * 1000)


class Paused(Exception):
    def __init__(self, seconds, why):
        super().__init__(why)
        self.seconds = seconds


def http_get(url):
    """(json, cabeçalhos). Recusa da bolsa vira Paused com o tempo de espera."""
    req = urllib.request.Request(url, headers={"User-Agent": "derivatives-recorder/1"})
    try:
        with urllib.request.urlopen(req, timeout=20) as res:
            return json.load(res), res.headers
    except urllib.error.HTTPError as e:
        if e.code in (403, 418, 429):
            retry = int(e.headers.get("Retry-After") or 0)
            raise Paused(max(retry, 120 if e.code == 429 else 600), f"http {e.code}") from None
        raise


class Host:
    """Uma bolsa: um pedido por vez, espaçado, com pausa que sobrevive a reinício."""

    def __init__(self, name, base, state_dir, get=http_get, weight_ceiling=None, sleep=time.sleep):
        self.name, self.base, self.get, self.sleep = name, base, get, sleep
        self.ceiling, self.used, self.last = weight_ceiling, 0, 0.0
        self.path = Path(state_dir) / f"state-{name}.json"
        self.not_before, self.failures = 0.0, 0
        try:
            saved = json.loads(self.path.read_text())
            self.not_before, self.failures = float(saved["not_before"]), int(saved["failures"])
        except (OSError, ValueError, KeyError):
            pass

    def _save(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps({"not_before": self.not_before, "failures": self.failures}))

    def _fail(self, seconds):
        self.failures += 1
        self.not_before = time.time() + seconds
        self._save()

    def request(self, path):
        t = time.time()
        if t < self.not_before:
            raise Paused(self.not_before - t, "em pausa")
        if self.ceiling is not None and self.used >= self.ceiling:
            self.used = 0
            self.not_before = t + 60
            self._save()
            raise Paused(60, "teto de peso")
        wait = self.last + SPACING_S - t
        if wait > 0:
            self.sleep(wait)
        self.last = time.time()
        try:
            body, headers = self.get(self.base + path)
        except Paused as p:
            self._fail(p.seconds)
            raise
        except Exception:
            self._fail(min(BACKOFF_MAX_S, BACKOFF_BASE_S * 2 ** self.failures))
            raise
        used = headers.get("x-mbx-used-weight-1m") if headers else None
        if used:
            self.used = int(used)
        if self.failures:
            self.failures = 0
            self._save()
        return body


class BadAnswer(Exception):
    pass


# Cada página devolve [(ms, (campos...))] com ms <= end (ou as mais recentes se end é None).

def binance_oi(host, end):
    q = f"&endTime={end}" if end else ""
    body = host.request(f"/futures/data/openInterestHist?symbol=BTCUSDT&period=5m&limit=500{q}")
    return [(int(r["timestamp"]), (r["sumOpenInterest"],)) for r in body]


def binance_px(host, end):
    q = f"&endTime={end}" if end else ""
    body = host.request(f"/fapi/v1/klines?symbol=BTCUSDT&interval=5m&limit=1000{q}")
    return [(int(r[0]), (r[2], r[3], r[4])) for r in body]


def _bybit(host, path):
    body = host.request(path)
    if body.get("retCode") != 0:
        raise BadAnswer(f"bybit {body.get('retCode')} {body.get('retMsg')}")
    return body["result"]["list"]


def bybit_oi(host, end):
    q = f"&endTime={end}" if end else ""
    rows = _bybit(host, f"/v5/market/open-interest?category=linear&symbol=BTCUSDT&intervalTime=5min&limit=200{q}")
    return [(int(r["timestamp"]), (r["openInterest"],)) for r in rows]


def bybit_px(host, end):
    q = f"&end={end}" if end else ""
    rows = _bybit(host, f"/v5/market/kline?category=linear&symbol=BTCUSDT&interval=5&limit=1000{q}")
    return [(int(r[0]), (r[2], r[3], r[4])) for r in rows]


def _okx(host, path):
    body = host.request(path)
    if body.get("code") != "0":
        raise BadAnswer(f"okx {body.get('code')} {body.get('msg')}")
    return body["data"]


def okx_oi(period):
    def page(host, end):
        q = f"&end={end}" if end else ""
        rows = _okx(host, f"/api/v5/rubik/stat/contracts/open-interest-history?instId=BTC-USDT-SWAP&period={period}&limit=100{q}")
        return [(int(r[0]), (r[2],)) for r in rows]  # r[2]: em BTC (r[1] é em contratos de 0,01 BTC)
    return page


def okx_px(host, end):
    q = f"&after={end + 1}" if end else ""
    rows = _okx(host, f"/api/v5/market/history-candles?instId=BTC-USDT-SWAP&bar=5m&limit=300{q}")
    return [(int(r[0]), (r[2], r[3], r[4])) for r in rows if r[8] == "1"]


# nome -> (bolsa, página, passo em ms, é candle?, dias que a bolsa guarda (None = anos))
SERIES = {
    "binance-oi": ("binance", binance_oi, STEP, False, 29.9),
    "binance-px": ("binance", binance_px, STEP, True, None),
    "bybit-oi": ("bybit", bybit_oi, STEP, False, None),
    "bybit-px": ("bybit", bybit_px, STEP, True, None),
    "okx-oi": ("okx", okx_oi("5m"), STEP, False, 4),
    "okx-oi1h": ("okx", okx_oi("1H"), 12 * STEP, False, 45),
    "okx-px": ("okx", okx_px, STEP, True, None),
}
BASES = {"binance": "https://fapi.binance.com", "bybit": "https://api.bybit.com", "okx": "https://www.okx.com"}


def expected_last(step, candle, t_ms):
    """ms do ponto mais novo que já deveria existir em t_ms."""
    edge = t_ms - t_ms % step
    return edge - step if candle else edge


def collect(page, last_ms, floor_ms, step, candle, t_ms):
    """Pontos novos (ms > last_ms e >= floor_ms), em ordem. Anda para trás página a página.

    Qualquer erro no meio sobe sem devolver nada: gravar só o pedaço mais novo abriria um
    buraco que a próxima rodada não enxergaria.
    """
    rows, end = {}, None
    stop = max(last_ms, floor_ms)
    for _ in range(MAX_PAGES):
        got = page(end)
        if not got:
            break
        rows.update(got)
        oldest = min(ms for ms, _ in got)
        if oldest <= stop or (end is not None and oldest > end):
            break
        end = oldest - 1
    newest = expected_last(step, candle, t_ms)
    lo = max(last_ms + 1, floor_ms)
    return sorted((ms, f) for ms, f in rows.items() if lo <= ms <= newest and ms % step == 0)


def last_ms_of(path):
    """ms da última linha do arquivo (0 se não há)."""
    try:
        with open(path, "rb") as f:
            f.seek(0, 2)
            f.seek(max(0, f.tell() - 400))
            lines = [x for x in f.read().decode().splitlines() if x]
        return int(lines[-1].split(",")[0]) if lines else 0
    except (OSError, ValueError):
        return 0


def append(path, rows, arrived_ms):
    with open(path, "a") as f:
        for ms, fields in rows:
            f.write(f"{ms}," + ",".join(str(x) for x in fields) + f",{arrived_ms}\n")


def run_once(hosts, data_dir, days, say, t_ms=None):
    """Uma rodada por todas as séries. Devolve quantas linhas gravou."""
    data_dir = Path(data_dir)
    data_dir.mkdir(parents=True, exist_ok=True)
    total = 0
    for name, (host, page, step, candle, keeps) in SERIES.items():
        t = t_ms or now_ms()
        path = data_dir / f"{name}.csv"
        last = last_ms_of(path)
        if last >= expected_last(step, candle, t):
            continue
        floor = t - int(min(days, keeps or days) * DAY)
        try:
            rows = collect(lambda end: page(hosts[host], end), last, floor, step, candle, t)
        except Paused as p:
            if str(p) != "em pausa":
                event(data_dir, name, f"pausa de {int(p.seconds)} s: {p}")
            continue
        except Exception as e:  # rede, resposta estranha: fica para a próxima rodada
            event(data_dir, name, type(e).__name__ + (f": {e}" if isinstance(e, BadAnswer) else ""))
            continue
        if rows:
            append(path, rows, now_ms())
            total += len(rows)
            say(f"{name}: +{len(rows)} (até {stamp(rows[-1][0])})")
    return total


def event(data_dir, name, what):
    with open(Path(data_dir) / "events.csv", "a") as f:
        f.write(f"{now_ms()},{name},{what}\n")


def stamp(ms):
    return datetime.fromtimestamp(ms / 1000, timezone.utc).strftime("%d/%m %H:%M")


def make_hosts(data_dir):
    return {n: Host(n, b, data_dir, weight_ceiling=BINANCE_WEIGHT_CEILING if n == "binance" else None) for n, b in BASES.items()}


def record(args):
    say = (lambda *_: None) if args.quiet else print
    hosts = make_hosts(args.data_dir)
    while True:
        run_once(hosts, args.data_dir, args.days, say)
        if args.once:
            return
        t = time.time()
        time.sleep(POLL_S - (t - POLL_OFFSET_S) % POLL_S)  # sempre no segundo 20: sem rajada depois de dormir


def read(path, since_ms=0):
    out = {}
    try:
        with open(path) as f:
            for line in f:
                p = line.rstrip("\n").split(",")
                if len(p) >= 3 and int(p[0]) >= since_ms:
                    out[int(p[0])] = p[1:]
    except OSError:
        pass
    return out


def rows(exchange, days=7, data_dir=DATA, t_ms=None):
    """Uma linha por intervalo FECHADO de 5 min: [abertura_ms, contratos em aberto em BTC no
    fechamento, máxima, mínima, fechamento, chegada_ms]. Intervalo sem os dois dados não sai."""
    t = t_ms or now_ms()
    since = t - int(days * DAY)
    oi = read(Path(data_dir) / f"{exchange}-oi.csv", since)
    px = read(Path(data_dir) / f"{exchange}-px.csv", since)
    out = []
    for ms in sorted(px):
        o = oi.get(ms + STEP)  # a foto do instante em que o candle fecha
        if o:
            h, low, c, arrived = px[ms]
            out.append([ms, float(o[0]), float(h), float(low), float(c), max(int(arrived), int(o[1]))])
    return out


def delays(exchange, data_dir=DATA):
    """Atraso (s) entre o fechamento do intervalo e a chegada, só de linhas AO VIVO: aquelas em que
    cada série chegou sozinha na sua rodada (rodada que grava vários pontos é repreenchimento).
    Devolve [(abertura_ms, atraso dos contratos em aberto, atraso do candle)]."""
    oi, px = read(Path(data_dir) / f"{exchange}-oi.csv"), read(Path(data_dir) / f"{exchange}-px.csv")
    alone = {}
    for got in (oi, px):
        for v in got.values():
            alone[id(got), v[-1]] = alone.get((id(got), v[-1]), 0) + 1
    out = []
    for ms in sorted(px):
        o = oi.get(ms + STEP)
        if o and alone[id(oi), o[-1]] == 1 and alone[id(px), px[ms][-1]] == 1:
            close = ms + STEP
            out.append((ms, (int(o[-1]) - close) / 1000, (int(px[ms][-1]) - close) / 1000))
    return out


def delay(args):
    got = delays(args.exchange, args.data_dir)
    if not got:
        print("nenhuma linha ao vivo ainda")
        return
    full = sorted(max(a, b) for _, a, b in got)
    q = lambda p: full[min(len(full) - 1, int(p * len(full)))]
    print(f"{args.exchange}: {len(got)} linhas ao vivo, {stamp(got[0][0])} a {stamp(got[-1][0])} UTC")
    print(f"  linha completa: mediana {q(.5):.0f} s, percentil 99 {q(.99):.0f} s, máximo {full[-1]:.0f} s")
    print(f"  por último: contratos em aberto {sum(a > b for _, a, b in got)}, candle {sum(b > a for _, a, b in got)}")


def summary(args):
    d = Path(args.data_dir)
    for name, (_, _, step, _, keeps) in SERIES.items():
        got = read(d / f"{name}.csv")
        if not got:
            print(f"{name}: vazio")
            continue
        ks = sorted(got)
        missing = (ks[-1] - ks[0]) // step + 1 - len(ks)
        live = sum(1 for k in ks if int(got[k][-1]) - k < 15 * 60_000)
        print(f"{name}: {len(ks)} pontos, {stamp(ks[0])} a {stamp(ks[-1])} UTC, {missing} faltando no meio, "
              f"{live} chegaram em até 15 min" + (f" (a bolsa guarda ~{keeps} dias)" if keeps else ""))
    try:
        ev = (d / "events.csv").read_text().splitlines()
        print(f"falhas registradas: {len(ev)}" + (f"; última: {ev[-1]}" if ev else ""))
    except OSError:
        print("falhas registradas: 0")


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--data-dir", default=str(DATA))
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("record")
    r.add_argument("--once", action="store_true", help="uma rodada (repreenche) e sai")
    r.add_argument("--days", type=float, default=30, help="até onde repreencher na primeira vez")
    r.add_argument("--quiet", action="store_true")
    sub.add_parser("summary")
    ls = sub.add_parser("list")
    ls.add_argument("exchange", choices=sorted(BASES))
    ls.add_argument("--days", type=float, default=7)
    dl = sub.add_parser("delay")
    dl.add_argument("exchange", choices=sorted(BASES))
    args = ap.parse_args()
    if args.cmd == "record":
        try:
            record(args)
        except KeyboardInterrupt:
            pass
    elif args.cmd == "summary":
        summary(args)
    elif args.cmd == "delay":
        delay(args)
    else:
        json.dump(rows(args.exchange, args.days, args.data_dir), sys.stdout)


if __name__ == "__main__":
    main()
