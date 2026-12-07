#!/usr/bin/env python3
"""Painel da Foxy: tarefas, roadmap e decisões pendentes do Cauan, espelhando o time no Maestri.

Servidor (rode de um terminal do Maestri, para herdar MAESTRI_SOCKET):
    python3 harness/board/board.py serve            # http://127.0.0.1:8765

CLI para os agentes (escreve em harness/board/state.json, versionado):
    python3 harness/board/board.py task add "título" --owner Viga [--milestone M1] [--note "..."]
    python3 harness/board/board.py task move 3 doing|review|done|todo [--note "..."]
    python3 harness/board/board.py task list
    python3 harness/board/board.py decision add "pergunta pro Cauan" --by Pavio [--context "..."] [--options "A|B"]
    python3 harness/board/board.py decision list
    python3 harness/board/board.py log "texto curto do que fez" --by Tick

Só stdlib. O roadmap e as decisões aprovadas vêm das notas do Maestri, que continuam sendo a fonte.
"""
import argparse
import fcntl
import html
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
STATE = HERE / "state.json"
LOCK = HERE / ".state.lock"
TASK_STATUSES = ["todo", "doing", "review", "done"]
DECISIONS_NOTE = "Decisões"
ROADMAP_NOTE = "Roadmap"
MAESTRO = os.environ.get("FOXY_MAESTRO", "Claude Code")


def now():
    return datetime.now().strftime("%Y-%m-%d %H:%M")


# ---------- estado ----------

@contextmanager
def locked_state():
    """Lê, entrega para edição e grava de forma atômica, com trava entre processos."""
    with open(LOCK, "w") as lf:
        fcntl.flock(lf, fcntl.LOCK_EX)
        state = load_state()
        yield state
        tmp = STATE.with_suffix(".tmp")
        tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n")
        tmp.replace(STATE)


def load_state():
    if STATE.exists():
        return json.loads(STATE.read_text())
    return {"next_id": 1, "tasks": [], "decisions": [], "log": []}


def new_id(state):
    i = state["next_id"]
    state["next_id"] = i + 1
    return i


def add_log(state, who, text):
    state["log"].insert(0, {"at": now(), "by": who, "text": text})
    del state["log"][200:]


def find(items, item_id):
    for it in items:
        if it["id"] == item_id:
            return it
    raise SystemExit(f"id {item_id} não encontrado")


# ---------- maestri ----------

MAESTRI_ENV = HERE / "maestri.env"  # escrito por `board.py bind` no terminal do Maestro


def maestri_env():
    """Sob o launchd o painel não herda o ambiente do Maestri; lê o último `bind`."""
    env = dict(os.environ)
    if not env.get("MAESTRI_SOCKET") and MAESTRI_ENV.exists():
        for line in MAESTRI_ENV.read_text().splitlines():
            k, _, v = line.partition("=")
            if k.startswith("MAESTRI_") and v:
                env[k] = v
    return env


def maestri_bin(env):
    return shutil.which("maestri") or env.get("MAESTRI_CLI") or "maestri"


def maestri(*args, timeout=15):
    env = maestri_env()
    try:
        r = subprocess.run([maestri_bin(env), *args], capture_output=True, text=True, timeout=timeout, env=env)
        return r.returncode == 0, (r.stdout or r.stderr)
    except Exception as e:  # sem Maestri, o painel continua funcionando com o JSON
        return False, str(e)


def read_note(name):
    ok, out = maestri("note", "read", name)
    if not ok:
        return None
    lines = out.splitlines()
    if lines and lines[0].startswith("[") and "lines" in lines[0]:
        lines = lines[1:]
    return "\n".join(re.sub(r"^\s*\d+\t", "", l) for l in lines)


def append_to_note(name, line):
    text = read_note(name)
    if text is None:
        return False
    last = next((l for l in reversed(text.splitlines()) if l.strip()), None)
    if last is None:
        return maestri("note", "write", name, line)[0]
    return maestri("note", "edit", name, last, last + "\n" + line)[0]


AGENT_RE = re.compile(r'^\s*- name: "([^"]+)", role: "([^"]+)"')


def list_agents():
    ok, out = maestri("list")
    if not ok:
        return []
    return [{"name": m.group(1), "role": m.group(2)} for m in map(AGENT_RE.match, out.splitlines()) if m]


SEP = re.compile(r"^\s*─{10,}\s*$")


def agent_activity(name):
    ok, out = maestri("check", name)
    if not ok:
        return {"busy": None, "tail": "(sem acesso ao terminal)"}
    lines = out.rstrip().splitlines()
    busy = "esc to interrupt" in out.lower()
    # A tela do Claude Code termina em: saída / ─── / prompt / ─── / status. Fica só a saída.
    seps = [i for i, l in enumerate(lines) if SEP.match(l)]
    if len(seps) >= 2:
        lines = lines[: seps[-2]]
    tail = [l for l in lines if l.strip()][-8:]
    return {"busy": busy, "tail": "\n".join(tail)}


