extends GutTest

const BRIDGE := {"tree": "t2", "y": 3.2, "size": Vector2(2.5, 2.5), "from": "p1"}

var s: GameState
var marta: Dictionary

func before_each() -> void:
	_new_state()

func _new_state() -> void:
	s = GameState.fresh()
	s.day = 3
	s.player.deck = "p1"
	s.player.pos = Vector3(-1.5, 3.2, -1.0)
	s.flags.beds_done = true
	s.flags.saw_built = true
	Hra.start(s)
	Hra.running = false
	marta = People.make("marta", Vector3(-1.5, 3.2, -1.5), "p1")
	s.people.append(marta)

func _run(seconds: float, dt := 1.0 / 30.0) -> void:
	for i in roundi(seconds / dt):
		Hra.step(dt)

func _until(cond: Callable, limit := 90.0, dt := 1.0 / 30.0) -> bool:
	var t := 0.0
	while t < limit:
		if cond.call():
			return true
		Hra.step(dt)
		t += dt
	return false

func _shelf(goods: Dictionary) -> Dictionary:
	var id := Furniture.place(s, "p1", "shelf", Vector2i(0, 3), 0)
	assert_ne(id, "")
	var data: Dictionary = s.find_item(id).item.data
	data.goods = goods
	return data.goods

func test_plosina_s_mostem_plati_az_pri_dokonceni() -> void:
	var p := Decks.propose(s, BRIDGE)
	var cost: Dictionary = p.cost
	for k: String in cost:
		s.add(k, int(cost[k]))
	assert_eq(Work.order_deck(s, BRIDGE), "")
	var deck: Dictionary = s.decks[-1]
	assert_false(deck.built)
	assert_eq(deck.link.kind, "bridge")
	assert_eq(s.count("prkna"), int(cost.prkna), "při objednání nic neubylo")
	_run(1.0)
	assert_eq(Work.list(s)[0].status, "pracuje se")
	assert_eq(Work.list(s)[0].worker, "marta")
	assert_eq(s.count("prkna"), int(cost.prkna))
	assert_true(_until(func() -> bool: return deck.built))
	assert_eq(s.orders.size(), 0)
	_run(10.0)
	for k: String in cost:
		assert_eq(s.count(k), 0, k)
	assert_true(Nav.reachable(s, "", deck.id))

func test_bez_materialu_preskoci_a_udela_dalsi() -> void:
	s.add("prkna", 2)
	assert_eq(Work.order_item(s, "table", "p1", Vector2i(0, 3), 0), "")
	assert_eq(Work.order_item(s, "crate", "p1", Vector2i(4, 0), 0), "")
	var crate: String = s.orders[1].item
	assert_eq(Work.list(s)[0].missing, "Chybí prkna 1 ks")
	assert_true(_until(func() -> bool: return s.find_item(crate).item.built))
	assert_eq(s.count("prkna"), 0)
	assert_eq(s.orders.size(), 1)
	assert_eq(Work.list(s)[0].status, "čeká")

func test_material_z_regalu_ma_prednost() -> void:
	var goods := _shelf({"prkna": 2})
	s.add("prkna", 2)
	assert_eq(Work.order_item(s, "crate", "p1", Vector2i(4, 0), 0), "")
	assert_true(_until(func() -> bool: return s.orders.is_empty()))
	assert_eq(int(goods.prkna), 0)
	assert_eq(s.count("prkna"), 2)

func test_zruseni_a_poradi() -> void:
	assert_eq(Work.order_item(s, "crate", "p1", Vector2i(4, 0), 0), "")
	assert_eq(Work.order_deck(s, BRIDGE), "")
	var second: String = s.orders[1].id
	Work.move_up(s, second)
	assert_eq(s.orders[0].id, second)
	Work.cancel(s, second)
	assert_eq(s.decks.size(), 1)
	Work.cancel(s, s.orders[0].id)
	assert_eq(s.decks[0].items.size(), 0)
	assert_eq(s.orders.size(), 0)
	assert_eq(s.stock.size(), 0)

