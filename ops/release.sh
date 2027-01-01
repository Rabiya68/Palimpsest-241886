#!/usr/bin/env bash
set -euo pipefail
: "${IMAGE:?provide an immutable image reference}"
: "${RELEASE_DIR:?private path on release host}"
mkdir -p "$RELEASE_DIR"
cp "$RELEASE_DIR/.env" .env
previous=$(cat "$RELEASE_DIR/active" 2>/dev/null || true)
launch() {
  IMAGE="$1" docker compose -p r241886exam up -d --wait db || return 1
  IMAGE="$1" docker compose -p r241886exam exec -T db psql -U evidence -v ON_ERROR_STOP=1 < ops/002.sql || return 1
  IMAGE="$1" docker compose -p r241886exam up -d --no-build --wait --wait-timeout 150 || return 1
  docker compose -p r241886exam exec -T edge nginx -s reload || return 1
  curl -fsS --retry 5 --retry-connrefused http://127.0.0.1:8080/health || return 1
  if [ "$1" = "$IMAGE" ]; then curl -fsS http://127.0.0.1:8080/health | grep -F "$GITHUB_SHA" || return 1; fi
  BASE_URL=http://127.0.0.1:8080 node --env-file=.env scripts/rehearsal.cjs || return 1
}
docker pull "$IMAGE"
if launch "$IMAGE"; then
  printf '%s\n' "$IMAGE" > "$RELEASE_DIR/active"
else
  if [ -n "$previous" ]; then launch "$previous"; fi
  exit 1
fi
