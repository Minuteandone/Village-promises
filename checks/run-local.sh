#!/bin/bash
set -eu
python -m http.server 8078 --bind 127.0.0.1 --directory Village-promises >/dev/null 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
FIXTURES=checks/board-data node checks/board-qa.cjs
node checks/refresh-qa.cjs
