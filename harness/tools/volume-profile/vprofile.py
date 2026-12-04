#!/usr/bin/env python3
"""Perfil de volume BTCUSDT spot da Binance: BTC negociado por faixa de preço absoluto, por dia UTC.

Só leitura: dados públicos, sem chave, sem dependência fora do Python. Dado puro, sem regra:
nada de ponto de controle, área de valor ou destaque.

  python3 harness/tools/volume-profile/vprofile.py run             # mantém o cache em dia até ser interrompido
  python3 harness/tools/volume-profile/vprofile.py run --once      # uma passada e sai
  python3 harness/tools/volume-profile/vprofile.py summary
  python3 harness/tools/volume-profile/vprofile.py verify --day 2026-11-21   # confere a regra contra os negócios do dia

Fonte, em ordem de preferência:
  - dia fechado: arquivo diário público de NEGÓCIOS (data.binance.vision, fora da API, conferido pelo
    SHA-256 publicado). Cada negócio vai para a faixa do seu preço: é exato ("exact": true).
  - hoje, e dia fechado cujo arquivo ainda não saiu: candles de 1 segundo pela API pública, com a
    regra de repartição abaixo. É aproximado ("exact": false) e é trocado pelo exato quando o arquivo sai.
Cache em harness/tools/volume-profile/data/ (fora do git), um JSON por dia UTC. O que já está no
cache não é pedido de novo; reiniciar não refaz nada.

REGRA DE REPARTIÇÃO (candle de 1 s com mínima L, máxima H e volume V):
  - L e H na mesma faixa: V inteiro nessa faixa.
  - senão: V é espalhado por igual ao longo do preço entre L e H; cada faixa recebe
    V x (trecho da faixa dentro de [L, H]) / (H - L).
Não sabemos em que preço dentro do segundo cada negócio saiu; a regra não inventa pico onde
o preço só passou, mas ACHATA pico real: num dia agitado (21/nov/2026, medido por "verify") 8% do
volume ficou fora do lugar e as faixas de preço redondo saíram com metade a três quartos do real.
Por isso os dias fechados usam os negócios, e só o trecho ainda sem arquivo usa a regra.
"""
import argparse
import csv
import hashlib
import io
import json
import sys
import time
import urllib.error
import urllib.request
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data"
SYMBOL = "BTCUSDT"
REST = "https://data-api.binance.vision"
ARCHIVE = "https://data.binance.vision/data/spot/daily"
BAND = 10  # USDT, as mesmas faixas do gravador do livro
DAYS = 7  # hoje + 6 dias fechados
KEEP_DAYS = 10  # cache mais velho que isso é apagado
CYCLE_S = 120

# Orçamento: o limite da Binance é 6000 de peso por minuto por IP, somando tudo desta máquina
# (gráfico, oracle-gap, gravador do livro, este serviço). Mesmo teto interno do gravador.
IP_WEIGHT_CEILING = 1500
KLINES_WEIGHT = 2
BATCH = 10  # pedidos por lote; o peso já gasto pelo IP é lido antes de cada lote
SPACING_S = 1.0  # entre pedidos
BACKOFF_BASE_S = 60
BACKOFF_MAX_S = 1800
ARCHIVE_RETRY_S = 3600  # arquivo diário que ainda não saiu: nova tentativa só depois disso


def day_str(ts):
    return datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%d")


