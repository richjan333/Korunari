extends Node3D
## Hlavní scéna: spojí vzhled, hráče a rozhraní. Každý díl je samostatný uzel, který poslouchá signály Hra.

const PARTS: Array[String] = ["res://scripts/world/sky_view.gd", "res://scripts/world/forest_view.gd", "res://scripts/world/decks_view.gd",
	"res://scripts/world/sites_view.gd", "res://scripts/world/extras_view.gd", "res://scripts/world/escape_view.gd", "res://scripts/world/sound_view.gd",
	"res://scripts/people/people_view.gd", "res://scripts/people/player.gd", "res://scripts/ui/hud.gd"]

func _ready() -> void:
	for path in PARTS:
		if ResourceLoader.exists(path):
			var n: Node = load(path).new()
			n.name = path.get_file().get_basename().to_pascal_case()
			add_child(n)
	if Snimek.arg("hra") != "":
		var s := Ukazka.osada() if Snimek.arg("ukazka") != "" else Escape.new_game() if Snimek.arg("utek") != "" else GameState.fresh()
		if Snimek.arg("cas") == "noc":
			s.phase = "night"
		elif Snimek.arg("cas") == "soumrak":
			s.clock = s.day_length() * 0.93
		if Snimek.arg("utek") == "2": # bez úvodních obrazů
			s.flags.utek.intro = false
		if Snimek.arg("hrac") != "": # plošina, na které hráč začne
			s.player.deck = Snimek.arg("hrac")
			s.player.pos = Nav.mouth_point(s, s.player.deck, s.deck(s.player.deck).link.b)
		Hra.start(s)
		if Snimek.arg("robot") != "": # průchod robotem skutečnou scénou (tools/robot_scene.gd)
			add_child(load("res://tools/robot_scene.gd").new())
	if Snimek.arg("okno") != "": # snímky oken nad skutečnou hrou
		await get_tree().create_timer(0.5).timeout
		Hra.screen_requested.emit(Snimek.arg("okno"))
