#!/usr/bin/env python3
"""Grava o livro de ofertas BTCUSDT spot da Binance, em faixas de preço absoluto.

Só leitura: endpoints públicos, sem chave, sem dependência fora do Python.
Não contém regra de zona nem cálculo nenhum: só grava.

  python3 harness/tools/orderbook/book.py record            # roda até ser interrompido
  python3 harness/tools/orderbook/book.py record --minutes 5
  python3 harness/tools/orderbook/book.py summary
  python3 harness/tools/orderbook/book.py serve              # JSON em http://127.0.0.1:8766 para o gráfico

"serve" lê só os arquivos gravados: não fala com a Binance.

Como funciona: uma foto do livro por REST (5000 níveis por lado) e, por cima
dela, o fluxo de diferenças do WebSocket, conferido pelo número de sequência
(procedimento oficial da Binance para livro local). A cada janela grava, por
faixa de preço, a quantidade no fim da janela e a mínima e a máxima dentro
dela: é isso que permite dizer se uma parede ficou ou sumiu.

Formato do CSV (harness/tools/orderbook/data/, um por dia UTC, fora do git;
dias anteriores são compactados em .gz). O primeiro campo diz o tipo da linha:
  T,ms,key|delta,update_id,melhor_compra,melhor_venda,completo_de,completo_ate
      abre uma janela. "key" traz todas as faixas; "delta" só as que mudaram
      (as outras continuam valendo: fim = mín = máx = fim anterior).
      O livro só é completo entre completo_de e completo_ate; fora disso nada é gravado.
  B,faixa,fim,min,max     compras (bids); faixa = preço inicial da faixa, em USDT
  A,faixa,fim,min,max     vendas (asks); quantidades em BTC
  S,ms,update_id,de,ate,peso_usado   foto tirada
  C,ms,iguais,mudaram_depois,divergentes,total
      conferência contra uma foto nova de 1000 níveis por lado, feita quando o fluxo passa da foto.
      "divergentes" tem que ser 0: é nível diferente sem nenhum evento posterior que explique.
  H,ms,motivo             buraco: daqui até a próxima linha T key o livro não foi acompanhado
"""
import argparse
import base64
import collections
import gzip
import json
import os
import socket
import ssl
import statistics
import struct
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data"
SYMBOL = "BTCUSDT"
REST = "https://data-api.binance.vision"
WS_HOST = "data-stream.binance.vision"
WS_PATH = f"/ws/{SYMBOL.lower()}@depth"  # diferenças a cada 1 s

BAND = 10  # largura da faixa, em USDT (preço absoluto)
WINDOW_S = 10  # uma linha T a cada janela
KEY_EVERY = 60  # uma janela "key" a cada tantas janelas
SNAPSHOT_LIMIT = 5000
SNAPSHOT_WEIGHT = 250

# Orçamento. O limite da Binance é 6000 de peso por minuto, por IP, somando tudo
# que sai desta máquina (gráfico, harness/tools/oracle-gap, este gravador).
# Antes de cada foto uma consulta barata lê o peso que a própria Binance já
# contou para o IP neste minuto; a foto só sai se couber no teto abaixo.
IP_WEIGHT_CEILING = 1500  # um quarto do limite oficial
MAX_SNAPSHOTS_PER_HOUR = 6
SNAPSHOT_MIN_GAP_S = 120
BACKOFF_BASE_S = 60  # espera depois de foto que falhou ou não serviu: 1, 2, 4... min
BACKOFF_MAX_S = 1800
RECONNECT_BASE_S = 2
RECONNECT_MAX_S = 120
SILENT_S = 20  # sem mensagem por tanto tempo = conexão morta
CHECK_EVERY_S = 3600  # conferência do livro local contra a Binance, gravada no arquivo (peso 50)
EDGE_REFRESH = 0.005  # preço a menos de 0,5% da borda do trecho completo: pede foto nova


def now_ms():
    return int(time.time() * 1000)


def units(s, scale):
    """Texto decimal -> inteiro (sem ponto flutuante). scale = casas decimais."""
    whole, _, frac = s.partition(".")
    return int(whole) * 10**scale + int((frac + "0" * scale)[:scale])


def qty_text(q):  # q em 1e-8 BTC
    return f"{q // 10**8}.{q % 10**8:08d}".rstrip("0").rstrip(".")


