#!/usr/bin/env python3
"""A cada 5 min entrega a lista da Binance (series.py) ao gerador do mapa e o executa.

Só encanamento: não conhece o método. Escreve a lista num arquivo temporário, troca de uma vez
(quem lê nunca vê arquivo pela metade) e chama `node liqmap/gerar.ts --entrada <arquivo>` a partir
de indicators/. Se o gerador recusar (ele tem as próprias travas), a recusa vai para o log e a
próxima rodada tenta de novo. Uma execução por vez: a rodada espera o gerador terminar.

Uso: python3 feed.py [--days 2] [--once]
"""
import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import series

REPO = Path(__file__).resolve().parents[3]
EVERY_S = 300
AFTER_EDGE_S = 180  # espera o intervalo fechado chegar ao gravador (suposição até medir: series.py delay)
TIMEOUT_S = 240
NODE = "/opt/homebrew/bin/node"


def write_input(path, days, exchange="binance", data_dir=series.DATA):
    """Grava a lista e devolve quantas linhas. Troca atômica."""
    rows = series.rows(exchange, days, data_dir)
    tmp = Path(str(path) + ".tmp")
    tmp.write_text(json.dumps(rows))
    os.replace(tmp, path)
    return len(rows)


def run(days, out=print):
    path = series.DATA / "liqmap-in.json"
    n = write_input(path, days)
    try:
        res = subprocess.run([NODE, "liqmap/gerar.ts", "--entrada", str(path)], cwd=REPO / "indicators",
                             capture_output=True, text=True, timeout=TIMEOUT_S)
        lines = (res.stdout + res.stderr).strip().splitlines()
        tail = [x.strip() for x in lines if x.strip().startswith("Error")][:1] or [x.strip() for x in lines if "Error" in x][:1] or lines[-1:] or [""]
        out(f"{time.strftime('%Y-%m-%d %H:%M:%S')} linhas={n} saída={res.returncode} {tail[0][:200]}")
        return res.returncode
    except subprocess.TimeoutExpired:
        out(f"{time.strftime('%Y-%m-%d %H:%M:%S')} linhas={n} gerador passou de {TIMEOUT_S} s e foi encerrado")
        return -1


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--days", type=float, default=2)
    ap.add_argument("--once", action="store_true")
    args = ap.parse_args()
    say = lambda s: print(s, flush=True)
    while True:
        if args.once:
            sys.exit(run(args.days, say) and 1)
        t = time.time()
        time.sleep(EVERY_S - (t - AFTER_EDGE_S) % EVERY_S)  # sempre 3 min depois da virada; sem rajada depois de dormir
        run(args.days, say)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
