#!/usr/bin/env bash
# Installs user LaunchAgents so the board, the local chart (with the private
# indicator), caffeinate, the oracle-gap collector and the
# order-book recorder, its local server, the volume profile, the reader's log, the derivatives recorder, the OI series and the liquidation map feed start at login and restart if they die.
#   bash harness/autostart.sh           install / reload
#   bash harness/autostart.sh remove    unload and delete
# Logs: ~/Library/Logs/foxy/. Reached from the phone through `tailscale serve`
# (tailnet only), which persists on its own.
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
AGENTS="$HOME/Library/LaunchAgents"
LOGS="$HOME/Library/Logs/foxy"
PATH_ENV="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
LABELS=(com.foxy.board com.foxy.chart com.foxy.caffeinate com.foxy.oraclegap com.foxy.orderbook com.foxy.bookserve com.foxy.vprofile com.foxy.readerlog com.foxy.deriv com.foxy.series com.foxy.liqfeed)

unload() {
  for l in "${LABELS[@]}"; do
    launchctl bootout "gui/$(id -u)/$l" 2>/dev/null || true
  done
}

if [[ "${1:-}" == "remove" ]]; then
  unload
  for l in "${LABELS[@]}"; do rm -f "$AGENTS/$l.plist"; done
  echo "removed"
  exit 0
fi

mkdir -p "$AGENTS" "$LOGS"

# plist <label> <workdir> <extra env xml> <program args...>
plist() {
  local label="$1" dir="$2" env="$3"; shift 3
  local args=""
  for a in "$@"; do args+="    <string>$a</string>"$'\n'; done
  cat > "$AGENTS/$label.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key>
  <array>
$args  </array>
  <key>WorkingDirectory</key><string>$dir</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>$PATH_ENV</string>
$env  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>$LOGS/$label.log</string>
  <key>StandardErrorPath</key><string>$LOGS/$label.log</string>
</dict>
</plist>
EOF
}

plist com.foxy.board "$REPO" "" \
  /opt/homebrew/bin/python3 harness/board/board.py serve
plist com.foxy.chart "$REPO/web" \
  "    <key>VITE_INDICATORS</key><string>1</string>"$'\n' \
  /opt/homebrew/bin/npx vite --port 5174 --strictPort
plist com.foxy.caffeinate "$REPO" "" \
  /usr/bin/caffeinate -dimsu
# F4: Binance x oracle, read-only, CSV in harness/tools/oracle-gap/data/ (gitignored).
plist com.foxy.oraclegap "$REPO" "" \
  /opt/homebrew/bin/python3 harness/tools/oracle-gap/gap.py collect --quiet
# M6.1: BTCUSDT spot order book, read-only, CSV in harness/tools/orderbook/data/ (gitignored).
plist com.foxy.orderbook "$REPO" "" \
  /opt/homebrew/bin/python3 harness/tools/orderbook/book.py record --quiet
# M6.2a: serves the recorded book to the chart on 127.0.0.1:8766 (vite proxies /liq).
plist com.foxy.bookserve "$REPO" "" \
  /opt/homebrew/bin/python3 harness/tools/orderbook/book.py serve
# M6.2b: volume per price from Binance spot, cache in harness/tools/volume-profile/data/ (gitignored).
plist com.foxy.vprofile "$REPO" "" \
  /opt/homebrew/bin/python3 harness/tools/volume-profile/vprofile.py run --quiet
# M7.1: log of what the reader would say at each closed candle, in indicators/reader-log/ (gitignored).
plist com.foxy.readerlog "$REPO/web" "" \
  /opt/homebrew/bin/node scripts/reader-log.mjs
# M7.3: Binance USD-M BTCUSDT derivatives (open interest, funding, ratios, liquidations), CSV in harness/tools/derivatives/data/ (gitignored).
plist com.foxy.deriv "$REPO" "" \
  /opt/homebrew/bin/python3 harness/tools/derivatives/deriv.py record --quiet
# M7.3: 5 min open interest and candles from Binance, Bybit and OKX perpetuals, refilling gaps; in harness/tools/derivatives/data/series/ (gitignored).
plist com.foxy.series "$REPO" "" \
  /opt/homebrew/bin/python3 harness/tools/derivatives/series.py record --quiet
# M7.3: feeds the recorded series to the private liquidation map generator every closed interval.
plist com.foxy.liqfeed "$REPO" "" \
  /opt/homebrew/bin/python3 harness/tools/derivatives/feed.py

unload
# bootout returns before the job is gone; retry instead of failing with error 5.
for l in "${LABELS[@]}"; do
  for _ in 1 2 3 4 5; do
    launchctl bootstrap "gui/$(id -u)" "$AGENTS/$l.plist" 2>/dev/null && break
    sleep 1
  done
  launchctl print "gui/$(id -u)/$l" >/dev/null || { echo "failed: $l" >&2; exit 1; }
done
echo "loaded: ${LABELS[*]} (logs in $LOGS)"
