extends GutTest

const DTS: Array[float] = [1.0 / 30.0, 1.0 / 144.0]
var s: GameState

func before_each() -> void:
	Saves.dir = "user://test_ulozene_saves"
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

func test_k08_po_vypnuti_a_zapnuti_hra_pokracuje_stejne() -> void:
	s.add("klady", 3)
	_item("fire", Vector2i(3, 3), {"fuel": 0.4})
	_run(5.0)
	assert_true(Saves.save(s, "rucni"))
	var want := s.to_dict()
	Hra.start(GameState.fresh()) # „vypnutí“
	var back := Saves.load_slot("rucni")
	assert_eq(back.to_dict(), want)
	Hra.start(back)
	Hra.running = false
	_run(1.0)
	assert_almost_eq(Hra.s.clock, float(want.clock) + 1.0, 0.001)

func test_auto_stridani_rano_a_setmeni() -> void:
	Day.end_day(s)
	assert_not_null(Saves.load_slot("auto1"))
	s.day = 3
	Saves.auto_save(s)
	s.day = 4
	Saves.auto_save(s)
	assert_eq(Saves.load_slot("auto1").day, 4)
	assert_eq(Saves.load_slot("auto2").day, 3)
	assert_eq(Saves.latest().day, 4)
	var slots := Saves.list().map(func(e: Dictionary) -> String: return e.slot)
	assert_has(slots, "auto2")

func test_poskozeny_soubor_pouzije_starsi() -> void:
	s.day = 5
	Saves.save(s, "rucni")
	s.day = 6
	Saves.save(s, "rucni")
	var f := FileAccess.open(Saves.path("rucni"), FileAccess.READ_WRITE)
	f.seek(20)
	f.store_32(0xDEADBEEF)
	f.close()
	assert_eq(Saves.load_slot("rucni").day, 5)
	assert_false(Saves.list().filter(func(e: Dictionary) -> bool: return e.slot == "rucni")[0].ok)
	f = FileAccess.open(Saves.path("rucni"), FileAccess.WRITE)
	f.store_string("KO")
	f.close()
	f = FileAccess.open(Saves.path("rucni") + ".bak", FileAccess.WRITE)
	f.store_string("nesmysl nesmysl nesmysl nesmysl nesmysl nesmysl")
	f.close()
	assert_null(Saves.load_slot("rucni"))

func test_neuklada_ve_spanku_ani_pri_smrti() -> void:
	s.phase = "sleep"
	assert_false(Saves.save(s, "rucni"))
	s.phase = "night"
	s.player.health = 0.0
	assert_false(Saves.save(s, "rucni"))
	assert_null(Saves.load_slot("rucni"))
