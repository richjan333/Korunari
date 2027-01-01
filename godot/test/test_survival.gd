extends GutTest

const DTS: Array[float] = [1.0 / 30.0, 1.0 / 144.0]
var s: GameState

func before_each() -> void:
	Saves.dir = "user://test_ulozene_survival"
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

func test_k07_jidlo_zveda_sytost_podle_tabulky() -> void:
	for key: String in Balance.FOOD:
		s.player.food = 30.0
		s.add(key, 1)
		assert_eq(Survival.eat(s, key), "")
		assert_almost_eq(float(s.player.food), 30.0 + Balance.FOOD[key][0], 1e-6)
		assert_eq(s.count(key), 0)
	s.player.food = 60.0
	s.add("brambory", 1)
	assert_ne(Survival.eat(s, "brambory"), "")
	s.player.food = 95.0
	s.add("pecene", 1)
	assert_ne(Survival.eat(s, "pecene"), "")
	assert_ne(Survival.eat(s, "maso"), "")
	assert_eq(s.count("pecene"), 1)

func test_k07_unava_a_pretizeni_zpomaluji() -> void:
	assert_almost_eq(Survival.speed(s), 3.45, 1e-6)
	s.player.fatigue = 0.5
	assert_almost_eq(Survival.speed(s), 3.45 * (1.0 - 0.225), 1e-6)
	s.add("srot", 7)
	assert_almost_eq(Survival.weight(s), 3.5, 1e-6)
	assert_almost_eq(Survival.speed(s), 3.45 * (1.0 - 0.225) * 0.68, 1e-6)

func test_sytost_klesa_a_nahore_se_leci() -> void:
	for dt in DTS:
		_new()
		s.player.health = 50.0
		_run(10.0, dt)
		assert_almost_eq(float(s.player.food), 90.0 - 0.6, 0.001)
		assert_eq(s.player.health, 50.0)
		_go(Day.deck_center(s.deck("p1")), "p1")
		_run(10.0, dt)
		assert_almost_eq(float(s.player.health), 70.0, 0.001)

func test_k08_smrt_vrati_rano_se_sytosti() -> void:
	_run(1.0)
	s.add("klady", 4)
	var day := s.day
	watch_signals(Hra)
	s.player.food = 0.01
	_run(1.0)
	assert_signal_emit_count(Hra, "died", 1)
	assert_ne(Hra.s, s, "načetl se jiný stav")
	assert_eq(Hra.s.day, day)
	assert_eq(Hra.s.count("klady"), 0, "ráno dříví ještě nebylo")
	assert_gt(float(Hra.s.player.health), 99.0)
	assert_gte(float(Hra.s.player.food), 60.0)

func test_smrt_zranenim_po_spani() -> void:
	Day.end_day(s)
	Day.sleep(s)
	_run(3.0)
	Survival.hurt(s, 500.0, "Zkouška.")
	assert_eq(Hra.s.day, 3)
	assert_eq(Hra.s.player.health, 80.0)

func test_odpocinek_jen_jednou_denne_a_jidlo_u_stolu() -> void:
	var table := _item("table", Vector2i(0, 4))
	var chair := _item("chair", Vector2i(2, 4))
	assert_false(table.is_empty())
	s.player.fatigue = 0.5
	_at(chair)
	assert_true(_act("rest:" + chair.id))
	assert_almost_eq(float(s.player.fatigue), 0.4, 1e-6)
	assert_true(_act("rest:" + chair.id), "sednout si jde znovu")
	assert_almost_eq(float(s.player.fatigue), 0.4, 1e-6)
	s.player.food = 30.0
	s.add("konzervy", 1)
	Survival.eat(s, "konzervy")
	assert_almost_eq(float(s.player.food), 85.0, 1e-6)
	_go(Vector3(0, 0, 2))
	_run(0.1)
	assert_eq(s.player.pose, "")

func test_zdrimnuti_ve_vlastni_posteli() -> void:
	var cot := _item("cot", Vector2i(0, 4), {"owner": "player"})
	s.player.fatigue = 0.5
	_at(cot)
	assert_eq(_find("nap:" + cot.id).duration, 3.0)
	assert_true(_act("nap:" + cot.id))
	assert_almost_eq(float(s.player.fatigue), 0.3, 1e-6)
	assert_false(_find("nap:" + cot.id).ok())

func test_regal_ulozit_vybrat_a_soucet() -> void:
	var shelf := _item("shelf", Vector2i(0, 4))
	s.add("klady", 3)
	s.add("vedro", 1)
	_at(shelf)
	assert_true(_act("store:" + shelf.id))
	assert_eq(s.count("klady"), 0)
	assert_eq(s.count("vedro"), 1)
	assert_eq(Survival.total(s, "klady"), 3)
	assert_eq(Survival.take(s, shelf.id, "klady", 10), 3)
	assert_eq(Survival.store(s, shelf.id, "klady", 2), 2)
	assert_eq(Survival.total(s, "klady"), 3)
	watch_signals(Hra)
	assert_true(_act("shelf:" + shelf.id))
	assert_signal_emitted_with_parameters(Hra, "screen_requested", ["regal:" + shelf.id])

func test_sklonovani() -> void:
	assert_eq(Survival.lack(s, {"prkna": 2, "klady": 1}), "Chybí 2 prkna, 1 kláda")
	assert_eq(Survival.lack(s, {"prkna": 5, "kameny": 1}), "Chybí 5 prken, kameny")
