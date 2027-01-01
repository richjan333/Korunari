extends GutTest

const DTS: Array[float] = [1.0 / 30.0, 1.0 / 144.0]
var s: GameState

func before_each() -> void:
	Saves.dir = "user://test_ulozene_gather"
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

func _stand(site: String) -> void:
	_go(Gather.site_pos(s, site))

func test_k05_z_hromady_6_klad() -> void:
	for dt in DTS:
		_new()
		var p := WorldMap.LOG_PILES[0]
		_go(Vector3(p.x + 0.8, 0, p.y))
		_run(1.0, dt)
		assert_eq(s.count("klady"), 0)
		_run(0.15, dt)
		assert_eq(s.count("klady"), 1)
		_run(10.0, dt)
		assert_eq(s.count("klady"), 6)
		assert_eq(s.piles[0], 0)

func test_klady_nejdou_s_krysou_ani_z_dalky() -> void:
	var p := WorldMap.LOG_PILES[0]
	_go(Vector3(p.x + 1.0, 0, p.y))
	_run(3.0)
	assert_eq(s.count("klady"), 0)
	_go(Vector3(p.x, 0, p.y))
	s.threats.append(Threats._new(s, "rat", Vector3(p.x + 1.2, 0, p.y), 2, "idle"))
	_run(3.0)
	assert_eq(s.count("klady"), 0)

func test_k05_nad_3_kg_hrac_zpomali() -> void:
	s.add("konzervy", 7)
	assert_false(Survival.overloaded(s))
	var fast := Survival.speed(s)
	s.add("konzervy", 1)
	assert_true(Survival.overloaded(s))
	assert_almost_eq(Survival.speed(s), fast * 0.68, 1e-6)

## K22: správná kořist a obnova ve správný den.
func test_k22_korist_a_obnova() -> void:
	# místo: [den, kořist, dny obnovy (0 = jednou), cena sytosti]
	var table := {
		"kameny": [2, {"kameny": 1}, 0, 0], "plachta": [2, {"plachty": 1}, 0, 0], "taboriste": [3, {"konzervy": 3}, 0, 0],
		"hlina": [3, {"hlina": 1}, 0, 0], "potok_konzerva": [3, {"konzervy": 1}, 1, 0], "sud": [4, {"sud": 1, "vedro": 1}, 0, 0],
		"dynamo": [4, {"dynamo": 1, "kabel": 30}, 0, 0], "dodavka": [6, {"soucastky": 8}, 0, 0],
		"kulna": [5, {"osivo": 4, "hrebiky": 12, "plachty": 2}, 0, 0],
		"plot": [3, {"hrebiky": 3, "plachty": 1, "srot": 1}, 1, 6], "vozik": [5, {"hrebiky": 4, "srot": 1}, 1, 6],
		"pristresek": [7, {"hrebiky": 4, "srot": 2, "soucastky": 1}, 1, 6], "boruvky": [3, {}, 2, 0],
		"posed": [3, {"klady": 2, "hrebiky": 2}, 3, 6], "koryto": [3, {"hrebiky": 3, "soucastky": 1, "srot": 2}, 3, 6],
		"autobus": [3, {"soucastky": 1, "konzervy": 1}, 4, 8]}
	for site: String in table:
		var row: Array = table[site]
		_new()
		s.flags.merge({"sud": true, "kulna": true, "kolo": true})
		if site == "sud" or site == "kulna":
			s.flags.erase(site)
		s.day = row[0]
		s.player.food = 50.0
		_stand(site)
		assert_true(_act("site:" + site), site)
		assert_eq(s.bag, row[1], site)
		var food := 50.0 - float(row[3]) + (10.0 if site == "boruvky" else 0.0)
		assert_almost_eq(float(s.player.food), food, 0.2, site)
		var every: int = row[2]
		if every == 0:
			s.day += 30
			assert_false(Gather.available(s, site).ok, site)
			assert_false(Gather.available(s, site).visible, site)
		else:
			s.day = row[0] + every - 1
			assert_false(Gather.available(s, site).ok, site + " ještě ne")
			s.day = row[0] + every
			assert_true(Gather.available(s, site).ok, site + " znovu")

func test_podminky_dnu() -> void:
	for site: String in ["taboriste", "hlina", "potok_konzerva", "plot", "boruvky", "sud", "dynamo", "kulna", "vozik", "dodavka"]:
		assert_false(Gather.available(s, site).visible, site)
	s.day = 5
	assert_false(Gather.available(s, "vozik").ok, "až po kůlně")
	assert_true(Gather.available(s, "dynamo").ok, "alternátor čeká v dodávce")
	assert_eq(Gather.site_pos(s, "dynamo"), Gather.site_pos(s, "dodavka"))

func test_korist_zavisla_na_dni() -> void:
	s.day = 8
	assert_eq(Gather.loot(s, "vozik"), {"hrebiky": 3, "srot": 1, "soucastky": 1})
	s.day = 12
	assert_eq(Gather.loot(s, "pristresek"), {"hrebiky": 3, "srot": 2, "soucastky": 1, "plachty": 1})

func test_vyprava_chce_sytost() -> void:
	s.day = 3
	s.player.food = 25.0
	assert_false(Gather.available(s, "plot").ok)
	s.player.food = 26.5
	assert_true(Gather.available(s, "plot").ok)

func test_nouzove_korinky_osivo_a_voda() -> void:
	s.day = 3
	s.player.food = 60.0
	assert_false(Gather.available(s, "potok_korinky").ok)
	s.player.food = 40.0
	s.add("konzervy", 1)
	assert_false(Gather.available(s, "potok_korinky").ok)
	s.add("konzervy", -1)
	assert_true(Gather.collect(s, "potok_korinky"))
	assert_almost_eq(float(s.player.food), 85.0, 1e-6)
	assert_false(Gather.available(s, "potok_korinky").ok)
	s.add("brambory", 1)
	assert_false(Gather.available(s, "potok_osivo").ok)
	s.add("brambory", -1)
	assert_true(Gather.collect(s, "potok_osivo"))
	assert_eq(s.count("osivo"), 1)
	assert_false(Gather.available(s, "potok_voda").ok)
	s.add("vedro", 1)
	assert_true(Gather.collect(s, "potok_voda"))
	assert_false(Gather.available(s, "potok_voda").ok)
	s.add("voda", -1)
	assert_true(Gather.available(s, "potok_voda").ok, "vodu jde brát opakovaně")

func test_lesni_harabudi_dve_mista_denne() -> void:
	assert_eq(Gather.junk_spots(s).size(), 0)
	s.day = 3
	var today := Gather.junk_spots(s)
	assert_eq(today.size(), 2)
	assert_eq(Gather.junk_spots(s), today)
	_stand("junk:0")
	assert_true(_act("site:junk:0"))
	assert_between(s.count("srot"), 1, 2)
	assert_eq(Gather.junk_spots(s).size(), 1)
	s.day = 4
	assert_eq(Gather.junk_spots(s).size(), 2)
	assert_ne(Gather.junk_spots(s), today)
