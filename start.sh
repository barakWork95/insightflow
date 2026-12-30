#!/bin/sh
set -eu
cd "$(dirname "$0")"
export NEXT_TELEMETRY_DISABLED=1
.venv/bin/python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 &
api=$!
trap 'kill "$api" "${web:-}" 2>/dev/null || true' EXIT
trap 'exit 0' INT TERM
cd web
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3000 &
web=$!
wait "$web"
