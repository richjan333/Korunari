extends GutTest
## K30: celý útěk od startu po ráno dne 2, následky chyb, ukládání a nezávislost na dt.

var _old_dir := ""
var _old_modules: Array[Script] = []
var _toasts: Array[String] = []

func before_each() -> void:
	_old_dir = Saves.dir
	Saves.dir = "user://test_utek"
	for slot: String in Saves.SLOTS:
		for f: String in [Saves.path(slot), Saves.path(slot) + ".bak"]:
			if FileAccess.file_exists(f):
				DirAccess.remove_absolute(f)
	_old_modules = Hra.modules.duplicate()
	# v útěku nesmí běžet Threats (viz escape.gd); hlavní hra má „escape“ první
	var mods: Array[Script] = [load("res://scripts/rules/escape.gd")]
	for m in _old_modules:
		if not (m.resource_path.ends_with("escape.gd") or m.resource_path.ends_with("threats.gd")):
			mods.append(m)
	Hra.modules = mods
	_toasts.clear()
	Hra.toast.connect(_on_toast)

func after_each() -> void:
	Hra.toast.disconnect(_on_toast)
	Hra.modules = _old_modules
	Hra.cancel_action()
	Hra.s = null
	Hra.running = false
	Saves.dir = _old_dir

func _on_toast(text: String) -> void:
	_toasts.append(text)

func _start() -> GameState:
	var s := Escape.new_game()
	Hra.start(s)
	Hra.running = false
	Escape.end_intro(s)
	return s

func _flat(p: Vector3) -> Vector2:
	return Vector2(p.x, p.z)

func _wait(s: GameState, seconds: float, dt := 1.0 / 60.0) -> void:
	for i in roundi(seconds / dt):
		Hra.step(dt)
		if s.player.pose == "climb" and ResourceLoader.exists("res://scripts/rules/climb.gd"):
			load("res://scripts/rules/climb.gd").advance(s, dt)

## Dojde po zemi k cíli obyčejnou chůzí (Nav), rychlostí útěku.
func _go(s: GameState, to: Vector2, dt := 1.0 / 60.0, near := 0.25) -> bool:
	var path := Nav.find_path(s, "", s.player.pos, "", Vector3(to.x, 0, to.y))
	for step in path:
		var target := _flat(step.pos)
		for i in 2000:
			var d := target - _flat(s.player.pos)
			if d.length() <= near:
				break
			s.player.pos = Nav.move(s, "", s.player.pos, d.normalized() * minf(Escape.speed(s) * dt, d.length())).pos
			Hra.step(dt)
	return _flat(s.player.pos).distance_to(to) < 1.0

func _do(s: GameState, id: String) -> bool:
	for a in Hra.collect_actions():
		if a.id.begins_with(id) and a.ok():
			Hra.begin(a)
			_wait(s, a.duration + 0.1)
			if s.player.pose == "climb":
				_wait(s, Balance.CLIMB_TIME)
			return true
	return false

## Po stezce až na mýtinu, s přelezením kmene a úkrytem před hlídkou.
func _run_to_clearing(s: GameState, dt := 1.0 / 60.0) -> void:
	var over := Escape.LOG_A.lerp(Escape.LOG_B, 0.5)
	var dir := WorldMap.ESCAPE[1].direction_to(WorldMap.ESCAPE[2])
	assert_true(_go(s, WorldMap.ESCAPE[1], dt))
	assert_true(_go(s, over - dir * 0.75, dt))
	assert_true(_do(s, "utek_log"), "u kmene je akce")
	assert_true(_go(s, WorldMap.ESCAPE[2], dt))
	assert_true(_go(s, WorldMap.ESCAPE[3], dt))
	var tree := Escape.hide_tree()
	var spot := tree + tree.direction_to(WorldMap.ESCAPE[3]) * 0.8
	assert_true(_go(s, spot, dt), "k označenému kmeni se dá dojít")
	assert_true(Escape.hidden(s))
	for i in roundi((Escape.PATROL_MAX + 0.5) / dt):
		if Escape.state(s).patrol != "go":
			break
		Hra.step(dt)
	assert_eq(Escape.state(s).patrol, "done")
	assert_has(_toasts, Escape.LINE_PASSED, "schovaného hlídka neuvidí")
	assert_true(_go(s, WorldMap.ESCAPE[4], dt))
	assert_true(_go(s, WorldMap.ESCAPE[5], dt))
	assert_true(_go(s, WorldMap.ESCAPE[6], dt))

