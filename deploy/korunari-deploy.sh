#!/bin/sh
# Kopie ~/Korunari-deploy.sh na serveru: stáhne novou verzi Korunářů a podle změn restartuje kontejnery.
cd "$HOME/Korunari" || exit 1
old=$(git rev-parse HEAD)
git pull --ff-only --quiet || exit 1
if ! git diff --quiet "$old" HEAD -- deploy/; then (cd deploy && docker compose up -d --quiet-pull)
elif ! git diff --quiet "$old" HEAD -- server.py; then docker restart korunari-game >/dev/null
fi
