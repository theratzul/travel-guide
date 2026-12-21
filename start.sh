#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
PORT="${PORT:-8742}"
HOST="${HOST:-127.0.0.1}"

echo "Pornire Travel Guide Bogdan pe http://${HOST}:${PORT}"
exec python3 server.py --host "${HOST}" --port "${PORT}"

