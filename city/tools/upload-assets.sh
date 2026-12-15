#!/usr/bin/env bash
# Upload the big atlases in public/assets (over 100 KB, left out of the Worker bundle by build-static.mjs)
# to the map store; the Worker serves /assets/<file> from there. Run before `wrangler deploy` when they change.
# Usage: SYNC_TOKEN=... [BASE=https://...] tools/upload-assets.sh
set -euo pipefail
BASE=${BASE:-https://pixel-city.vladgol2284.workers.dev}
cd "$(dirname "$0")/../public"
find assets -type f \( -name '*.webp' -o -name '*.png' \) -size +100k | while read -r f; do
  for i in 1 2 3 4; do
    code=$(curl -s -o /dev/null -w "%{http_code}" -X PUT -H "authorization: Bearer $SYNC_TOKEN" --data-binary @"$f" "$BASE/api/admin/map/$f")
    [ "$code" = 200 ] && break; sleep $i
  done
  echo "$code $f"
done