# ---------------------------------------------------------------- WebSocket mínimo
class WebSocket:
    def __init__(self, host, path):
        raw = socket.create_connection((host, 443), timeout=15)
        self.sock = ssl.create_default_context().wrap_socket(raw, server_hostname=host)
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall(
            f"GET {path} HTTP/1.1\r\nHost: {host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\nUser-Agent: orderbook-recorder/1\r\n\r\n".encode()
        )
        self.buf = b""
        while b"\r\n\r\n" not in self.buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise ConnectionError("conexão fechada no handshake")
            self.buf += chunk
        head, self.buf = self.buf.split(b"\r\n\r\n", 1)
        if b" 101 " not in head.split(b"\r\n", 1)[0]:
            raise ConnectionError(head.split(b"\r\n", 1)[0].decode(errors="replace"))
        self.parts = []

    def _send(self, opcode, payload=b""):
        mask = os.urandom(4)
        n = len(payload)
        head = bytes([0x80 | opcode]) + (bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + struct.pack(">H", n))
        self.sock.sendall(head + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(payload)))

    def _frame(self):
        """Um quadro completo do buffer, ou None se ainda falta dado."""
        b = self.buf
        if len(b) < 2:
            return None
        n, pos = b[1] & 0x7F, 2
        if n == 126:
            if len(b) < 4:
                return None
            n, pos = struct.unpack(">H", b[2:4])[0], 4
        elif n == 127:
            if len(b) < 10:
                return None
            n, pos = struct.unpack(">Q", b[2:10])[0], 10
        if len(b) < pos + n:
            return None
        self.buf = b[pos + n :]
        return b[0] & 0x80, b[0] & 0x0F, b[pos : pos + n]

    def messages(self, timeout):
        """Mensagens de texto prontas; espera no máximo `timeout` por dado novo."""
        out = []
        self.sock.settimeout(timeout)
        try:
            chunk = self.sock.recv(1 << 16)
            if not chunk:
                raise ConnectionError("conexão fechada pelo servidor")
            self.buf += chunk
        except (socket.timeout, ssl.SSLWantReadError):
            pass
        while (f := self._frame()) is not None:
            fin, opcode, payload = f
            if opcode == 9:
                self._send(10, payload)
            elif opcode == 8:
                raise ConnectionError("servidor encerrou a conexão")
            elif opcode in (0, 1):
                self.parts.append(payload)
                if fin:
                    out.append(b"".join(self.parts).decode())
                    self.parts = []
        return out

    def close(self):
        try:
            self.sock.close()
        except OSError:
            pass


# ---------------------------------------------------------------- REST com orçamento
class Paused(Exception):
    def __init__(self, seconds, why):
        super().__init__(why)
        self.seconds = seconds


def rest(path):
    req = urllib.request.Request(REST + path, headers={"User-Agent": "orderbook-recorder/1"})
    try:
        with urllib.request.urlopen(req, timeout=20) as res:
            return json.load(res), int(res.headers.get("x-mbx-used-weight-1m") or 0)
    except urllib.error.HTTPError as e:
        if e.code in (418, 429, 403):
            retry = int(e.headers.get("Retry-After") or 0)
            raise Paused(max(retry, 600 if e.code != 429 else 120), f"http {e.code}") from None
        raise


class Budget:
    """Decide quando uma foto pode sair. Não faz rajada: teto por hora, intervalo mínimo e espera crescente."""

    def __init__(self):
        self.taken = collections.deque()
        self.not_before = 0.0
        self.failures = 0

    def wait_reason(self):
        t = time.time()
        while self.taken and t - self.taken[0] > 3600:
            self.taken.popleft()
        if t < self.not_before:
            return f"espera até {datetime.fromtimestamp(self.not_before).strftime('%H:%M:%S')}"
        if len(self.taken) >= MAX_SNAPSHOTS_PER_HOUR:
            return "teto de fotos por hora"
        if self.taken and t - self.taken[-1] < SNAPSHOT_MIN_GAP_S:
            return "intervalo mínimo entre fotos"
        return None

    def failed(self, seconds=None):
        self.failures += 1
        self.not_before = time.time() + (seconds or min(BACKOFF_MAX_S, BACKOFF_BASE_S * 2 ** (self.failures - 1)))

    def snapshot(self):
        """Foto do livro, ou levanta Paused se não cabe no orçamento agora."""
        _, used = rest("/api/v3/time")  # peso 1: lê quanto o IP já gastou neste minuto
        if used + SNAPSHOT_WEIGHT > IP_WEIGHT_CEILING:
            raise Paused(60, f"IP já usou {used} de peso neste minuto")
        self.taken.append(time.time())
        return rest(f"/api/v3/depth?symbol={SYMBOL}&limit={SNAPSHOT_LIMIT}")