def day_start_ms(day):
    return int(datetime.strptime(day, "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp() * 1000)


def to_ms(raw):
    """Os arquivos públicos passaram de milissegundos para microssegundos; a API usa milissegundos."""
    t = int(raw)
    return t // 1000 if t > 10**14 else t


def spread(bands, low, high, volume):
    """Aplica a regra de repartição: soma `volume` (BTC) em `bands` {faixa: BTC}."""
    if volume <= 0:
        return
    first, last = int(low // BAND) * BAND, int(high // BAND) * BAND
    if first == last:
        bands[first] = bands.get(first, 0.0) + volume
        return
    width = high - low
    for band in range(first, last + BAND, BAND):
        part = min(high, band + BAND) - max(low, band)
        if part > 0:
            bands[band] = bands.get(band, 0.0) + volume * part / width


# ---------------------------------------------------------------- cache em disco
def cache_path(day):
    return DATA / f"vp-{day}.json"


def load_day(day):
    try:
        d = json.loads(cache_path(day).read_text())
        d["bands"] = {int(k): v for k, v in d["bands"].items()}
        return d
    except (OSError, ValueError, KeyError):
        return {"day": day, "band": BAND, "complete": False, "exact": False, "source": None, "last_open_ms": day_start_ms(day) - 1000, "seconds": 0, "bands": {}}


def save_day(d):
    DATA.mkdir(parents=True, exist_ok=True)
    tmp = cache_path(d["day"]).with_suffix(".tmp")
    tmp.write_text(json.dumps({**d, "bands": {str(k): round(v, 8) for k, v in sorted(d["bands"].items())}}, separators=(",", ":")))
    tmp.replace(cache_path(d["day"]))


def load_state():
    try:
        return json.loads((DATA / "state.json").read_text())
    except (OSError, ValueError):
        return {}


def save_state(state):
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / "state.json").write_text(json.dumps(state))


# ---------------------------------------------------------------- rede
class Paused(Exception):
    def __init__(self, seconds, why):
        super().__init__(why)
        self.seconds = seconds


def http(url, timeout=60):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "volume-profile/1"}), timeout=timeout)


def rest(path):
    try:
        with http(REST + path, 20) as res:
            return json.load(res), int(res.headers.get("x-mbx-used-weight-1m") or 0)
    except urllib.error.HTTPError as e:
        if e.code in (418, 429, 403):
            retry = int(e.headers.get("Retry-After") or 0)
            raise Paused(max(retry, 600 if e.code != 429 else 120), f"http {e.code}") from None
        raise


def archive_rows(kind, name):
    """Linhas do CSV de um arquivo diário público, ou None se ainda não foi publicado. Confere o SHA-256."""
    url = f"{ARCHIVE}/{kind}/{SYMBOL}/{name}.zip"
    try:
        with http(url) as res:
            blob = res.read()
        with http(url + ".CHECKSUM", 20) as res:
            expected = res.read().decode().split()[0]
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    if hashlib.sha256(blob).hexdigest() != expected:
        raise ValueError(f"SHA-256 de {name}.zip não confere")
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        text = io.TextIOWrapper(z.open(z.namelist()[0]), newline="")
        for row in csv.reader(text):
            if row and row[0].isdigit():  # alguns arquivos têm cabeçalho
                yield row


def add_klines(d, rows):
    """Soma candles [abertura, O, H, L, C, V, ...] ainda não contados (abertura maior que a última contada)."""
    for k in rows:
        t = to_ms(k[0])
        if t <= d["last_open_ms"]:
            continue
        spread(d["bands"], float(k[3]), float(k[2]), float(k[5]))
        d["last_open_ms"] = t
        d["seconds"] += 1