_cache = {"at": 0, "data": None}
_cache_lock = threading.Lock()


def live_snapshot():
    with _cache_lock:
        if time.time() - _cache["at"] < 4 and _cache["data"]:
            return _cache["data"]
    agents = list_agents()
    with ThreadPoolExecutor(max_workers=8) as ex:
        acts = list(ex.map(lambda a: agent_activity(a["name"]), agents))
        roadmap_f = ex.submit(read_note, ROADMAP_NOTE)
        decisions_f = ex.submit(read_note, DECISIONS_NOTE)
    for a, act in zip(agents, acts):
        a.update(act)
    data = {"agents": agents, "roadmap": roadmap_f.result(), "decided": decisions_f.result()}
    with _cache_lock:
        _cache.update(at=time.time(), data=data)
    return data


def notify(agent, text):
    """Avisa um agente sem travar o painel (maestri ask espera o agente ficar ocioso)."""
    if not agent or agent == "Cauan":
        return
    threading.Thread(target=maestri, args=("ask", agent, text), kwargs={"timeout": 900}, daemon=True).start()


# ---------- markdown mínimo ----------

def md(text):
    if not text:
        return "<p class=muted>(nota indisponível — o painel está rodando fora do Maestri?)</p>"
    out, in_list = [], False
    for raw in text.splitlines():
        line = html.escape(raw)
        line = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", line)
        line = re.sub(r"`(.+?)`", r"<code>\1</code>", line)
        line = re.sub(r"\((proposta|aprovado|em andamento|feito)\)",
                      lambda m: f'<span class="pill s-{m.group(1).replace(" ", "-")}">{m.group(1)}</span>', line)
        m = re.match(r"^(#{1,3})\s+(.*)", line)
        if raw.lstrip().startswith(("- ", "* ")):
            if not in_list:
                out.append("<ul>")
                in_list = True
            out.append(f"<li>{line.lstrip()[2:]}</li>")
            continue
        if in_list:
            out.append("</ul>")
            in_list = False
        if m:
            out.append(f"<h{len(m.group(1)) + 2}>{m.group(2)}</h{len(m.group(1)) + 2}>")
        elif line.strip():
            out.append(f"<p>{line}</p>")
    if in_list:
        out.append("</ul>")
    return "\n".join(out)


# ---------- web ----------