# ---------------------------------------------------------------- livro local
class Book:
    def __init__(self):
        self.side = {"B": {}, "A": {}}  # preço (centavos) -> quantidade (1e-8 BTC)
        self.update_id = None
        self.lo = self.hi = None  # trecho de preço em que o livro é completo (centavos)
        self.bands = {"B": collections.Counter(), "A": collections.Counter()}
        # Depois de uma foto de renovação: (update_id da foto, de, até). Evento mais velho que a foto
        # só vale FORA do alcance dela (dentro, a foto é mais nova); fora, ele é a única notícia.
        self.floor = None

    def _set(self, s, price, qty):
        old = self.side[s].pop(price, 0)
        if qty:
            self.side[s][price] = qty
        band = price // (BAND * 100) * BAND
        self.bands[s][band] += qty - old
        return s, band

    def apply_event(self, ev, touched):
        stale = self.floor if self.floor and ev["u"] <= self.floor[0] else None
        if not stale and self.floor and ev["U"] > self.floor[0]:
            self.floor = None  # o fluxo já passou da foto
        for s, key in (("B", "b"), ("A", "a")):
            for p, q in ev[key]:
                price = units(p, 2)
                if stale and stale[1] <= price <= stale[2]:
                    continue
                touched.add(self._set(s, price, units(q, 8)))
        self.update_id = max(self.update_id or 0, ev["u"])

    def load_snapshot(self, snap, touched, keep_range):
        """Põe a foto por cima do livro. Dentro do trecho da foto, ela manda."""
        bids = [(units(p, 2), units(q, 8)) for p, q in snap["bids"]]
        asks = [(units(p, 2), units(q, 8)) for p, q in snap["asks"]]
        lo, hi = bids[-1][0], asks[-1][0]
        for s, rows in (("B", bids), ("A", asks)):
            for price in [p for p in self.side[s] if lo <= p <= hi]:
                touched.add(self._set(s, price, 0))
            for price, qty in rows:
                touched.add(self._set(s, price, qty))
        if keep_range and self.lo is not None and lo <= self.hi and self.lo <= hi:
            self.lo, self.hi = min(self.lo, lo), max(self.hi, hi)  # fluxo sem buraco: o trecho antigo continua completo
        else:
            if not keep_range:
                for s in "BA":  # o que estava fora da foto não foi acompanhado: descarta
                    for price in [p for p in self.side[s] if not lo <= p <= hi]:
                        self._set(s, price, 0)
            self.lo, self.hi = lo, hi
        if keep_range:
            # O livro continua na posição do fluxo: os eventos que ainda vão chegar com número
            # menor que o da foto precisam ser aplicados fora do alcance dela.
            self.floor = (snap["lastUpdateId"], lo, hi)
        else:
            self.floor = None
            self.update_id = snap["lastUpdateId"]
        return lo, hi

    def refresh(self, snap, recent, touched):
        """Foto nova por cima de um livro em dia. `recent` = eventos já aplicados, em ordem."""
        lo, hi = self.load_snapshot(snap, touched, keep_range=True)
        for ev in recent:  # o que veio depois da foto foi coberto por ela dentro do alcance: reaplica
            if ev["u"] > snap["lastUpdateId"]:
                self.apply_event(ev, touched)
        return lo, hi

    def best(self):
        return max(self.side["B"], default=0), min(self.side["A"], default=0)


def check_compare(book, chk, touched):
    """Compara o livro local com a foto de conferência, depois de o fluxo passar dela.

    Devolve (iguais, mudaram depois, errados, fantasmas). Errado = nível da foto com outra quantidade
    no livro local; fantasma = nível que o livro local tem, dentro do alcance de preço da foto, e a
    foto não traz. Nos dois casos nenhum evento posterior mexeu no nível, então a foto é a verdade:
    o livro local é consertado na hora, sem pedido novo.
    """
    same = later = 0
    seen, fix = set(), []
    for s, price, q in chk["levels"]:
        seen.add((s, price))
        if book.side[s].get(price, 0) == q:
            same += 1
        elif (s, price) in chk["later"]:
            later += 1
        else:
            fix.append((s, price, q))
    wrong = len(fix)
    bids = [p for s, p, _ in chk["levels"] if s == "B"]
    asks = [p for s, p, _ in chk["levels"] if s == "A"]
    for s, inside in (("B", bids and (lambda p: p >= min(bids))), ("A", asks and (lambda p: p <= max(asks)))):
        if not inside:
            continue
        for price in book.side[s]:
            if inside(price) and (s, price) not in seen and (s, price) not in chk["later"]:
                fix.append((s, price, 0))
    for s, price, q in fix:
        touched.add(book._set(s, price, q))
    return same, later, wrong, len(fix) - wrong


class Writer:
    def __init__(self):
        DATA.mkdir(parents=True, exist_ok=True)
        self.day = None
        self.f = None

    def line(self, text):
        day = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if day != self.day:
            if self.f:
                self.f.close()
            for old in DATA.glob("book-*.csv"):  # compacta os dias que já fecharam
                if old.name != f"book-{day}.csv":
                    with old.open("rb") as src, gzip.open(str(old) + ".gz", "wb") as dst:
                        dst.writelines(src)
                    old.unlink()
            self.day, self.f = day, (DATA / f"book-{day}.csv").open("a")
        self.f.write(text + "\n")

    def flush(self):
        if self.f:
            self.f.flush()


