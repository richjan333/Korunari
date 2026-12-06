#!/bin/sh
# Spustí všechny testy proti dočasnému serveru na portu 18099.
# Proměnné: PW (cesta k playwright-core), CHROME (binárka), CHROME_ARGS (např. GPU přes Vulkan:
#   "--use-angle=vulkan --enable-features=Vulkan --ignore-gpu-blocklist"; bez ní SwiftShader, který je pomalý
#   a časové testy na něm padají).
cd "$(dirname "$0")/.." || exit 1
python3 -B server.py 18099 >/dev/null 2>&1 & SRV=$!
trap 'kill $SRV' EXIT; sleep 1; rc=0
for t in tests/*.cjs; do echo "== $t"; node "$t" || rc=1; done
exit $rc
