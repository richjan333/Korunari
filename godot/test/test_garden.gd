extends GutTest

const DTS: Array[float] = [1.0 / 30.0, 1.0 / 144.0]
var s: GameState

func before_each() -> void:
	Saves.dir = "user://test_ulozene_garden"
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

func _can_grow(watered: bool) -> Dictionary:
	s.day = 3
	var bed := _item("planter", Vector2i(0, 4), {"planted": true, "watered": watered})
	return bed

func test_k21_zality_zraje_asi_110_s() -> void:
	for dt in DTS:
		_new()
		var bed := _can_grow(true)
		var stages: Array[int] = [Garden.stage(bed)]
		for i in 108:
			_tick(Garden as Script, 1.0, dt)
			if not stages.has(Garden.stage(bed)):
				stages.append(Garden.stage(bed))
		assert_lt(float(bed.data.grow), 1.0)
		_tick(Garden as Script, 2.0, dt)
		assert_eq(bed.data.grow, 1.0)
		assert_eq(Garden.stage(bed), 3)
		_at(bed)
		assert_true(_act("harvest:" + bed.id, dt))
		assert_eq(s.count("brambory"), 4)
		assert_false(bed.data.planted)
		assert_eq(stages, [0, 1, 2])

func test_nezality_roste_240_s_a_v_noci_stoji() -> void:
	var bed := _can_grow(false)
	s.day = 4
	_tick(Garden as Script, 239.0)
	assert_lt(float(bed.data.grow), 1.0)
	_tick(Garden as Script, 1.5)
	assert_eq(bed.data.grow, 1.0)
	bed.data.grow = 0.5
	Day.end_day(s)
	_tick(Garden as Script, 30.0)
	assert_eq(bed.data.grow, 0.5)

func test_prvni_zahonek_da_osivo_sazeni_a_zaliti() -> void:
	s.day = 3
	_go(Vector3(-1.2, 3.2, -1.2), "p1")
	assert_eq(_find("build_planter").reason, "Chybí 2 prkna, hlína")
	s.add("prkna", 2)
	s.add("hlina", 1)
	assert_true(_act("build_planter"))
	assert_eq(s.count("osivo"), 1)
	assert_null(_find("build_planter"))
	var bed: Dictionary = s.items_of("planter")[0].item
	_at(bed)
	assert_true(_act("plant_osivo:" + bed.id))
	assert_eq(_find("water:" + bed.id).reason, "Nemáš vodu.")
	s.add("voda", 1)
	assert_true(_act("water:" + bed.id))
	assert_true(bed.data.watered)
	assert_eq(s.count("voda"), 0)
	Day.end_day(s)
	Day.sleep(s)
	_run(3.0)
	assert_false(bed.data.watered, "zalití platí do rána")

func test_sberac_a_dest() -> void:
	s.day = 4
	s.add("sud", 1)
	s.add("prkna", 2)
	_go(Vector3(-1.2, 3.2, -1.2), "p1")
	assert_eq(_find("build_collector").duration, 1.8)
	assert_true(_act("build_collector"))
	var col: Dictionary = s.items_of("collector")[0].item
	Day.end_day(s)
	Day.sleep(s)
	_run(3.0)
	assert_eq(col.data.water, 2, "bez střechy")
	s.deck("p1").roof = true
	s.day = 4
	Day.end_day(s)
	Day.sleep(s)
	_run(3.0)
	assert_eq(col.data.water, 3, "pod střechou, nejvýš 3")
	s.add("vedro", 1)
	_at(col)
	assert_true(_act("take_water:" + col.id))
	assert_eq(s.count("voda"), 1)
	assert_eq(col.data.water, 2)
	assert_false(_find("take_water:" + col.id).ok())

func test_cile_dne_3_a_4() -> void:
	s.day = 4
	s.add("hlina", 1)
	assert_eq(Garden.goal(s).order, 93)
	_item("planter", Vector2i(0, 4))
	assert_eq(Garden.goal(s).order, 94)
	_item("shelf", Vector2i(3, 4))
	assert_eq(Garden.goal(s).order, 95)
