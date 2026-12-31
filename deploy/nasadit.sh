#!/bin/bash
# Nasadí zapsaný stav (HEAD) na 18080: nová neměnná složka vydání + nový kontejner korunari-game.
# Použití na serveru: deploy/nasadit.sh p36 strucny-popis
# Předchozí kontejner zůstane zastavený jako korunari-game-<staré vydání>-rollback; když nová verze neodpoví správně, sám se vrátí.
set -euo pipefail
ver=${1:?číslo vydání, např. p36}; popis=${2:?stručný popis bez mezer}
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo 'Nejdřív zapiš změny do gitu.'; exit 1; }
rel=$HOME/.local/share/korunari/releases; name=$ver-$(date +%Y%m%d)-$popis-v1; dst=$rel/$name
if compgen -G "$rel/$ver-*" >/dev/null; then echo "Vydání $ver už existuje."; exit 1; fi
mkdir "$dst" "$dst-manifest"
git archive HEAD | tar -x -C "$dst"
git rev-parse HEAD > "$dst-manifest/commit"
(cd "$dst" && find . -type f | LC_ALL=C sort | xargs -d '\n' sha256sum) > "$dst-manifest/files.sha256"
chmod -R a-w "$dst" "$dst-manifest"
image=$(docker inspect korunari-game --format '{{.Config.Image}}')
old=$(basename "$(docker inspect korunari-game --format '{{range .Mounts}}{{.Source}}{{end}}')"); back=korunari-game-${old%%-*}-rollback
docker stop -t 2 korunari-game >/dev/null; docker rename korunari-game "$back"
vratit(){ echo "Nová verze neběží správně, vracím $old."; docker rm -f korunari-game >/dev/null 2>&1 || true; docker rename "$back" korunari-game; docker start korunari-game >/dev/null; exit 1; }
docker run -d --name korunari-game --user 1000:1000 --workdir /app --read-only --cap-drop ALL \
 --security-opt no-new-privileges:true --restart unless-stopped --pids-limit 128 --memory 256m \
 --network korunari_korunari --network-alias game -p 18080:18080 \
 -e PYTHONDONTWRITEBYTECODE=1 -e PYTHONUNBUFFERED=1 -v "$dst:/app:ro" "$image" python3 -B /app/server.py 18080 >/dev/null || vratit
ok=0; for _ in $(seq 20); do curl -fsm3 http://127.0.0.1:18080/spikes/prvni-noc/index.html 2>/dev/null | cmp -s - "$dst/spikes/prvni-noc/index.html" && { ok=1; break; }; sleep .5; done
[ $ok = 1 ] || vratit
for f in $(git ls-files 'spikes/prvni-noc/*.js'); do curl -fsm5 "http://127.0.0.1:18080/$f" | cmp -s - "$f" || { echo "Liší se $f"; vratit; }; done
echo "Nasazeno $name na 18080 (záloha: $back)."
