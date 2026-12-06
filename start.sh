#!/usr/bin/env bash
# Always-on Node API + Telegram poller (keeps restarting if it crashes)
set -uo pipefail
cd "$(dirname "$0")"

if [[ ! -d node_modules ]]; then
  npm install
fi

if [[ ! -f .env ]]; then
  echo "Missing .env — copy .env.example to .env and fill secrets"
  exit 1
fi

# Free port if a dead leftover is holding it
if lsof -tiTCP:8000 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port 8000 busy — stopping old process"
  lsof -tiTCP:8000 -sTCP:LISTEN | xargs kill -9 2>/dev/null || true
  sleep 1
fi

echo "Starting always-on server on http://127.0.0.1:8000"
echo "Live:  http://127.0.0.1:8000/live"
echo "Stop with Ctrl+C"
echo "If this window/process closes, the bot goes offline."

# Loop so a crash comes back instead of leaving Telegram silent.
while true; do
  echo ""
  echo "[$(date '+%H:%M:%S')] node starting…"
  npm start
  code=$?
  echo "[$(date '+%H:%M:%S')] node exited ($code) — restarting in 2s"
  sleep 2
done