def record(args):
    out, budget, book = Writer(), Budget(), Book()
    end = time.time() + args.minutes * 60 if args.minutes else None
    ws, ws_fail, ws_retry_at = None, 0, 0.0
    pending = collections.deque()  # eventos ainda não aplicados (à espera de foto)
    recent = collections.deque(maxlen=120)  # últimos eventos aplicados, para reaplicar sobre uma foto de renovação
    synced, hole_open, last_msg = False, False, 0.0
    window, windows_since_key, need_key = None, 0, True
    next_check = end - 20 if end and args.check else time.time() + 300
    chk = None  # conferência em andamento
    stats = {}  # (lado, faixa) -> [min, max] na janela
    touched = set()
    last_written = {}  # (lado, faixa) -> quantidade no fim da última janela gravada
    seen_range = None  # (primeira, última) faixa do trecho completo na última janela gravada

    def say(text):
        if not args.quiet:
            print(datetime.now().strftime("%H:%M:%S"), text, flush=True)

    def hole(reason):
        nonlocal synced, hole_open, need_key, chk, seen_range
        chk, seen_range = None, None
        if not hole_open:
            out.line(f"H,{now_ms()},{reason}")
            out.flush()
            say(f"buraco: {reason}")
        synced, hole_open, need_key = False, True, True
        stats.clear()
        touched.clear()
        last_written.clear()  # depois de um buraco não se sabe o que havia antes

    def take_snapshot(refresh):
        """Tenta uma foto. Devolve True se o livro ficou em dia."""
        nonlocal synced, hole_open
        why = budget.wait_reason()
        if why:
            return False
        try:
            snap, used = budget.snapshot()
        except Paused as p:
            budget.failed(p.seconds)
            say(f"foto adiada: {p}")
            return False
        except Exception as e:  # noqa: BLE001 - rede: tenta de novo mais tarde, com espera crescente
            budget.failed()
            say(f"foto falhou: {type(e).__name__}")
            return False
        last_id = snap["lastUpdateId"]
        replay = list(recent) if refresh else list(pending)
        if not replay or last_id + 1 < replay[0]["U"]:
            budget.failed()  # foto mais velha que o fluxo guardado: não serve
            say("foto mais velha que o fluxo; nova tentativa mais tarde")
            return False
        if refresh:
            lo, hi = book.refresh(snap, replay, touched)
            replay = []
        else:
            lo, hi = book.load_snapshot(snap, touched, keep_range=False)
        for ev in replay:
            if ev["u"] <= book.update_id:
                continue
            if ev["U"] > book.update_id + 1:
                budget.failed()
                hole("sequência quebrada ao aplicar a foto")
                return False
            book.apply_event(ev, touched)  # o primeiro evento pode começar antes da foto: as quantidades são absolutas
            if not refresh:
                recent.append(ev)
        pending.clear()
        budget.failures = 0
        out.line(f"S,{now_ms()},{last_id},{lo / 100:.2f},{hi / 100:.2f},{used}")
        say(f"foto ok: completo de {book.lo / 100:.2f} a {book.hi / 100:.2f}")
        synced, hole_open = True, False
        return True

    def check_start():
        """Tira uma foto pequena para conferir o livro local. A comparação sai quando o fluxo passar dela."""
        nonlocal chk
        snap, _ = rest(f"/api/v3/depth?symbol={SYMBOL}&limit=1000")
        levels = [(s, units(p, 2), units(q, 8)) for s, key in (("B", "bids"), ("A", "asks")) for p, q in snap[key]]
        chk = {"id": snap["lastUpdateId"], "levels": levels, "later": set()}

    def check_finish():
        """Nível igual; nível que mudou depois da foto (esperado); nível divergente (erro do livro local, consertado)."""
        nonlocal chk
        same, later, wrong, ghosts = check_compare(book, chk, touched)
        n = len(chk["levels"]) + ghosts
        out.line(f"C,{now_ms()},{same},{later},{wrong + ghosts},{n},{ghosts}")
        say(f"conferência: {n} níveis, {same} iguais, {later} mudaram depois da foto, {wrong} errados e {ghosts} fantasmas (consertados)")
        chk = None

    def close_window(ts_ms):
        nonlocal windows_since_key, need_key, seen_range
        bid, ask = book.best()
        new_day = out.day != datetime.now(timezone.utc).strftime("%Y-%m-%d")  # cada arquivo começa com uma janela completa
        key = need_key or windows_since_key >= KEY_EVERY or new_day
        lo_band, hi_band = -(-book.lo // (BAND * 100)) * BAND, book.hi // (BAND * 100) * BAND - BAND
        rows = []
        if key:
            cells = {(s, b) for s in "BA" for b, q in book.bands[s].items() if q} | set(last_written)
        else:
            cells = touched | set(stats)
        for s, band in sorted(cells):
            if not lo_band <= band <= hi_band:
                last_written.pop((s, band), None)
                continue
            q = book.bands[s][band]
            # Sem valor anterior gravado: era zero se a faixa já estava no trecho completo; se ela só
            # passou a ser vista agora (livro recém-montado ou foto de renovação), não há "antes".
            known = seen_range and seen_range[0] <= band <= seen_range[1]
            prev = last_written.get((s, band), 0 if known else q)
            mn, mx = stats.get((s, band), (q, q))
            mn, mx = min(mn, q, prev), max(mx, q, prev)
            if not key and q == prev == mn == mx:
                continue
            if key and not q and not mx:
                last_written.pop((s, band), None)
                continue
            rows.append(f"{s},{band},{qty_text(q)},{qty_text(mn)},{qty_text(mx)}")
            last_written[(s, band)] = q
        out.line(f"T,{ts_ms},{'key' if key else 'delta'},{book.update_id},{bid / 100:.2f},{ask / 100:.2f},{book.lo / 100:.2f},{book.hi / 100:.2f}")
        for r in rows:
            out.line(r)
        out.flush()
        windows_since_key, need_key = (0, False) if key else (windows_since_key + 1, False)
        seen_range = (lo_band, hi_band)
        stats.clear()
        touched.clear()

    def note_touched():
        for cell in touched:
            q = book.bands[cell[0]][cell[1]]
            m = stats.get(cell)
            stats[cell] = (min(m[0], q), max(m[1], q)) if m else (q, q)

    try:
        while not end or time.time() < end:
            # conexão
            if ws is None:
                if time.time() < ws_retry_at:
                    time.sleep(min(1.0, ws_retry_at - time.time()))
                    continue
                try:
                    ws = WebSocket(WS_HOST, WS_PATH)
                    last_msg = time.time()
                    pending.clear()
                    recent.clear()
                    say("fluxo conectado")
                except Exception as e:  # noqa: BLE001
                    ws_fail += 1
                    ws_retry_at = time.time() + min(RECONNECT_MAX_S, RECONNECT_BASE_S * 2 ** (ws_fail - 1))
                    hole(f"sem conexão ({type(e).__name__})")
                    continue
            try:
                msgs = ws.messages(1.0)
            except Exception as e:  # noqa: BLE001
                msgs = None
                reason = f"fluxo caiu ({type(e).__name__})"
            if msgs is None or time.time() - last_msg > SILENT_S and not msgs:
                # Cobre também o Mac que dormiu: ao acordar o fluxo está mudo ou quebrado e recomeça do agora.
                ws.close()
                ws = None
                ws_fail += 1
                ws_retry_at = time.time() + min(RECONNECT_MAX_S, RECONNECT_BASE_S * 2 ** (ws_fail - 1))
                hole(reason if msgs is None else "fluxo mudo")
                continue
            for m in msgs:
                last_msg = time.time()
                ev = json.loads(m)
                if ev.get("e") != "depthUpdate":
                    continue
                if not synced:
                    pending.append(ev)
                    if len(pending) > 600:
                        pending.popleft()
                    continue
                if ev["u"] <= book.update_id:
                    continue
                if ev["U"] > book.update_id + 1:
                    hole("evento perdido no fluxo")
                    pending.append(ev)
                    continue
                book.apply_event(ev, touched)
                recent.append(ev)
                ws_fail = 0
                if chk and ev["u"] > chk["id"]:
                    chk["later"].update((s, units(p, 2)) for s, key in (("B", "b"), ("A", "a")) for p, _ in ev[key])
            if chk and synced and book.update_id >= chk["id"]:
                check_finish()
            if not synced:
                if len(pending) >= 2:
                    take_snapshot(refresh=False)
                window = None
                continue
            note_touched()
            # preço perto da borda do trecho completo: renova a foto (se o orçamento deixar), sem abrir buraco
            bid, ask = book.best()
            if bid and (bid < book.lo * (1 + EDGE_REFRESH) or ask > book.hi * (1 - EDGE_REFRESH)):
                if take_snapshot(refresh=True):
                    note_touched()
                if not synced:
                    continue
            if time.time() >= next_check:
                next_check = time.time() + CHECK_EVERY_S
                if time.time() >= budget.not_before:  # não confere enquanto a Binance pediu pausa
                    try:
                        check_start()
                    except Paused as p:
                        budget.failed(p.seconds)
                    except Exception:  # noqa: BLE001 - sem rede: fica para a próxima hora
                        pass
            w = int(time.time()) // WINDOW_S
            if window is None:
                window = w
            elif w != window:
                close_window(w * WINDOW_S * 1000)
                window = w
    except KeyboardInterrupt:
        pass
    finally:
        if synced:
            out.line(f"H,{now_ms()},gravador parado")
        out.flush()
        if ws:
            ws.close()


# ---------------------------------------------------------------- resumo
def open_day(path):
    return gzip.open(path, "rt") if path.suffix == ".gz" else path.open()


def summary(_args):
    files = sorted(DATA.glob("book-*.csv*"))
    if not files:
        sys.exit(f"nenhum arquivo em {DATA}")
    print(f"faixa de {BAND} USDT, janela de {WINDOW_S} s; quantidades em BTC")
    total = 0
    for path in files:
        t, snaps, reasons, bands, cover, n_key = [], 0, collections.Counter(), 0, [], 0
        hole_at, holes, checks, ghosts = None, [], [], 0
        with open_day(path) as f:
            for line in f:
                p = line.rstrip("\n").split(",")
                if p[0] == "T":
                    ts = int(p[1]) / 1000
                    if hole_at is not None:
                        holes.append((hole_at, ts - hole_at))
                        hole_at = None
                    elif t and ts - t[-1] > 3 * WINDOW_S:
                        holes.append((t[-1], ts - t[-1]))  # buraco sem marca (processo morto, Mac dormindo)
                        reasons["sem marca"] += 1
                    t.append(ts)
                    n_key += p[2] == "key"
                    mid = (float(p[4]) + float(p[5])) / 2
                    cover.append(((mid - float(p[6])) / mid * 100, (float(p[7]) - mid) / mid * 100))
                elif p[0] in "BA":
                    bands += 1
                elif p[0] == "S":
                    snaps += 1
                elif p[0] == "C":
                    checks.append(int(p[4]))
                    ghosts += int(p[6]) if len(p) > 6 else 0
                elif p[0] == "H":
                    reasons[p[2]] += 1
                    if hole_at is None:
                        hole_at = t[-1] if t else int(p[1]) / 1000
        size = path.stat().st_size
        total += size
        day = path.name[5:15]
        if not t:
            print(f"{day}: sem janelas gravadas ({size / 1e6:.2f} MB)")
            continue
        span = t[-1] - t[0] + WINDOW_S
        fmt = lambda x: datetime.fromtimestamp(x, timezone.utc).strftime("%H:%M:%S")  # noqa: E731
        print(f"\n{day}: {fmt(t[0])} a {fmt(t[-1])} UTC, {len(t)} janelas ({n_key} completas), {bands} linhas de faixa, {snaps} fotos")
        packed = " compactado" if path.suffix == ".gz" else ""
        print(f"  tamanho: {size / 1e6:.2f} MB{packed}; no ritmo deste arquivo, {size / span * 86400 / 1e6:.0f} MB por dia{packed}")
        print(f"  trecho completo em volta do preço: mediana {statistics.median(c[0] for c in cover):.2f}% abaixo e {statistics.median(c[1] for c in cover):.2f}% acima")
        if holes:
            worst = max(holes, key=lambda h: h[1])
            print(f"  buracos: {len(holes)}, somando {sum(h[1] for h in holes) / 60:.1f} min; maior {worst[1]:.0f} s a partir de {fmt(worst[0])}")
        else:
            print("  buracos: nenhum")
        if checks:
            print(f"  conferências contra a Binance: {len(checks)}; com nível divergente: {sum(1 for c in checks if c)} (pior caso: {max(checks)} níveis; fantasmas: {ghosts})")
        if reasons:
            print("  motivos registrados: " + "; ".join(f"{k} ({v})" for k, v in reasons.items()))
    print(f"\ntotal em disco: {total / 1e6:.2f} MB em {len(files)} arquivo(s)")


# ---------------------------------------------------------------- servir ao gráfico (só leitura dos arquivos)
INTERVALS = {"5m": 300_000, "1h": 3_600_000}
KEEP_COLUMNS = 520  # colunas guardadas por intervalo (o gráfico pede até 500)
NOW_MAX_AGE_S = 30
# Totais perto do preço: quantidade parada até NEAR_PCT % de cada lado do preço do momento.
# O gravador renova a foto quando o preço chega a 0,5% da borda do trecho completo (EDGE_REFRESH),
# então 0,4% é a maior distância redonda que cabe por construção. Janela em que não couber fica fora.
NEAR_PCT = 0.4


def near_totals(state, bid, ask, lo, hi):
    """(compra, venda) em 1e-8 BTC até NEAR_PCT % do preço médio; None se a distância não cabe no trecho completo.

    Preços em centavos. Conta a faixa inteira: de compra, as que começam em ou acima do limite de
    baixo; de venda, as que terminam em ou abaixo do limite de cima.
    """
    if not bid or not ask:
        return None
    mid = (bid + ask) / 2
    low, high = mid * (1 - NEAR_PCT / 100), mid * (1 + NEAR_PCT / 100)
    if low < lo or high > hi:
        return None
    step = BAND * 100
    first, last = -int(-low // step) * BAND, int(high // step) * BAND - BAND
    here = int(mid // step) * BAND
    bids = sum(state.get(("B", b), 0) for b in range(first, here + BAND, BAND))
    asks = sum(state.get(("A", b), 0) for b in range(here, last + BAND, BAND))
    return bids, asks


class Agg:
    """Colunas de um intervalo de candle: por faixa, a média do "fim" das janelas gravadas dentro do candle."""

    def __init__(self, interval_ms):
        self.interval = interval_ms
        self.done = collections.OrderedDict()  # abertura do candle -> coluna pronta
        self.t = None  # candle em andamento
        self.n = 0
        self.acc, self.since = {}, {}
        self.lo = self.hi = None
        self.near = [0, 0, 0]  # janelas em que a distância coube, soma de compra, soma de venda
        self.skip_before = 0  # candle que começou antes do primeiro arquivo lido viria pela metade: não entra

    def _column(self, state, closed):
        out = {"B": [], "A": []}
        lo, hi = self.lo, self.hi
        for cell in set(self.acc) | set(state):
            band = cell[1]
            if band * 100 < lo or (band + BAND) * 100 > hi:
                continue
            total = self.acc.get(cell, 0) + state.get(cell, 0) * (self.n - self.since.get(cell, 0))
            if total > 0:
                out[cell[0]].append([band, round(total / self.n / 1e8, 5)])
        k, nb, na = self.near
        return {
            "t": self.t,
            "closed": closed,
            "near": {"pct": NEAR_PCT, "coverage": round(min(1.0, k * WINDOW_S * 1000 / self.interval), 4),
                     "bids": round(nb / k / 1e8, 5), "asks": round(na / k / 1e8, 5)} if k else None,
            "lo": lo / 100,
            "hi": hi / 100,
            "coverage": round(min(1.0, self.n * WINDOW_S * 1000 / self.interval), 4),
            "bids": sorted(out["B"]),
            "asks": sorted(out["A"]),
        }

    def _close(self, state):
        if self.t is not None and self.n and self.t >= self.skip_before:
            self.done[self.t] = self._column(state, True)
            while len(self.done) > KEEP_COLUMNS:
                self.done.popitem(last=False)
        self.n, self.acc, self.since, self.lo, self.hi = 0, {}, {}, None, None
        self.near = [0, 0, 0]

    def before_window(self, ts_ms, state, changed):
        """Chamado antes de `state` receber as mudanças da janela. changed = células que vão mudar."""
        t = (ts_ms - 1) // self.interval * self.interval
        if t != self.t:
            self._close(state)
            self.t = t
        for cell in changed:
            old = state.get(cell, 0)
            if old:
                self.acc[cell] = self.acc.get(cell, 0) + old * (self.n - self.since.get(cell, 0))
            self.since[cell] = self.n

    def after_window(self, lo, hi, near):
        self.n += 1
        if near:
            self.near = [self.near[0] + 1, self.near[1] + near[0], self.near[2] + near[1]]
        self.lo = lo if self.lo is None else max(self.lo, lo)
        self.hi = hi if self.hi is None else min(self.hi, hi)

    def columns(self, state, t_from, t_to):
        cols = [c for t, c in self.done.items() if t_from <= t <= t_to]
        if self.t is not None and self.n and self.t >= self.skip_before and t_from <= self.t <= t_to:
            cols.append(self._column(state, False))
        return cols[-500:]


class Follower:
    """Acompanha os arquivos gravados, do mais antigo ao atual, sem reler o que já leu."""

    def __init__(self, data_dir):
        self.dir = Path(data_dir)
        self.aggs = {name: Agg(ms) for name, ms in INTERVALS.items()}
        self.state = {}  # (lado, faixa) -> quantidade (1e-8 BTC) no fim da última janela
        self.valid = False  # False = em buraco: o estado não vale até a próxima janela completa
        self.last = None  # (ms, completo_de, completo_ate) da última janela
        self.day, self.offset = None, 0
        self.head, self.rows = None, []

    def _days(self):
        return sorted({f.name[5:15] for f in self.dir.glob("book-*.csv*")})

    def _read_new(self, day):
        """Linhas completas ainda não lidas do arquivo do dia (o .csv, ou o .gz depois de compactado)."""
        path = self.dir / f"book-{day}.csv"
        if path.exists():
            with path.open("rb") as f:
                f.seek(self.offset)
                data = f.read()
        elif (self.dir / f"book-{day}.csv.gz").exists():
            with gzip.open(self.dir / f"book-{day}.csv.gz", "rb") as f:
                f.seek(self.offset)
                data = f.read()
        else:
            return []
        end = data.rfind(b"\n") + 1
        self.offset += end
        return data[:end].decode().splitlines()

    def _finish_window(self):
        if self.head is None:
            return
        p, rows = self.head, self.rows
        self.head, self.rows = None, []
        ts, key = int(p[1]), p[2] == "key"
        lo, hi = units(p[6], 2), units(p[7], 2)
        if not key and not self.valid:
            return  # mudanças sem base: espera a próxima janela completa
        new = {(r[0], int(r[1])): units(r[2], 8) for r in rows}
        if key:
            # Vale também depois de um buraco: self.state é o que as janelas já contadas do candle
            # tinham, e a conta delas precisa fechar com esses valores antes de o livro novo entrar.
            changed = {c: new.get(c, 0) for c in set(self.state) | set(new)}
        else:
            changed = new
        for agg in self.aggs.values():
            agg.before_window(ts, self.state, changed)
        for cell, q in changed.items():
            if q:
                self.state[cell] = q
            else:
                self.state.pop(cell, None)
        near = near_totals(self.state, units(p[4], 2), units(p[5], 2), lo, hi)
        for agg in self.aggs.values():
            agg.after_window(lo, hi, near)
        self.valid, self.last = True, (ts, lo, hi)

    def update(self, settle_s=0.5):
        days = self._days()
        if not days:
            return
        if self.day is None:
            # só o que cabe nas colunas guardadas: 500 candles de 1 h são uns 21 dias
            first = datetime.fromtimestamp(time.time() - KEEP_COLUMNS * 3600, timezone.utc).strftime("%Y-%m-%d")
            self.day = next((d for d in days if d >= first), days[-1])
            if self.day != days[0]:
                # A leitura começa no meio da gravação: a janela das 00:00:00 fecha um candle do dia
                # anterior, que aqui sairia com uma janela só e diferente de quem leu o dia inteiro.
                start = int(datetime.strptime(self.day, "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp() * 1000)
                for agg in self.aggs.values():
                    agg.skip_before = start
        while True:
            for line in self._read_new(self.day):
                p = line.split(",")
                if p[0] in "BA":
                    if self.head is not None:
                        self.rows.append(p)
                    continue
                self._finish_window()
                if p[0] == "T":
                    self.head = p
                elif p[0] == "H":
                    self.valid = False
            later = [d for d in days if d > self.day]
            if not later:
                break
            self.day, self.offset = later[0], 0
        # A última janela não tem linha seguinte para fechá-la: vale quando o arquivo parou de crescer.
        path = self.dir / f"book-{self.day}.csv"
        if self.head is not None and (not path.exists() or time.time() - path.stat().st_mtime > settle_s):
            self._finish_window()

    def liquidity(self, interval, t_from, t_to):
        self.update()
        now = None
        if self.valid and self.last and time.time() - self.last[0] / 1000 <= NOW_MAX_AGE_S:
            ts, lo, hi = self.last
            side = {"B": [], "A": []}
            for (s, band), q in self.state.items():
                if band * 100 >= lo and (band + BAND) * 100 <= hi:
                    side[s].append([band, q / 1e8])
            now = {"t": ts, "lo": lo / 100, "hi": hi / 100, "bids": sorted(side["B"]), "asks": sorted(side["A"])}
        return {"band": BAND, "unit": "BTC", "columns": self.aggs[interval].columns(self.state, t_from, t_to), "now": now}


def serve(args):
    import threading
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
    from urllib.parse import parse_qs, urlparse

    import importlib.util

    # Perfil de volume: só lê o cache em disco que harness/tools/volume-profile/vprofile.py mantém.
    vp_file = Path(__file__).resolve().parent.parent / "volume-profile" / "vprofile.py"
    vp_spec = importlib.util.spec_from_file_location("volume_profile", vp_file)
    vp = importlib.util.module_from_spec(vp_spec)
    vp_spec.loader.exec_module(vp)

    follower, lock = Follower(DATA), threading.Lock()
    with lock:
        follower.update()

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def reply(self, code, body):
            data = json.dumps(body, separators=(",", ":")).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            # Só para esta máquina: recusa pedido que chegou com outro nome de servidor (página de fora apontando para cá).
            host = (self.headers.get("Host") or "").rsplit(":", 1)[0]
            if host not in ("127.0.0.1", "localhost"):
                return self.reply(403, {"error": "só local"})
            url = urlparse(self.path)
            if url.path == "/volume":
                with lock:
                    return self.reply(200, vp.windows(args.volume_dir))
            if url.path != "/liquidity":
                return self.reply(404, {"error": "rota desconhecida"})
            q = parse_qs(url.query)
            try:
                interval = q["interval"][0]
                t_from = int(q["from"][0])
                t_to = int(q["to"][0]) if "to" in q else 1 << 62
                if interval not in INTERVALS:
                    raise ValueError
            except (KeyError, ValueError, IndexError):
                return self.reply(400, {"error": "use /liquidity?interval=5m|1h&from=<ms>[&to=<ms>]"})
            with lock:
                body = follower.liquidity(interval, t_from, t_to)
            self.reply(200, body)

    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"servindo http://127.0.0.1:{server.server_address[1]}/liquidity (só leitura de {DATA})", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--data-dir", help="outra pasta de dados (para testar sem misturar com a gravação contínua)")
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("record", help="grava o livro até ser interrompido")
    r.add_argument("--minutes", type=float, default=0, help="para depois de N minutos (padrão: não para)")
    r.add_argument("--quiet", action="store_true")
    r.add_argument("--check", action="store_true", help="com --minutes: faz uma conferência contra a Binance 20 s antes de terminar")
    r.set_defaults(fn=record)
    sub.add_parser("summary", help="resume o que foi gravado: tamanho por dia, buracos, cobertura").set_defaults(fn=summary)
    v = sub.add_parser("serve", help="serve o que foi gravado, em JSON, só em 127.0.0.1")
    v.add_argument("--port", type=int, default=8766)
    v.add_argument("--volume-dir", help="outra pasta do cache do perfil de volume (para testar)")
    v.set_defaults(fn=serve)
    args = p.parse_args()
    if args.data_dir:
        global DATA
        DATA = Path(args.data_dir)
    args.fn(args)


if __name__ == "__main__":
    main()