func _collect(s: GameState) -> void:
	for i: int in (Escape.state(s).planks as Array).duplicate():
		_go(s, Escape.PLANKS_AT + Escape.PLANK_SPOTS[i])
		_wait(s, 0.3)

func test_nova_hra() -> void:
	var s := Escape.new_game()
	assert_eq(s.day, 1)
	assert_true(s.is_day())
	assert_lt(_flat(s.player.pos).distance_to(WorldMap.ESCAPE[0]), 0.5)
	assert_false(s.deck("p1").built, "dílna se teprve postaví")
	assert_eq(s.threats.filter(func(t: Dictionary) -> bool: return t.kind == "infected").size(), 2)
	assert_eq(s.threats.filter(func(t: Dictionary) -> bool: return t.kind == "rat").size(), 2)
	assert_eq(Escape.INTRO.size(), 6)
	assert_eq(Escape.speed(s), 5.1)
	var before := s.threats.duplicate(true)
	Escape.tick(s, 3.0)
	assert_eq(s.threats, before, "během úvodu se nic nehýbe")

func test_cely_utek_az_do_rana() -> void:
	var s := _start()
	_run_to_clearing(s)
	assert_eq(Escape.state(s).stage, "planks", "na mýtině ztratí stopu")
	assert_eq(s.day, 1)
	_collect(s)
	assert_eq(s.count("prkna"), 6)
	assert_true(s.threats.is_empty(), "pronásledovatelé odešli")
	assert_eq(Escape.state(s).stage, "build")
	assert_true(_go(s, Vector2(-1.6, -1.6)) or _go(s, _flat(s.deck("p1").link.a)))
	assert_true(_do(s, "utek_build"))
	assert_true(s.deck("p1").built)
	assert_eq(s.count("prkna"), 0)
	_go(s, _flat(s.deck("p1").link.a))
	assert_true(_do(s, "utek_ladder") or _do(s, "climb_"), "po žebříku nahoru")
	assert_eq(s.player.deck, "p1")
	assert_eq(Escape.state(s).stage, "search")
	var waited := 0.0
	var health: float = s.player.health
	while s.phase != "night" and waited < 30.0:
		_wait(s, 0.5)
		waited += 0.5
	assert_eq(s.phase, "night", "odejdou a přijde noc")
	assert_gt(waited, 5.0, "dole hledají aspoň 5 s")
	assert_true(s.threats.is_empty())
	assert_gte(s.player.health, health, "nahoře nikdo nekouše")
	assert_true(_do(s, "sleep"), "Jít spát")
	_wait(s, Balance.SLEEP_TIME + 0.2)
	assert_eq(s.day, 2)
	assert_false(Escape.active(s))
	var fresh := GameState.fresh()
	assert_eq(s.decks.size(), 1)
	assert_eq(s.decks[0], fresh.decks[0])
	assert_eq(s.bag, {})
	assert_eq(s.player.health, 100.0)
	assert_almost_eq(float(s.player.food), 90.0, 0.1)
	assert_eq(s.player.fatigue, 0.0)
	assert_eq(Saves.load_slot("rano").day, 2)

