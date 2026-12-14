#!/usr/bin/env bash
# Upload build/map to the worker (D1). Usage: SYNC_TOKEN=... BASE=https://... tools/upload-map.sh build/map [subdir]
set -euo pipefail
DIR=${1:-build/map}; SUB=${2:-}
BASE=${BASE:-https://pixel-city.vladgol2284.workers.dev}
cd "$DIR"
find ${SUB:-.} -type f \( -name '*.json' -o -name '*.webp' \) ! -name meta.json | sed 's#^\./##' |
  xargs -P 12 -I{} sh -c 'for i in 1 2 3 4; do code=$(curl -s -o /dev/null -w "%{http_code}" -X PUT -H "authorization: Bearer $SYNC_TOKEN" --data-binary @"{}" "$0/api/admin/map/{}"); [ "$code" = 200 ] && exit 0; sleep $i; done; echo "FAIL {} $code"' "$BASE"
[ -z "$SUB" ] && curl -s -X PUT -H "authorization: Bearer $SYNC_TOKEN" --data-binary @meta.json "$BASE/api/admin/map/meta.json"
echo; echo UPLOAD_DONE
