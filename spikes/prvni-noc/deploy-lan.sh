#!/bin/bash
# Nasazení prvni-noc na LAN kopii + zvednutí ?v= u změněných souborů
set -e
S=/home/rich/Korunari/spikes/prvni-noc; D=~/.local/share/korunari-prvni-noc/spikes/prvni-noc
cd $S
for f in *.js *.css; do
  if ! cmp -s "$f" "$D/$f"; then
    cp "$f" "$D/$f"
    if grep -q "$f?v=" index.html; then perl -pi -e 's/\Q'"$f"'\E\?v=(\d+)/"'"$f"'?v=".($1+1)/e' index.html
    else perl -pi -e 's/href="\Q'"$f"'\E"/href="'"$f"'?v=1"/; s/src="\Q'"$f"'\E"/src="'"$f"'?v=1"/' index.html; fi
    echo "nasazeno $f"
  fi
done
cp index.html $D/index.html
