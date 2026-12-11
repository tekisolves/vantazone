#!/bin/sh
# runs NEXT tests, starting a local server on :8765 at the repo root first if none is running
cd "$(dirname "$0")/../.."
curl -s -o /dev/null http://localhost:8765/ || { nohup setsid python3 -m http.server 8765 >/tmp/srv.log 2>&1 < /dev/null & sleep 2; }
for t in "$@"; do echo "== $t"; python3 next-src/tests/$t.py 2>&1 | grep -v "agent-proxy\|google.com\|If you need\|Allowed domains\|Use the Read"; done
