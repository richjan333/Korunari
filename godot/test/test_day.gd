extends GutTest

const DTS: Array[float] = [1.0 / 30.0, 1.0 / 144.0]
var s: GameState

func before_each() -> void:
	Saves.dir = "user://test_ulozene_day"
	DirAccess.make_dir_recursive_absolute(Saves.dir)
	for f in DirAccess.get_files_at(Saves.dir):
		DirAccess.remove_absolute(Saves.dir + "/" + f)
	_new()

func after_all() -> void:
	Hra.running = false
	Hra.s = null

func _new() -> void:
	Hra.start(GameState.fresh())
	Hra.running = false
	s = Hra.s

func _run(seconds: float, dt := 1.0 / 30.0) -> void:
	for i in roundi(seconds / dt):
		Hra.step(dt)

## Dlouhé úseky: jen zkoušený modul, ať testy nezdržují.
func _tick(module: Script, seconds: float, dt := 1.0 / 30.0) -> void:
	for i in roundi(seconds / dt):
		module.call("tick", s, dt)

## Postaví hráče na zem nebo na plošinu.
func _go(at: Vector3, deck := "") -> void:
	s.player.pos = at
	s.player.deck = deck

func _find(id: String) -> GameAction:
	for a in Hra.collect_actions():
		if a.id == id:
			return a
	return null

## Provede akci přes Hra jako hráč.
func _act(id: String, dt := 1.0 / 30.0) -> bool:
	var a := _find(id)
	if a == null or not a.ok():
		return false
	Hra.begin(a)
	while Hra.current != null:
		Hra.step(dt)
	s = Hra.s
	return true

## Postaví kus na dílnu a postaví hráče k němu.
func _item(type: String, cell: Vector2i, data := {}) -> Dictionary:
	var id := Furniture.place(s, "p1", type, cell, 0)
	assert_ne(id, "", "nejde umístit " + type)
	var it: Dictionary = s.find_item(id).item
	it.data.merge(data, true)
	return it

func _at(it: Dictionary) -> void:
	_go(GameState.item_center(s.deck("p1"), it), "p1")

func test_den_prejde_v_noc_a_ta_neskonci() -> void:
	var day: Script = Day
	for dt in DTS:
		_new()
		watch_signals(Hra)
		_tick(day, Balance.DAY2_LENGTH * Balance.WARN_AT - 1.0, dt)
		var toasts: int = maxi(0, get_signal_emit_count(Hra, "toast"))
		var nights: int = maxi(0, get_signal_emit_count(Hra, "night_started"))
		_tick(day, 2.0, dt)
		assert_signal_emit_count(Hra, "toast", toasts + 1)
		_tick(day, Balance.DAY2_LENGTH, dt)
		assert_eq(s.phase, "night")
		assert_signal_emit_count(Hra, "night_started", nights + 1)
		_tick(day, 30.0, dt)
		assert_eq(s.phase, "night")
		assert_eq(s.day, 2)
		assert_eq(s.rain, 1.0, "v noci dne 2 prší")

func test_spanek_prinese_rano_s_plnymi_hromadami() -> void:
	for dt in DTS:
		_new()
		watch_signals(Hra)
		var mornings: int = maxi(0, get_signal_emit_count(Hra, "day_started"))
		s.piles.fill(1)
		s.player.used = {"chair": true}
		Day.end_day(s)
		_go(Day.deck_center(s.deck("p1")), "p1")
		assert_true(_act("sleep", dt))
		assert_eq(s.phase, "sleep")
		_run(Balance.SLEEP_TIME - 0.2, dt)
		assert_eq(s.phase, "sleep")
		_run(0.3, dt)
		assert_eq(s.phase, "day")
		assert_eq(s.day, 3)
		assert_lt(s.clock, 0.2)
		assert_eq(Array(s.piles), [6, 6, 6, 6, 6, 6])
		assert_eq(s.player.used, {})
		assert_eq(s.rain, 0.0)
		assert_signal_emit_count(Hra, "day_started", mornings + 1)
		assert_eq(Saves.load_slot("rano").day, 3)

func test_destive_noci() -> void:
	var days := range(2, 15).filter(func(d: int) -> bool: return Day.rainy_night(d))
	assert_eq(days, [2, 4, 7, 10, 13])

func test_ukoncit_den_drive_az_od_poloviny_na_plosine() -> void:
	_go(Day.deck_center(s.deck("p1")), "p1")
	assert_null(_find("end_day"))
	s.clock = s.day_length() * 0.5
	_go(Vector3(0, 0, 2))
	assert_null(_find("end_day"))
	_go(Day.deck_center(s.deck("p1")), "p1")
	assert_true(_act("end_day"))
	assert_eq(s.phase, "night")

func test_k13_strecha_a_postel_ochrani_pred_destem() -> void:
	# bez postele a střechy
	Day.end_day(s)
	Day.sleep(s)
	_run(3.0)
	assert_eq(s.player.health, 100.0 - 8.0 - 12.0)
	assert_almost_eq(float(s.player.fatigue), 0.5, 1e-6)
	# s postelí a zastřešenou dílnou
	_new()
	_go(Day.deck_center(s.deck("p1")), "p1")
	assert_eq(_find("roof").reason, "Chybí 1 plachta, 2 klády")
	s.add("plachty", 1)
	s.add("klady", 2)
	assert_true(_act("roof"))
	assert_true(s.deck("p1").roof)
	assert_eq(s.count("klady") + s.count("plachty"), 0)
	var cot := _item("cot", Vector2i(0, 4), {"owner": "player"})
	Day.end_day(s)
	_go(Vector3(0, 0, 2))
	assert_null(_find("sleep"))
	_at(cot)
	assert_true(_act("sleep"))
	_run(3.0)
	assert_eq(s.player.health, 100.0)
	assert_eq(s.player.fatigue, 0.0)

## K14: jen podle karty cíle se dá projít celý den 2.
func test_k14_den_2_podle_karty() -> void:
	var seen: Array[int] = []
	for step in 40:
		var g := Hra.goal()
		if not seen.has(g.order):
			seen.append(g.order)
		match g.order:
			10:
				_go(g.at, "p1")
				assert_true(_act("sleep"))
				_run(3.0)
				break
			61:
				_go(g.at)
				if not _act("site:kameny"):
					_run(1.2)
			62:
				_go(g.at, "p1")
				assert_true(_act("hearth"))
			64:
				_go(g.at)
				assert_true(_act("site:plachta"))
			65:
				if s.count("klady") < 2:
					_go(g.at)
					_run(2.3)
				else:
					_go(g.at, "p1")
					assert_true(_act("roof"))
			66:
				_item("cot", Vector2i(0, 4), {"owner": "player"}) # vyrobí Marta (jiný modul)
			130:
				Day.end_day(s)
			_:
				fail_test("nečekaný cíl %s" % g)
				break
	assert_eq(seen, [61, 62, 64, 65, 66, 130, 10])
	assert_eq(s.day, 3)
	assert_eq(s.player.health, 100.0)
