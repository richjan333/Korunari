extends GutTest

const DTS: Array[float] = [1.0 / 30.0, 1.0 / 144.0]
var s: GameState

func before_each() -> void:
	Saves.dir = "user://test_ulozene_fire"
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

func _hearth() -> Dictionary:
	s.add("kameny", 1)
	s.add("klady", 1)
	_go(Vector3(-1.2, 3.2, -1.2), "p1")
	assert_true(_act("hearth"))
	return s.items_of("fire")[0].item

func test_k11_ohniste_a_kotlik() -> void:
	_go(Vector3(-1.2, 3.2, -1.2), "p1")
	assert_eq(_find("hearth").reason, "Chybí kameny, 1 kláda")
	assert_eq(_find("hearth").duration, 1.55)
	var fire := _hearth()
	assert_eq(fire.data.fuel, 1.0)
	assert_eq(s.items_of("cauldron").size(), 1)
	assert_eq(s.items_of("cauldron")[0].item.data.fuel, 0.0)
	assert_eq(s.count("klady") + s.count("kameny"), 0)
	assert_null(_find("hearth"))

func test_k11_palivo_vydrzi_90_s() -> void:
	for dt in DTS:
		_new()
		var fire := _hearth()
		fire.data.fuel = 1.0
		_tick(Fire as Script, 89.0, dt)
		assert_gt(float(fire.data.fuel), 0.0)
		_tick(Fire as Script, 1.1, dt)
		assert_eq(fire.data.fuel, 0.0)

func test_v_noci_palivo_neubyva() -> void:
	var fire := _hearth()
	Day.end_day(s)
	var before: float = fire.data.fuel
	_run(20.0)
	assert_eq(fire.data.fuel, before)

func test_prilozit_pod_065() -> void:
	var fire := _hearth()
	_at(fire)
	fire.data.fuel = 0.7
	assert_null(_find("fuel:" + fire.id))
	fire.data.fuel = 0.6
	assert_false(_find("fuel:" + fire.id).ok())
	s.add("klady", 1)
	assert_true(_act("fuel:" + fire.id))
	assert_gt(float(fire.data.fuel), 0.99)
	assert_eq(s.count("klady"), 0)

func test_k11_brambora_se_upece_za_10_s() -> void:
	for dt in DTS:
		_new()
		var fire := _hearth()
		s.add("brambory", 1)
		_at(fire)
		assert_true(_act("roast:" + fire.id, dt))
		_run(9.8, dt)
		assert_false(_find("take_roast:" + fire.id).ok())
		_run(0.3, dt)
		assert_true(_act("take_roast:" + fire.id, dt))
		assert_eq(s.count("pecene"), 1)
		assert_eq(s.count("brambory"), 0)

func test_kotlik_vari_hned_jen_horky() -> void:
	var fire := _hearth()
	var pot: Dictionary = s.items_of("cauldron")[0].item
	s.add("brambory", 2)
	_at(pot)
	assert_true(Fire.cauldron_hot(s.deck("p1"), pot), "stojí u hořícího ohniště")
	assert_true(_act("cook:" + pot.id))
	assert_eq(s.count("pecene"), 1)
	fire.data.fuel = 0.0
	assert_false(_find("cook:" + pot.id).ok())
	pot.data.fuel = 0.5
	assert_true(_act("cook:" + pot.id))
	assert_eq(s.count("pecene"), 2)

func test_near_items_jen_v_dosahu_na_stejne_plosine() -> void:
	var fire := _hearth()
	_at(fire)
	assert_eq(Fire.near_items(s, "fire").size(), 1)
	_go(GameState.item_center(s.deck("p1"), fire) - Vector3(0, 3.2, 0))
	assert_eq(Fire.near_items(s, "fire").size(), 0)

func test_cil_uvarit_kdyz_je_malo_porci() -> void:
	var fire := _hearth()
	assert_false(fire.is_empty())
	s.deck("p1").roof = true
	_item("cot", Vector2i(0, 4), {"owner": "player"})
	s.people.append({"id": "marta", "state": "here"})
	assert_true(Fire.goal(s).is_empty(), "bez brambor není co péct")
	s.add("brambory", 1)
	assert_eq(Fire.goal(s).order, 70)
