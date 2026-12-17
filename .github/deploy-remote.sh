#!/bin/bash
# Runs on the server from $BASE/stage (uploaded by .github/workflows/deploy.yml).
# Touches only the dashboard's own folders, PM2 process and database.
set -euo pipefail

BASE=/home/limiria/dashboard.apexrcmservices.com
WEB=/home/limiria/public_html/dashboard.apexrcmservices.com
APP=$BASE/app
STAGE=$BASE/stage
PREV=$BASE/previous
NAME=apex-dashboard-api
HEALTH=http://127.0.0.1:4060/api/health
ITEMS="dist prisma node_modules package.json package-lock.json ecosystem.config.cjs"

[ -f "$APP/.env" ] || { echo "Missing $APP/.env"; exit 1; }
[ -d "$WEB" ] || { echo "Missing $WEB"; exit 1; }

start_api() {
  cd "$APP"
  if pm2 describe "$NAME" >/dev/null 2>&1; then
    pm2 restart "$NAME" >/dev/null
  else
    pm2 start ecosystem.config.cjs >/dev/null
    pm2 save >/dev/null
  fi
  for _ in $(seq 1 20); do
    sleep 2
    curl -fsS -m 5 "$HEALTH" && echo && return 0
  done
  return 1
}

echo "== Prepare release"
cd "$STAGE/backend"
cp -p "$APP/.env" .env
npm ci --no-audit --no-fund
npx prisma generate
npx prisma migrate deploy
rm .env

echo "== Switch backend (.env and uploads stay in place)"
rm -rf "$PREV"
mkdir -m 700 "$PREV"
for item in $ITEMS; do
  [ ! -e "$APP/$item" ] || mv "$APP/$item" "$PREV/$item"
  mv "$STAGE/backend/$item" "$APP/$item"
done

if ! start_api; then
  echo "Health check failed. Last log lines:"
  # Error log only: the output log prints demo passwords and CI logs are public.
  pm2 logs "$NAME" --lines 30 --nostream --err || true
  echo "== Rolling back"
  for item in $ITEMS; do
    [ -e "$PREV/$item" ] || continue
    rm -rf "${APP:?}/$item"
    mv "$PREV/$item" "$APP/$item"
  done
  start_api || echo "Rollback is not healthy either"
  exit 1
fi

echo "== Publish frontend"
find "$STAGE/frontend" -type d -exec chmod 755 {} +
find "$STAGE/frontend" -type f -exec chmod 644 {} +
# Assets first and index.html last; old hashed assets stay a while for open tabs.
cp -r "$STAGE/frontend/assets" "$WEB/"
cp -r "$STAGE"/frontend/* "$STAGE/frontend/.htaccess" "$WEB/"
find "$WEB/assets" -type f -mtime +14 -delete

rm -rf "$STAGE"
echo "== Done"
