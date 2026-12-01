#!/usr/bin/env bash
# Production deploy, run on the server as the site user:  bash ~/app/scripts/deploy.sh
#
# Builds into whichever of .next-a / .next-b is NOT in use, then restarts pm2 on it.
# The running site keeps serving the old build the whole time, so visitors never hit a
# half-built app; the switch is a ~1 s restart. The previous build stays for a rollback:
#   NEXT_DIST_DIR=<old dir> pm2 restart miserve --update-env
set -euo pipefail

APP=miserve
PORT=3017
cd "$(dirname "$0")/.."
source ~/.nvm/nvm.sh >/dev/null
nvm use 22 >/dev/null

ACTIVE_FILE=.active-dist
current=$(cat "$ACTIVE_FILE" 2>/dev/null || echo ".next")
if [ "$current" = ".next-a" ]; then next=".next-b"; else next=".next-a"; fi

echo "→ pulling"
git checkout -q -- package-lock.json 2>/dev/null || true
git pull -q --ff-only
git log --oneline -1

echo "→ installing packages"
npm install --no-audit --no-fund --loglevel=error

echo "→ database migrations"
npx drizzle-kit migrate

echo "→ building into $next (live site still on $current)"
rm -rf "$next"
NEXT_DIST_DIR="$next" npm run build

echo "→ switching to $next"
if pm2 describe "$APP" >/dev/null 2>&1; then
  NEXT_DIST_DIR="$next" pm2 restart "$APP" --update-env >/dev/null
else
  NEXT_DIST_DIR="$next" pm2 start node_modules/next/dist/bin/next --name "$APP" --interpreter "$(which node)" -- start -p "$PORT" -H 127.0.0.1 >/dev/null
fi
pm2 save >/dev/null
echo "$next" > "$ACTIVE_FILE"

sleep 3
code=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:$PORT/login")
echo "→ /login answered $code"
[ "$code" = "200" ] || { echo "!! site not answering 200 — roll back with: NEXT_DIST_DIR=$current pm2 restart $APP --update-env"; exit 1; }
echo "✓ deployed ($next)"
