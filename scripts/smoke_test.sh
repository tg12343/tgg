#!/usr/bin/env bash
# Quick checks against a running server on :8000
set -euo pipefail

BASE="${1:-http://127.0.0.1:8000}"

echo "== GET /health =="
curl -sS "$BASE/health"
echo

echo "== GET /bot =="
curl -sS "$BASE/bot"
echo

echo "== POST /post =="
curl -sS -X POST "$BASE/post" \
  -H "Content-Type: application/json" \
  -d '{"text":"Smoke test from scripts/smoke_test.sh"}'
echo
