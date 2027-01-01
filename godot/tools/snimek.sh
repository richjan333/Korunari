#!/bin/bash
# Snímek scény ve skutečném rendereru (GPU) bez okna na ploše: tools/snimek.sh <scéna res://> <výstup.png> [další přepínače, např. --hra --cas=noc --snimku=240]
# Na GPU smí naráz jen jeden snímek (zámek), ať se počítač nezahltí.
cd "$(dirname "$0")/.."; scene=$1; out=$(realpath -m "$2"); shift 2; mkdir -p "$(dirname "$out")"; rm -f "$out"
log=$(mktemp); exec 9>/tmp/korunari-gpu.lock; flock -w 300 9 || { echo 'GPU je obsazené'; exit 1; }
# potomci nesmí zdědit zámek ani výstup, jinak by po nich zůstal viset
timeout -k 3 90 mutter --headless --wayland --virtual-monitor 1920x1080 --wayland-display "korunari-$$" -- \
 timeout -k 3 85 godot --path . --display-driver x11 --audio-driver Dummy "$scene" -- --snimek="$out" "$@" >"$log" 2>&1 9>&- </dev/null
grep -E 'SNIMEK|SCRIPT ERROR|ERROR|Parse|   at: .*res://|^(INFO|MERENI)' "$log" | grep -v mutter | head -60; rm -f "$log"
[ -s "$out" ]
