#!/bin/bash
# Snímek scény ve skutečném rendereru (GPU) bez okna na ploše: tools/snimek.sh <scéna res://> <výstup.png> [další přepínače, např. --hra --cas=noc --snimku=240]
# Na GPU smí naráz jen jeden snímek (zámek), ať se počítač nezahltí.
cd "$(dirname "$0")/.."; scene=$1; out=$(realpath -m "$2"); shift 2; mkdir -p "$(dirname "$out")"
exec 9>/tmp/korunari-gpu.lock; flock -w 600 9 || exit 1
name=korunari-$$
timeout 150 mutter --headless --wayland --no-x11 --virtual-monitor 1920x1080 --wayland-display "$name" -- \
 godot --path . --display-driver wayland --audio-driver Dummy "$scene" -- --snimek="$out" "$@" 2>&1 | grep -vE 'libmutter|dbus|^$|Gtk|GLib|mutter'
[ -s "$out" ]
