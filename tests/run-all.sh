#!/bin/sh
# Spustí všechny testy proti dočasnému serveru na portu 18099.
# Proměnné: PW (cesta k playwright-core), CHROME (binárka), CHROME_ARGS (např. GPU přes Vulkan:
#   "--use-angle=vulkan --enable-features=Vulkan --ignore-gpu-blocklist"; bez ní SwiftShader, který je pomalý
#   a časové testy na něm padají). PW a CHROME se, když nejsou zadané, dohledají samy.
# Jen vybrané testy: tests/run-all.sh tests/xbow.cjs tests/sound.cjs
cd "$(dirname "$0")/.." || exit 1

if [ -z "$PW" ]; then
  G=$(npm root -g 2>/dev/null)
  for p in "$HOME/.npm/_npx/45df0b9154053328/node_modules/playwright-core" "$G/playwright-core" "$G/playwright/node_modules/playwright-core"; do
    [ -f "$p/package.json" ] && { PW=$p; break; }
  done
fi
if [ -z "$CHROME" ]; then
  CHROME=$(ls -d "$HOME"/.cache/ms-playwright/chromium-*/chrome-linux64/chrome 2>/dev/null | tail -n 1)
  [ -n "$CHROME" ] || CHROME=$(command -v chromium || command -v chromium-browser || command -v google-chrome-stable || command -v google-chrome)
fi
[ -n "$PW" ] || { echo "Nenalezen playwright-core (nastav PW)"; exit 2; }
[ -n "$CHROME" ] || { echo "Nenalezen Chrome/Chromium (nastav CHROME)"; exit 2; }
export PW CHROME
echo "PW=$PW  CHROME=$CHROME"

python3 -B server.py 18099 >/dev/null 2>&1 & SRV=$!
trap 'kill $SRV' EXIT; sleep 1; rc=0
[ $# -gt 0 ] || set -- tests/*.cjs
for t in "$@"; do echo "== $t"; node "$t" || rc=1; done
exit $rc
