extends SceneTree
## Robot odehraje hru bez okna:
##   godot --headless --path . -s tools/robot.gd -- --robot [--dni=30] [--kam=finale|pristav|kapitoly] [--od=soubor] [--uloz=soubor] [--den2] [--podrobne]
## --od / --uloz: stav hry (pro dělení dlouhých běhů).

var brain: RefCounted
var _frames := 0
var _t0 := 0

func _process(_delta: float) -> bool:
	if brain == null:
		_t0 = Time.get_ticks_msec()
		var hra: Node = root.get_node("Hra")
		var snimek: Node = root.get_node("Snimek")
		var saves: Script = load("res://scripts/rules/saves.gd")
		saves.dir = "user://test_robot"
		var state: Variant = null
		var from: String = snimek.arg("od")
		if from != "":
			var f := FileAccess.open(from, FileAccess.READ)
			state = load("res://scripts/core/game_state.gd").from_dict(f.get_var())
		elif snimek.arg("den2") != "":
			state = load("res://scripts/core/game_state.gd").fresh()
		else:
			state = load("res://scripts/rules/escape.gd").new_game()
		brain = load("res://tools/robot_brain.gd").new()
		brain.end_day = int(snimek.arg("dni", "30"))
		brain.stop_after = snimek.arg("kam")
		brain.verbose = snimek.arg("podrobne") != ""
		brain.dump = snimek.arg("dump")
		hra.start(state)
		brain.start()
		return false
	if brain.verbose and _frames % 1000 == 0:
		var s: Variant = root.get_node("Hra").s
		print("krok %d den %d %s %.0f%% hráč %s %s %s t=%.1f" % [_frames, s.day, s.phase, s.day_part() * 100, s.player.deck, s.player.pos, brain._label, (Time.get_ticks_msec() - _t0) / 1000.0])
	for i in 500:
		brain.frame()
		_frames += 1
		if brain.finished:
			break
	if not brain.finished and _frames < 2_000_000:
		return false
	_finish()
	return true

func _finish() -> void:
	var snimek: Node = root.get_node("Snimek")
	var hra: Node = root.get_node("Hra")
	var to: String = snimek.arg("uloz")
	if to != "":
		FileAccess.open(to, FileAccess.WRITE).store_var(hra.s.to_dict())
	print("--- KONEC den %d, %d kroků, %.1f s ---" % [hra.s.day, _frames, (Time.get_ticks_msec() - _t0) / 1000.0])
	print("příběh: ", brain.story_summary())
	print("smrtí: %d" % brain.deaths.size(), "" if brain.deaths.is_empty() else " → " + "; ".join(brain.deaths))
	print("problémy (%d):" % brain.problems.size())
	for p: String in brain.problems:
		print("  ", p)
