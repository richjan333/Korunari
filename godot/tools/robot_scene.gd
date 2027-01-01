extends Node
## Robot ve skutečné scéně: ověří, že vzhled, postavy a rozhraní při hraní nehlásí chyby a nepřibývají uzly.
##   godot --headless --path . res://scenes/main.tscn -- --hra --robot=1 [--utek] [--snimky=3000] [--krokysnimek=20]

var brain: RefCounted
var _frames := 0
var _limit := 3000
var _per_frame := 20
var _report_at := -1

func _ready() -> void:
	_limit = int(Snimek.arg("snimky", "3000"))
	_per_frame = int(Snimek.arg("krokysnimek", "20"))
	Hra.s.fast = false
	brain = load("res://tools/robot_brain.gd").new()
	brain.end_day = int(Snimek.arg("dni", "40"))
	brain.hud = get_parent().get_node("Hud")
	brain.start()
	Hra.day_started.connect(func(_r: Array) -> void: _report_at = _frames + 5) # až se vzhled překreslí

func _process(_delta: float) -> void:
	_frames += 1
	if Hra.s.flags.has("utek") and Hra.s.flags.utek.intro and Escape.active(Hra.s): # úvodní obrazy útěku přeskočí jako hráč (Esc)
		get_parent().get_node("EscapeView").finish_intro()
	for i in _per_frame:
		brain.frame()
		if brain.finished or not brain.hud.stack.is_empty():
			break
	if _frames == _report_at:
		_report()
	if _frames % 500 == 250 and brain.hud.stack.is_empty(): # ať se postaví i panely osady; robot je zavře
		brain.hud.open_osada()
	if _frames >= _limit or brain.finished:
		_report()
		print("--- KONEC scény: %d snímků, problémy %d, smrti %d ---" % [_frames, brain.problems.size(), brain.deaths.size()])
		brain.stop()
		set_process(false)
		get_tree().quit()

func _report() -> void:
	var s := Hra.s
	print("uzly: den %d → %d (snímek %d, plošin %d, lidí %d, kusů %d)" % [s.day, get_tree().get_node_count(), _frames,
		s.decks.size(), People.count_here(s), s.decks.reduce(func(n: int, d: Dictionary) -> int: return n + d.items.size(), 0)])
