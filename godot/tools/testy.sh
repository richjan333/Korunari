#!/bin/bash
# Import a testy bez okna. Bez parametrů celá sada ve třech souběžných dílech, jinak jen uvedené soubory: tools/testy.sh test/test_nav.gd …
cd "$(dirname "$0")/.."
timeout 300 godot --headless --path . --import 2>&1 | grep -E 'SCRIPT ERROR|Parse Error|ERROR:.*res://scripts' && echo '^ chyby při importu'
files=("$@"); [ ${#files[@]} = 0 ] && files=(test/test_*.gd)
logs=$(mktemp -d); rc=0; n=3; pids=()
for ((k=0; k<n; k++)); do
 a=(); for ((i=k; i<${#files[@]}; i+=n)); do a+=("res://${files[i]}"); done; [ ${#a[@]} = 0 ] && continue
 timeout 300 godot --headless --path . -s addons/gut/gut_cmdln.gd -gconfig= -gtest="$(IFS=,; echo "${a[*]}")" -gexit >"$logs/$k" 2>&1 & pids+=($!)
done
for p in "${pids[@]}"; do wait "$p" || rc=1; done
cat "$logs"/*; echo "CELKEM prošlo $(grep -h 'Passing Tests' "$logs"/* | awk '{s+=$3} END {print s+0}'), selhalo $(grep -h 'Failing Tests' "$logs"/* | awk '{s+=$3} END {print s+0}')"
grep -qE 'SCRIPT ERROR|Parse Error' "$logs"/* && { echo 'V logu jsou chyby skriptů.'; rc=1; }
rm -rf "$logs"; exit $rc