PAGE = Path(HERE / "index.html")


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code, body, ctype="application/json"):
        data = body if isinstance(body, bytes) else body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            return self.send(200, PAGE.read_bytes(), "text/html")
        if self.path == "/api/state":
            live = live_snapshot()
            body = {**load_state(), "agents": live["agents"],
                    "roadmap_html": md(live["roadmap"]), "decided_html": md(live["decided"])}
            return self.send(200, json.dumps(body, ensure_ascii=False))
        self.send(404, '{"error":"not found"}')

    def do_POST(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
            req = json.loads(self.rfile.read(n) or b"{}")
            result = handle_action(self.path, req)
            self.send(200, json.dumps(result, ensure_ascii=False))
        except (ValueError, KeyError, SystemExit) as e:
            self.send(400, json.dumps({"error": str(e)}, ensure_ascii=False))


def handle_action(path, req):
    if path == "/api/task":
        with locked_state() as s:
            t = {"id": new_id(s), "title": req["title"].strip(), "owner": req.get("owner") or "",
                 "milestone": req.get("milestone") or "", "status": "todo", "note": "",
                 "created": now(), "updated": now()}
            if not t["title"]:
                raise ValueError("título vazio")
            s["tasks"].append(t)
            add_log(s, "Cauan", f"criou tarefa #{t['id']}: {t['title']}")
        return t
    if path == "/api/task/move":
        status = req["status"]
        if status not in TASK_STATUSES + ["delete"]:
            raise ValueError("status inválido")
        with locked_state() as s:
            t = find(s["tasks"], int(req["id"]))
            if status == "delete":
                s["tasks"].remove(t)
                add_log(s, "Cauan", f"removeu tarefa #{t['id']}")
            else:
                t.update(status=status, updated=now())
                add_log(s, "Cauan", f"moveu #{t['id']} para {status}")
        return {"ok": True}
    if path == "/api/decision/answer":
        verdict = req["verdict"]  # aprovado | recusado | resposta
        answer = (req.get("answer") or "").strip()
        if verdict not in ("aprovado", "recusado", "resposta"):
            raise ValueError("veredito inválido")
        with locked_state() as s:
            d = find(s["decisions"], int(req["id"]))
            d.update(status=verdict, answer=answer, answered_at=now())
            add_log(s, "Cauan", f"{verdict} D{d['id']}: {d['question']}")
        recorded = None  # a nota Decisões é escrita pela Bússola, com contexto
        notify(d.get("by"), f"O Cauan respondeu a D{d['id']} (\"{d['question']}\"): {verdict}"
               + (f". Comentário: {answer}" if answer else "") + ". Não precisa responder a esta mensagem.")
        with _cache_lock:
            _cache["at"] = 0
        return {"ok": True, "recorded_in_note": recorded}
    raise ValueError("rota desconhecida")


def serve(port):
    if not PAGE.exists():
        raise SystemExit(f"falta {PAGE}")
    if not maestri_env().get("MAESTRI_SOCKET"):
        print("aviso: fora do Maestri; agentes e notas não vão aparecer", file=sys.stderr)
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Painel da Foxy em http://127.0.0.1:{port}")
    srv.serve_forever()


# ---------- CLI ----------

def main():
    p = argparse.ArgumentParser(description="Painel da Foxy")
    sub = p.add_subparsers(dest="cmd", required=True)

    sp = sub.add_parser("serve")
    sp.add_argument("--port", type=int, default=8765)

    tp = sub.add_parser("task")
    tsub = tp.add_subparsers(dest="action", required=True)
    ta = tsub.add_parser("add")
    ta.add_argument("title")
    ta.add_argument("--owner", required=True)
    ta.add_argument("--milestone", default="")
    ta.add_argument("--note", default="")
    tm = tsub.add_parser("move")
    tm.add_argument("id", type=int)
    tm.add_argument("status", choices=TASK_STATUSES)
    tm.add_argument("--note", default=None)
    tm.add_argument("--by", default=None)
    tsub.add_parser("list")

    dp = sub.add_parser("decision")
    dsub = dp.add_subparsers(dest="action", required=True)
    da = dsub.add_parser("add")
    da.add_argument("question")
    da.add_argument("--by", required=True)
    da.add_argument("--context", default="")
    da.add_argument("--options", default="", help="opções separadas por |")
    dsub.add_parser("list")

    lp = sub.add_parser("log")
    lp.add_argument("text")
    lp.add_argument("--by", required=True)

    sub.add_parser("bind", help="salva o ambiente do Maestri para o painel rodando no launchd")

    a = p.parse_args()
    if a.cmd == "serve":
        return serve(a.port)

    if a.cmd == "bind":
        keys = {k: v for k, v in os.environ.items() if k.startswith("MAESTRI_")}
        if not keys.get("MAESTRI_SOCKET"):
            raise SystemExit("rode no terminal do Maestro")
        MAESTRI_ENV.write_text("".join(f"{k}={v}\n" for k, v in sorted(keys.items())))
        print(f"ok: {MAESTRI_ENV.name}")
        return

    if a.cmd == "task" and a.action == "list":
        for t in load_state()["tasks"]:
            print(f"#{t['id']} [{t['status']}] {t['title']} ({t['owner']}{', ' + t['milestone'] if t['milestone'] else ''})")
        return
    if a.cmd == "decision" and a.action == "list":
        for d in load_state()["decisions"]:
            extra = f" → {d.get('answer')}" if d.get("answer") else ""
            print(f"D{d['id']} [{d['status']}] {d['question']} (de {d['by']}){extra}")
        return

    with locked_state() as s:
        if a.cmd == "task" and a.action == "add":
            t = {"id": new_id(s), "title": a.title, "owner": a.owner, "milestone": a.milestone,
                 "status": "todo", "note": a.note, "created": now(), "updated": now()}
            s["tasks"].append(t)
            add_log(s, a.owner, f"criou tarefa #{t['id']}: {a.title}")
            print(f"tarefa #{t['id']} criada")
        elif a.cmd == "task" and a.action == "move":
            t = find(s["tasks"], a.id)
            t.update(status=a.status, updated=now())
            if a.note is not None:
                t["note"] = a.note
            add_log(s, a.by or t["owner"], f"moveu #{t['id']} para {a.status}" + (f": {a.note}" if a.note else ""))
            print(f"tarefa #{t['id']} → {a.status}")
        elif a.cmd == "decision" and a.action == "add":
            d = {"id": new_id(s), "question": a.question, "by": a.by, "context": a.context,
                 "options": [o.strip() for o in a.options.split("|") if o.strip()],
                 "status": "pendente", "answer": "", "created": now()}
            s["decisions"].append(d)
            add_log(s, a.by, f"pediu decisão D{d['id']}: {a.question}")
            print(f"decisão D{d['id']} registrada; o Cauan vê no painel")
        elif a.cmd == "log":
            add_log(s, a.by, a.text)
            print("ok")


if __name__ == "__main__":
    main()
