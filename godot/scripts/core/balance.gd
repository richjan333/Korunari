class_name Balance
## Všechna závazná čísla hry na jednom místě (ZADANI-LOKALNI-MODEL.md). Nikde jinde je neopisuj.
## Sdílený soubor: nové číslo navrhni v závěrečné zprávě, nebo ho drž jako const ve svém souboru.

# --- čas (kap. 7) ---
const DAY2_LENGTH := 310.0
const DAY_LENGTH := 520.0
const FAST_DAY_LENGTH := 170.0
const WARN_AT := 0.72
const EVENING_FIRE_AT := 0.86
const SLEEP_TIME := 2.4

# --- hráč (kap. 6) ---
const WALK_SPEED := 3.45
const SPRINT_SPEED := 5.1
const FATIGUE_SLOW := 0.45
const OVERLOAD_SLOW := 0.68
const FOOD_DRAIN := 0.06
const HEAL_ON_DECK := 2.0
const PACK_LIMIT := 3.0
const REACH := 1.2
const CLIMB_TIME := 2.7      ## po běžném žebříku (3,2 m)
const BODY_RADIUS := 0.22
const RUNG := 0.34            ## rozteč příček žebříku (přibližně, vejít se musí celý počet)

## Jak dlouho trvá žebřík s převýšením h.
static func climb_time(h: float) -> float:
	return CLIMB_TIME * (0.25 + 0.75 * absf(h) / 3.2)

## Počet příček od paty po palubu.
static func rungs(h: float) -> int:
	return maxi(3, roundi(absf(h) / RUNG))

const DEATH_FOOD_MIN := 60.0

const WEIGHT := {"konzervy": 0.4, "brambory": 0.25, "pecene": 0.25, "korinky": 0.25, "maso": 0.4, "osivo": 0.05, "hrebiky": 0.05, "srot": 0.5}
## Jídlo: [sytost, jíst jen pod touto sytostí]
const FOOD := {"konzervy": [45.0, 100.0], "maso": [40.0, 100.0], "pecene": [35.0, 95.0], "korinky": [25.0, 100.0], "brambory": [15.0, 60.0]}
## Hotové porce v pořadí, v jakém je berou osadníci.
const PORTIONS: Array[String] = ["pecene", "korinky", "maso", "konzervy"]

## Suroviny: klíč → [jméno, jednotka]
const GOODS := {
	"klady": ["Klády", "ks"], "prkna": ["Prkna", "ks"], "hrebiky": ["Hřebíky", "ks"], "srot": ["Šrot", "ks"],
	"soucastky": ["Součástky", "ks"], "plachty": ["Plachty", "ks"], "kabel": ["Kabel", "m"], "voda": ["Voda", "vědro"],
	"osivo": ["Osivo", "ks"], "konzervy": ["Konzervy", "ks"], "brambory": ["Brambory", "ks"], "pecene": ["Pečené brambory", "ks"],
	"korinky": ["Kořínky", "ks"], "maso": ["Maso", "ks"], "kameny": ["Kameny", "ks"], "hlina": ["Hlína", "ks"],
	"sud": ["Sud", "ks"], "vedro": ["Vědro", "ks"], "dynamo": ["Alternátor", "ks"], "leky": ["Léky", "ks"]}

# --- oheň (kap. 9) ---
const FUEL_TIME := 90.0
const FUEL_ADD_BELOW := 0.65
const ROAST_TIME := 10.0
const HEARTH_TIME := 1.55

# --- plošiny (kap. 11) ---
const CELL := 0.5
const LEVELS: Array[float] = [3.2, 5.0, 6.8, 8.6]
const DECK_MIN := 1.5
const DECK_MAX := 6.0
const HOLE_MARGIN := 0.15
const OVERHANG_FREE := 2.2
const OVERHANG_MAX := 3.5
const DECK_GAP_Y := 1.75
const GROUND_LADDER_MAX := 3.6
const LADDER_DY := [0.3, 2.2]
const BRIDGE_DY := 0.35
const BRIDGE_LEN := [0.3, 6.0]
const BRIDGE_WIDTH := 0.66
const ROOF_COVER_DY := 2.5

## Nábytek (kap. 12): cells = šířka × hloubka v buňkách 0,5 m, shape = jen u tvaru, který není plný obdélník.
const FURNITURE := {
	"fire": {"name": "Ohniště", "cells": Vector2i(2, 2), "cost": {"srot": 3}},
	"cauldron": {"name": "Kotlík", "cells": Vector2i(1, 1), "cost": {}},
	"saw": {"name": "Kozlík", "cells": Vector2i(2, 1), "cost": {"klady": 1}},
	"cot": {"name": "Postel", "cells": Vector2i(1, 2), "cost": {"prkna": 2}},
	"bunk": {"name": "Palanda", "cells": Vector2i(1, 3), "cost": {"prkna": 5}},
	"shelf": {"name": "Regál", "cells": Vector2i(2, 1), "cost": {"prkna": 2}},
	"table": {"name": "Stůl", "cells": Vector2i(2, 2), "cost": {"prkna": 3}},
	"chair": {"name": "Židle", "cells": Vector2i(1, 1), "cost": {"prkna": 2}},
	"arcbench": {"name": "Lavice kolem kmene", "cells": Vector2i(3, 3), "cost": {"prkna": 4}, "shape": [Vector2i(2, 0), Vector2i(2, 1), Vector2i(2, 2), Vector2i(1, 2), Vector2i(0, 2)]},
	"planter": {"name": "Záhonek", "cells": Vector2i(2, 1), "cost": {"prkna": 2}},
	"collector": {"name": "Sběrač vody", "cells": Vector2i(1, 1), "cost": {"sud": 1, "prkna": 2}},
	"torch": {"name": "Louč", "cells": Vector2i(1, 1), "cost": {"prkna": 1, "klady": 1}},
	"lamp": {"name": "Lampa", "cells": Vector2i(1, 1), "cost": {"prkna": 1, "hrebiky": 2}, "electric": true},
	"solar": {"name": "Solární panel", "cells": Vector2i(2, 1), "cost": {"prkna": 1, "srot": 1, "soucastky": 2}, "electric": true},
	"turbine": {"name": "Větrná turbína", "cells": Vector2i(1, 1), "cost": {"prkna": 2, "srot": 2, "hrebiky": 3, "soucastky": 3}, "electric": true},
	"battery": {"name": "Baterie", "cells": Vector2i(1, 1), "cost": {"prkna": 1, "hrebiky": 2, "soucastky": 2}, "electric": true},
	"crate": {"name": "Bedýnka", "cells": Vector2i(1, 1), "cost": {"prkna": 2}},
	"stool": {"name": "Stolička", "cells": Vector2i(1, 1), "cost": {"prkna": 2}},
	"rack": {"name": "Věšák", "cells": Vector2i(1, 1), "cost": {"prkna": 2}},
	"birdbox": {"name": "Ptačí budka", "cells": Vector2i(1, 1), "cost": {"prkna": 2}},
	"chest": {"name": "Truhla", "cells": Vector2i(2, 1), "cost": {"prkna": 3}},
	"footrest": {"name": "Podnožka", "cells": Vector2i(1, 1), "cost": {"prkna": 1}},
	"frame": {"name": "Rámeček", "cells": Vector2i(1, 1), "cost": {"prkna": 1}}}