def fill_from_archive(day):
    """Dia fechado pelos negócios: exato. False se o arquivo ainda não foi publicado."""
    rows = archive_rows("aggTrades", f"{SYMBOL}-aggTrades-{day}")
    bands, last = {}, None
    for r in rows if rows is not None else ():  # id, preço, quantidade, primeiro, último, hora, ...
        band = int(float(r[1]) // BAND) * BAND
        bands[band] = bands.get(band, 0.0) + float(r[2])
        last = r
    if last is None:
        return False
    d = load_day(day)
    d.update(bands=bands, seconds=86400, last_open_ms=day_start_ms(day) + 86_399_000, complete=True, exact=True, source="negócios (arquivo diário)")
    save_day(d)
    return True


class Api:
    """Pedidos à API com orçamento: peso lido antes de cada lote, espaçamento e espera crescente gravada em disco."""

    def __init__(self, state, say):
        self.state, self.say, self.left = state, say, 0

    def blocked(self):
        return time.time() < self.state.get("not_before", 0)

    def fail(self, seconds=None):
        n = self.state["failures"] = self.state.get("failures", 0) + 1
        self.state["not_before"] = time.time() + (seconds or min(BACKOFF_MAX_S, BACKOFF_BASE_S * 2 ** (n - 1)))
        save_state(self.state)

    def klines(self, start_ms, end_ms=None):
        if self.left == 0:
            _, used = rest("/api/v3/time")  # peso 1: quanto o IP já gastou neste minuto
            if used + BATCH * KLINES_WEIGHT > IP_WEIGHT_CEILING:
                raise Paused(60, f"IP já usou {used} de peso neste minuto")
            self.left = BATCH
        self.left -= 1
        time.sleep(SPACING_S)
        end = f"&endTime={end_ms}" if end_ms else ""
        rows, used = rest(f"/api/v3/klines?symbol={SYMBOL}&interval=1s&limit=1000&startTime={start_ms}{end}")
        if used > IP_WEIGHT_CEILING:
            self.left = 0
            raise Paused(60, f"IP usou {used} de peso neste minuto")
        if self.state.get("failures"):
            self.state["failures"] = 0
            save_state(self.state)
        return rows


def fill_from_api(api, day, closed):
    """Completa o dia pela API, a partir do último segundo já contado. Grava a cada lote."""
    d = load_day(day)
    end_ms = day_start_ms(day) + 86_400_000 - 1
    while True:
        rows = api.klines(d["last_open_ms"] + 1000, end_ms)
        reached_now = len(rows) < 1000
        if reached_now and not closed and rows:
            rows = rows[:-1]  # o último é o segundo em andamento
        add_klines(d, rows)
        d["source"] = d["source"] or "candles de 1 s (API)"
        if reached_now:
            d["complete"] = closed
            save_day(d)
            return
        if api.left == 0:
            save_day(d)


def sync(state, say):
    today = day_str(time.time())
    days = [day_str(time.time() - i * 86400) for i in range(DAYS - 1, -1, -1)]
    api = Api(state, say)
    checked = state.setdefault("archive_checked", {})
    for day in days:
        closed = day != today
        have = load_day(day)
        if closed and have["exact"]:
            continue
        try:
            if closed and time.time() - checked.get(day, 0) > ARCHIVE_RETRY_S:
                checked[day] = time.time()
                save_state(state)
                if fill_from_archive(day):
                    say(f"{day}: arquivo diário")
                    continue
                say(f"{day}: arquivo diário ainda não publicado; pela API")
            if api.blocked() or have["complete"]:
                continue  # dia fechado já completo pela API: só falta o arquivo exato
            fill_from_api(api, day, closed)
        except Paused as p:
            api.fail(p.seconds)
            say(f"pausa: {p}")
        except Exception as e:  # noqa: BLE001 - rede: tenta de novo mais tarde, com espera crescente
            api.fail()
            say(f"{day}: falhou ({type(e).__name__}: {str(e)[:80]})")
    for old in DATA.glob("vp-*.json"):
        if old.name[3:13] < day_str(time.time() - KEEP_DAYS * 86400):
            old.unlink()
    state["archive_checked"] = {k: v for k, v in checked.items() if k in days}
    save_state(state)


def run(args):
    def say(text):
        if not args.quiet:
            print(datetime.now().strftime("%H:%M:%S"), text, flush=True)

    state = load_state()
    try:
        while True:
            sync(state, say)
            if args.once:
                return
            time.sleep(CYCLE_S)  # depois de dormir recomeça do agora: não há fila para alcançar
    except KeyboardInterrupt:
        pass


# ---------------------------------------------------------------- leitura (usada também pelo servidor local)
def windows(data_dir=None, now=None):
    """O que o gráfico recebe: perfil de hoje e dos últimos 7 dias UTC (incluindo hoje)."""
    global DATA
    if data_dir:
        DATA = Path(data_dir)
    now = now or time.time()
    days = [day_str(now - i * 86400) for i in range(DAYS - 1, -1, -1)]
    loaded = {day: load_day(day) for day in days}
    today = loaded[days[-1]]

    def pack(parts):
        total = {}
        for d in parts:
            for band, q in d["bands"].items():
                total[band] = total.get(band, 0.0) + q
        bands = [[b, round(q, 5)] for b, q in sorted(total.items()) if round(q, 5) > 0]
        return bands, round(sum(total.values()), 5)

    t = today["last_open_ms"] if today["seconds"] else None
    day_bands, day_total = pack([today])
    week_bands, week_total = pack(loaded.values())
    return {
        "band": BAND,
        "unit": "BTC",
        "source": "binance-spot",
        "tz": "UTC",
        "t": t,
        "stale": t is None or now * 1000 - t > 600_000,
        "day": {"from": day_start_ms(days[-1]), "to": t, "total": day_total, "bands": day_bands},
        "week": {
            "from": day_start_ms(days[0]),
            "to": t,
            "days": days,
            "missing": [day for day in days[:-1] if not loaded[day]["complete"]] + ([] if today["seconds"] else [days[-1]]),
            "approx": [day for day in days if loaded[day]["seconds"] and not loaded[day]["exact"]],
            "total": week_total,
            "bands": week_bands,
        },
    }


def summary(_args):
    files = sorted(DATA.glob("vp-*.json"))
    if not files:
        sys.exit(f"nenhum dia em {DATA}")
    for f in files:
        d = load_day(f.name[3:13])
        last = datetime.fromtimestamp(d["last_open_ms"] / 1000, timezone.utc).strftime("%H:%M:%S")
        bands = d["bands"]
        print(f"{d['day']}: {'fechado' if d['complete'] else 'em andamento'}, {'exato' if d['exact'] else 'aproximado'}, {d['source']}, {d['seconds']} s com candle, até {last} UTC, "
              f"{sum(bands.values()):.1f} BTC em {len(bands)} faixas ({min(bands, default=0)} a {max(bands, default=0) + BAND})")
    state = load_state()
    if state.get("not_before", 0) > time.time():
        print(f"API em pausa até {datetime.fromtimestamp(state['not_before']).strftime('%H:%M:%S')} ({state.get('failures', 0)} falha(s) seguidas)")
    print(f"total em disco: {sum(f.stat().st_size for f in files) / 1e6:.2f} MB")


def verify(args):
    """Confere a regra contra os negócios individuais de um dia (arquivos públicos; não usa a API)."""
    day = args.day
    exact, by_rule, at_close = {}, {}, {}
    rows = archive_rows("aggTrades", f"{SYMBOL}-aggTrades-{day}")
    for r in rows or sys.exit("arquivo de negócios não publicado para esse dia"):
        band = int(float(r[1]) // BAND) * BAND
        exact[band] = exact.get(band, 0.0) + float(r[2])
    seconds = crossing = 0
    vol_crossing = 0.0
    for k in archive_rows("klines", f"1s/{SYMBOL}-1s-{day}"):
        low, high, close, vol = float(k[3]), float(k[2]), float(k[4]), float(k[5])
        spread(by_rule, low, high, vol)
        band = int(close // BAND) * BAND
        at_close[band] = at_close.get(band, 0.0) + vol
        seconds += 1
        if int(low // BAND) != int(high // BAND):
            crossing += 1
            vol_crossing += vol
    total = sum(exact.values())

    def report(name, got):
        diff = {b: got.get(b, 0.0) - exact.get(b, 0.0) for b in set(got) | set(exact)}
        worst = max(diff, key=lambda b: abs(diff[b]))
        misplaced = sum(abs(v) for v in diff.values()) / 2
        print(f"  {name}: volume fora do lugar {misplaced:.1f} BTC ({misplaced / total * 100:.2f}% do dia); "
              f"pior faixa {worst}: {diff[worst]:+.1f} BTC sobre {exact.get(worst, 0.0):.1f} reais")

    print(f"{day}: {total:.1f} BTC nos negócios, {sum(by_rule.values()):.1f} BTC nos candles, {len(exact)} faixas de {BAND} USDT")
    print(f"  candles de 1 s que cruzam mais de uma faixa: {crossing} de {seconds} ({crossing / seconds * 100:.1f}%), com {vol_crossing / total * 100:.1f}% do volume")
    report("regra adotada (espalhar entre mínima e máxima)", by_rule)
    report("comparação: tudo na faixa do fechamento", at_close)
    top = sorted(exact, key=exact.get, reverse=True)[:5]
    print("  5 faixas de maior volume real (faixa: real / pela regra): " + "; ".join(f"{b}: {exact[b]:.0f} / {by_rule.get(b, 0):.0f}" for b in top))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--data-dir", help="outra pasta de cache (para testar)")
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="mantém o cache em dia")
    r.add_argument("--once", action="store_true")
    r.add_argument("--quiet", action="store_true")
    r.set_defaults(fn=run)
    sub.add_parser("summary", help="o que há no cache").set_defaults(fn=summary)
    v = sub.add_parser("verify", help="confere a regra de repartição contra os negócios de um dia")
    v.add_argument("--day", required=True)
    v.set_defaults(fn=verify)
    args = p.parse_args()
    if args.data_dir:
        global DATA
        DATA = Path(args.data_dir)
    args.fn(args)


if __name__ == "__main__":
    main()
