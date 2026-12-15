#!/bin/sh
# Build and deploy the Worker, keeping the bundle that is live right now (a page loaded during the switch still works).
# Run from city/: CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... tools/deploy.sh [https://your.worker.dev]
set -e
SITE=${1:-https://pixel-city.vladgol2284.workers.dev}
mkdir -p .prev-bundles
B=$(curl -s "$SITE/" | grep -o 'app\.[0-9a-f]\{12\}\.js' | head -1 || true)
if [ -n "$B" ] && [ ! -f ".prev-bundles/$B" ]; then curl -sf "$SITE/$B" -o ".prev-bundles/$B" || rm -f ".prev-bundles/$B"; fi
ls -t .prev-bundles/app.*.js 2>/dev/null | tail -n +3 | xargs -r rm -f # the last two are enough
node tools/check-syntax.mjs
node tools/build-static.mjs
for i in 1 2 3 4; do npx wrangler deploy && exit 0; echo "deploy failed, retry $i"; sleep 15; done; exit 1 # the API now and then answers 500