func test_objednavka_drzi_misto_a_zablokovany_kus_se_presune() -> void:
	s.add("prkna", 2)
	assert_eq(Work.order_item(s, "crate", "p1", Vector2i(4, 0), 0), "")
	assert_ne(Work.order_item(s, "crate", "p1", Vector2i(4, 0), 0), "")
	var id: String = s.orders[0].item
	s.decks[0].items.append({"id": "x", "type": "crate", "cell": Vector2i(4, 0), "rot": 0, "built": true, "data": {}})
	assert_true(_until(func() -> bool: return s.orders.is_empty()))
	var it: Dictionary = s.find_item(id).item
	assert_true(it.built)
	assert_ne(it.cell, Vector2i(4, 0))

func test_strecha_a_zvlastni_ceny_prvnich_kusu() -> void:
	s.add("klady", 3)
	s.add("plachty", 1)
	s.add("kameny", 1)
	assert_eq(Work.order_roof(s, "p1"), "")
	assert_ne(Work.order_roof(s, "p1"), "")
	assert_eq(Work.order_item(s, "fire", "p1", Vector2i(0, 4), 0), "")
	assert_true(_until(func() -> bool: return s.orders.is_empty()))
	assert_true(s.deck("p1").roof)
	assert_eq([s.count("klady"), s.count("plachty"), s.count("kameny")], [0, 0, 0])

func test_v_noci_se_nepracuje() -> void:
	s.add("prkna", 2)
	assert_eq(Work.order_item(s, "crate", "p1", Vector2i(4, 0), 0), "")
	s.phase = "night"
	_run(20.0)
	assert_eq(s.orders.size(), 1)
	assert_eq(s.orders[0].worker, "")
	assert_eq(s.count("prkna"), 2)

func _duo(dt: float) -> Array:
	_new_state()
	var jirka := People.make("jirka", Vector3(-2.0, 3.2, -0.8), "p1")
	jirka.role = "volno"
	s.people.append(jirka)
	s.add("prkna", 9)
	for cell: Vector2i in [Vector2i(0, 3), Vector2i(0, 5), Vector2i(5, 0), Vector2i(5, 2)]:
		assert_eq(Work.order_item(s, "crate", "p1", cell, 0), "")
	var both := false
	var clash := false
	for i in roundi(60.0 / dt):
		Hra.step(dt)
		var taken: Array = []
		for p: Dictionary in s.people:
			if p.job.has("order"):
				clash = clash or taken.has(p.job.order)
				taken.append(p.job.order)
		both = both or taken.size() == 2
		assert(s.count("prkna") >= 0)
	assert_true(both, "oba staví najednou")
	assert_false(clash, "nikdy stejnou zakázku")
	return [s.orders.size(), s.count("prkna"), s.items_of("crate").size()]

func test_jirka_stavi_soubezne_a_nezalezi_na_dt() -> void:
	var a := _duo(1.0 / 30.0)
	var b := _duo(1.0 / 120.0)
	assert_eq(a, [0, 1, 4])
	assert_eq(b, a)

func test_dva_nezaplati_stejny_material() -> void:
	var jirka := People.make("jirka", Vector3(-2.0, 3.2, -0.8), "p1")
	jirka.role = "volno"
	s.people.append(jirka)
	s.add("prkna", 2)
	assert_eq(Work.order_item(s, "crate", "p1", Vector2i(0, 3), 0), "")
	assert_eq(Work.order_item(s, "crate", "p1", Vector2i(5, 0), 0), "")
	_run(1.0)
	assert_eq(s.orders.filter(func(o: Dictionary) -> bool: return o.worker != "").size(), 1)
	_run(40.0)
	assert_eq(s.count("prkna"), 0)
	assert_eq(s.items_of("crate").size(), 1)
