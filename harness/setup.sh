#!/usr/bin/env bash
# Monta o time de agentes da Foxy no canvas do Maestri.
# Rode de um terminal de agente DENTRO do Maestri, aberto na pasta do projeto:
#   bash harness/setup.sh
# Pode rodar de novo: o que já existe é mantido (papéis são atualizados).
set -u

if [ -z "${MAESTRI_SOCKET:-}" ]; then
  echo "Este script só funciona dentro de um terminal do Maestri." >&2
  exit 1
fi
if command -v maestri >/dev/null 2>&1; then M=maestri; else M="${MAESTRI_CLI:?maestri não encontrado}"; fi

DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT="$(cd "$DIR/.." && pwd)"
FICHARIO="Foxy Planejamento"
failures=0

run() { # mostra e executa; conta falhas sem parar o script
  echo "+ $*" | cut -c1-160
  "$@" || { failures=$((failures + 1)); echo "  ! falhou" >&2; }
}

# codinome | papel | arquivo do papel
TEAM="Bússola|Foxy Produto|produto.md
Viga|Foxy Arquiteto|arquiteto.md
Pavio|Foxy Quant|quant.md
Tick|Foxy Dados|dados.md
Lupa|Foxy Crítico|critico.md"

# nome da nota | arquivo
NOTES="Visão|visao.md
Roadmap|roadmap.md
Decisões|decisoes.md
Perguntas pro Cauan|perguntas.md"

echo "== Papéis =="
existing_roles="$("$M" role list 2>/dev/null)"
while IFS='|' read -r name role file; do
  prompt="$(cat "$DIR/roles/$file")"
  if printf '%s' "$existing_roles" | grep -qF "$role"; then
    run "$M" role write "$role" "$prompt"
  else
    run "$M" role create "$role" "$prompt"
  fi
done <<EOF
$TEAM
EOF

echo "== Notas =="
canvas="$("$M" list 2>/dev/null)"
while IFS='|' read -r note file; do
  if printf '%s' "$canvas" | grep -qF "$note"; then
    echo "  nota '$note' já existe, mantida"
  else
    run "$M" note create "$(cat "$DIR/notes/$file")" --name "$note" --stack "$FICHARIO"
  fi
done <<EOF
$NOTES
EOF

echo "== Agentes =="
recruited=0
while IFS='|' read -r name role file; do
  if printf '%s' "$canvas" | grep -qF "$name"; then
    echo "  '$name' já está no time, mantido"
  else
    run "$M" recruit "$name" --role "$role" --dir "$PROJECT"
    recruited=$((recruited + 1))
  fi
done <<EOF
$TEAM
EOF
[ "$recruited" -gt 0 ] && { echo "  esperando os agentes subirem..."; sleep 20; }

echo "== Conexões =="
names="$(printf '%s\n' "$TEAM" | cut -d'|' -f1)"
# todos os agentes falam entre si
printf '%s\n' "$names" | while read -r a; do
  printf '%s\n' "$names" | while read -r b; do
    [ "$a" \< "$b" ] && run "$M" connect "$a" "$b"
  done
done
# todos leem e escrevem as notas (pelo fichário; se falhar, nota por nota)
printf '%s\n' "$names" | while read -r a; do
  echo "+ connect '$FICHARIO' '$a'"
  if ! "$M" connect "$FICHARIO" "$a" 2>/dev/null; then
    printf '%s\n' "$NOTES" | cut -d'|' -f1 | while read -r note; do
      run "$M" connect "$note" "$a"
    done
  fi
done

echo
"$M" list
python3 "$(dirname "$0")/board/board.py" bind  # o painel no launchd passa a ver agentes e notas
echo
echo "Pronto. Leia harness/MAESTRO.md para conduzir as rodadas de discussão."
echo "Se algum comando acima falhou, confira a sintaxe com '$M <comando> --help' e repita só ele."