func test_zastaveni_ma_nasledky_a_vraci_na_zacatek_useku() -> void:
	var s := _start()
	_go(s, WorldMap.ESCAPE[1])
	_go(s, Escape.LOG_A - Vector2(0, 1.5)) # kolem konce kmene
	var here := WorldMap.ESCAPE[2].lerp(WorldMap.ESCAPE[3], 0.3)
	_go(s, here)
	assert_eq(Escape.state(s).sec, 2)
	var lowest := 100.0
	var back := false
	for i in 60 * 40:
		Hra.step(1.0 / 60.0)
		lowest = minf(lowest, s.player.health)
		if _toasts.has(Escape.LINE_CAUGHT):
			back = true
			break
	assert_true(back, "stát na místě znamená chycení")
	assert_lt(lowest, 40.0)
	assert_lt(_flat(s.player.pos).distance_to(WorldMap.ESCAPE[2]), 0.6, "začátek úseku, ne hry")
	assert_eq(s.player.health, 100.0)
	assert_eq(s.day, 1)
	assert_eq(Escape.state(s).stage, "run")
	for t in s.threats:
		assert_gt((t.pos as Vector3).distance_to(s.player.pos), 3.0)

func test_chyceni_na_startu_vraci_na_start() -> void:
	var s := _start()
	for i in 60 * 40:
		Hra.step(1.0 / 60.0)
		if _toasts.has(Escape.LINE_CAUGHT):
			break
	assert_lt(_flat(s.player.pos).distance_to(WorldMap.ESCAPE[0]), 0.6)
	assert_eq(s.player.health, 100.0)

func test_neschovany_je_videt() -> void:
	var s := _start()
	_run_to_hide_start(s)
	assert_eq(Escape.state(s).patrol, "go")
	_go(s, WorldMap.ESCAPE[4])
	for i in 60 * 5:
		s.player.health = 100.0
		Hra.step(1.0 / 60.0)
	assert_has(_toasts, Escape.LINE_SEEN)
	assert_eq(s.threats.filter(func(t: Dictionary) -> bool: return t.role == "chase").size(), 2, "hlídka se přidá k honičce")

func _run_to_hide_start(s: GameState) -> void:
	s.player.pos = Vector3(WorldMap.ESCAPE[3].x, 0, WorldMap.ESCAPE[3].y)
	Escape.state(s).prev = WorldMap.ESCAPE[3]
	s.threats.clear()
	_wait(s, 0.1)

func test_cekani_na_hlidku_nejdele_devet_sekund() -> void:
	var s := _start()
	_run_to_hide_start(s)
	var tree := Escape.hide_tree()
	_go(s, tree + tree.direction_to(WorldMap.ESCAPE[3]) * 0.8)
	s.threats.filter(func(t: Dictionary) -> bool: return t.role == "patrol").map(func(t: Dictionary) -> void: t.goal = Vector2(30, 40))
	_wait(s, Escape.PATROL_MAX)
	assert_eq(Escape.state(s).patrol, "done")

func test_padly_strom_zastavi_a_da_se_obejit() -> void:
	var s := _start()
	s.threats.clear()
	var mid := Escape.LOG_A.lerp(Escape.LOG_B, 0.5)
	var dir := WorldMap.ESCAPE[1].direction_to(WorldMap.ESCAPE[2])
	s.player.pos = Vector3(mid.x - dir.x * 2.0, 0, mid.y - dir.y * 2.0)
	Escape.state(s).prev = _flat(s.player.pos)
	for i in 120:
		s.player.pos = Nav.move(s, "", s.player.pos, dir * 5.1 / 60.0).pos
		Hra.step(1.0 / 60.0)
	assert_lt((_flat(s.player.pos) - mid).dot(dir), 0.0, "skrz kmen to nejde")
	for end: Vector2 in [Escape.LOG_A - Vector2(0, 1.0), Escape.LOG_B + Vector2(0, 1.0)]:
		assert_true(Nav.can_stand(s, "", end), "kolem konce kmene je místo %s" % end)
	for dt: float in [0.1, 1.0 / 144.0]:
		var p := mid - dir * 2.0
		for i in 200:
			p = Escape.block(p, p + dir * 5.1 * dt)
		assert_lt((p - mid).dot(dir), 0.0)

