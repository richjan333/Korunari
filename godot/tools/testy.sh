#!/bin/bash
# Import a celá sada testů bez okna. Volitelně jen jeden soubor: tools/testy.sh test/test_nav.gd
cd "$(dirname "$0")/.."
imp=$(timeout 300 godot --headless --path . --import 2>&1); echo "$imp" | grep -E 'SCRIPT ERROR|Parse Error|ERROR:.*res://scripts' && echo '^ chyby při importu'
args=(-gconfig=res://.gutconfig.json); [ -n "$1" ] && args=(-gtest="res://$1" -gexit)
timeout 300 godot --headless --path . -s addons/gut/gut_cmdln.gd "${args[@]}"
