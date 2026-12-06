#!/usr/bin/env bash
# Keep Ind Protection bot alive on :8000. Single instance. Logs: /tmp/tgp-bot.log
set -uo pipefail
cd "$(dirname "$0")/.."
mkdir -p data
LOG=/tmp/tgp-bot.log
PIDFILE=/tmp/tgp-bot.pid
STATUS=/tmp/tgp-bot-status.txt

# Survive terminal hangup when possible
trap '' HUP
export NODE_OPTIONS="${NODE_OPTIONS:-}"

alive() {
  curl -sf -m 2 http://127.0.0.1:8000/health >/dev/null 2>&1
}

write_status() {
  {
    echo "updated=$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
    echo "forever_pid=$$"
    echo "state=$1"
    echo "log=$LOG"
    echo "health=http://127.0.0.1:8000/health"
  } >"$STATUS"
}

# Another forever already healthy?
if [[ -f "$PIDFILE" ]]; then
  old=$(cat "$PIDFILE" 2>/dev/null || true)
  if [[ -n "${old:-}" ]] && kill -0 "$old" 2>/dev/null && alive; then
    echo "Already running (forever pid $old) — health OK"
    write_status "already_running"
    exit 0
  fi
  # Stale pidfile — take over
  rm -f "$PIDFILE"
fi

echo $$ >"$PIDFILE"
write_status "starting"
echo "[$(date '+%H:%M:%S')] run-bot-forever starting (pid $$)" | tee -a "$LOG"

while true; do
  write_status "loop"
  if lsof -tiTCP:8000 -sTCP:LISTEN >/dev/null 2>&1; then
    if alive; then
      write_status "healthy"
      sleep 5
      continue
    fi
    echo "[$(date '+%H:%M:%S')] :8000 up but unhealthy — killing listeners" | tee -a "$LOG"
    lsof -tiTCP:8000 -sTCP:LISTEN | xargs kill -9 2>/dev/null || true
    sleep 1
  fi

  echo "[$(date '+%H:%M:%S')] node starting…" | tee -a "$LOG"
  write_status "starting_node"
  npm start >>"$LOG" 2>&1
  code=$?
  echo "[$(date '+%H:%M:%S')] node exited ($code) — restart in 2s" | tee -a "$LOG"
  write_status "restarting_exit_$code"
  sleep 2
done