func test_pronasledovatele_kmen_obejdou() -> void:
	var s := _start()
	var mid := Escape.LOG_A.lerp(Escape.LOG_B, 0.5)
	var dir := WorldMap.ESCAPE[1].direction_to(WorldMap.ESCAPE[2])
	var behind := mid - dir * 2.0
	var t: Dictionary = s.threats[0]
	s.threats.assign([t])
	t.pos = Vector3(behind.x, 0, behind.y)
	var goal := mid + dir * 2.0
	s.player.pos = Vector3(goal.x, 0, goal.y)
	Escape.state(s).prev = goal
	var direct := (4.0 - Escape.BITE_REACH) / Escape.CHASER_SPEED
	var seconds := 0.0
	while s.player.health >= 100.0 and seconds < 20.0:
		Hra.step(1.0 / 60.0)
		seconds += 1.0 / 60.0
		assert_gte(_flat(t.pos).distance_to(Geometry2D.get_closest_point_to_segment(_flat(t.pos), Escape.LOG_A, Escape.LOG_B)), Escape.LOG_R - 0.01)
	assert_lt(seconds, 20.0, "dojde")
	assert_gt(seconds, direct + 1.0, "ale oklikou")

func test_daleko_zrychli() -> void:
	var s := _start()
	var t: Dictionary = s.threats[0]
	s.threats.assign([t])
	s.player.pos = Vector3(-5.5, 0, 16)
	Escape.state(s).prev = Vector2(-5.5, 16)
	Escape.state(s).patrol = "done"
	var from: Vector3 = t.pos
	Escape.tick(s, 1.0)
	assert_gt(from.distance_to(t.pos), 3.5)

func test_kousnuti_nejvys_za_1_3() -> void:
	var s := _start()
	for t in s.threats:
		t.pos = s.player.pos + Vector3(0.4, 0, 0)
	Escape.tick(s, 0.5)
	var first: float = s.player.health
	assert_true(first == 90.0 or first == 75.0)
	Escape.tick(s, 1.0)
	assert_eq(s.player.health, first)
	Escape.tick(s, 0.5)
	assert_lt(s.player.health, first)

func test_ulozeni_a_nacteni_pokracuje() -> void:
	var s := _start()
	_go(s, WorldMap.ESCAPE[1])
	_wait(s, 1.0)
	assert_true(Saves.save(s, "rucni"))
	var back := Saves.load_slot("rucni")
	assert_eq(back.flags.utek, s.flags.utek)
	assert_eq(back.threats, s.threats)
	assert_eq(back.decks, s.decks)
	for i in 300:
		Escape.tick(s, 1.0 / 60.0)
		Escape.tick(back, 1.0 / 60.0)
	assert_eq(back.player.health, s.player.health)
	for i in s.threats.size():
		assert_eq(back.threats[i].pos, s.threats[i].pos)

func test_vysledek_nezavisi_na_dt() -> void:
	var results := []
	for dt: float in [1.0 / 30.0, 1.0 / 60.0, 1.0 / 120.0]:
		var s := Escape.new_game()
		Escape.end_intro(s)
		for i in roundi(6.0 / dt):
			Escape.tick(s, dt)
		results.append([s.player.health, s.threats.map(func(t: Dictionary) -> Vector3: return t.pos)])
	for r: Array in results.slice(1):
		assert_eq(r[0], results[0][0])
		for i in r[1].size():
			assert_lt((r[1][i] as Vector3).distance_to(results[0][1][i]), 0.06)

func test_utek_projde_i_pri_30_snimcich() -> void:
	var s := _start()
	_run_to_clearing(s, 1.0 / 30.0)
	assert_eq(Escape.state(s).stage, "planks")
	assert_false(_toasts.has(Escape.LINE_CAUGHT))
