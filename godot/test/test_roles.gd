extends GutTest

var s: GameState

func before_each() -> void:
	s = GameState.fresh()
	s.day = 3
	s.clock = 10.0
	s.player.deck = "p1"
	s.player.pos = Vector3(-1.5, 3.2, -1.0)
	Hra.start(s)
	Hra.running = false

func _run(seconds: float, dt := 1.0 / 30.0) -> void:
	for i in roundi(seconds / dt):
		Hra.step(dt)

func _item(type: String, cell: Vector2i) -> Dictionary:
	var id := Furniture.place(s, "p1", type, cell, 0)
	assert_ne(id, "", type)
	return s.find_item(id).item

func _add(id: String, role: String) -> Dictionary:
	var p := People.make(id, Vector3(-1.5, 3.2, -1.5), "p1")
	p.role = role
	s.people.append(p)
	return p

func test_role_a_sila() -> void:
	_add("kaja", "volno")
	var ota := _add("ota", "volno")
	var lenka := _add("lenka", "volno")
	_add("marta", "volno")
	assert_ne(Roles.set_role(s, "marta", "drevo"), "")
	assert_ne(Roles.set_role(s, "kaja", "drevo"), "")
	assert_ne(Roles.set_role(s, "kaja", "lov"), "")
	assert_eq(Roles.set_role(s, "kaja", "zahrada"), "")
	assert_eq(Roles.set_role(s, "ota", "hlidka"), "")
	assert_eq(Roles.strength(s, ota), 3)
	assert_eq(Roles.guard_points(s), 2)
	ota.mood = 30.0
	assert_eq(Roles.strength(s, ota), 2)
	assert_eq(Roles.guard_points(s), 1)
	Roles.set_role(s, "lenka", "hlidka")
	assert_eq(Roles.guard_points(s), 2, "nejvýš 2")
	lenka.hungry = 1
	assert_eq(Roles.strength(s, lenka), 2)

func _wood(dt: float) -> Array:
	before_each()
	var saw := _item("saw", Vector2i(0, 4))
	var jirka := _add("jirka", "drevo")
	var carried := false
	var on_ground := false
	for i in roundi(150.0 / dt):
		Hra.step(dt)
		carried = carried or jirka.carry == "log"
		on_ground = on_ground or jirka.deck == ""
	assert_true(carried and on_ground, "chodí na zem a nosí")
	var left := 0
	for n: int in s.piles:
		left += n
	return [int(saw.data.get("logs", 0)), 36 - left]

func test_drevo_nosi_klady_ke_kozliku() -> void:
	var a := _wood(1.0 / 30.0)
	assert_eq(a, [6, 6], "síla 3 → 6 klád")
	assert_eq(_wood(1.0 / 120.0), a)

func test_krysy_u_hromady() -> void:
	var jirka := _add("jirka", "drevo")
	for i in 200: # krysy drží u hromad, jinak by samy utekly
		s.threats.clear()
		for q: Vector2 in WorldMap.LOG_PILES:
			s.threats.append(Threats._new(s, "rat", Vector3(q.x, 0, q.y), 2, "idle"))
		_run(0.1)
	assert_eq(jirka.deck, "p1")

func test_kuchyne_pece_rano() -> void:
	var shelf := _item("shelf", Vector2i(3, 0))
	shelf.data.goods = {"brambory": 3, "klady": 2}
	var vera := _add("vera", "kuchyne")
	_add("marta", "volno")
	var report: Array[String] = []
	Roles.morning(s, report)
	assert_eq(int(shelf.data.goods.pecene), 2, "jedna brambora zůstane")
	assert_eq(int(shelf.data.goods.brambory), 1)
	assert_eq(int(shelf.data.goods.klady), 1)
	assert_eq(report.size(), 1)
	shelf.data.goods.brambory = 9
	vera.role = "volno"
	Roles.morning(s, report)
	assert_eq(int(shelf.data.goods.pecene), 3, "porcí dost pro všechny (3 lidé)")

func test_zahrada_sklidi_zasadi_zalije() -> void:
	var shelf := _item("shelf", Vector2i(3, 0))
	shelf.data.goods = {"voda": 1, "osivo": 1}
	var ripe := _item("planter", Vector2i(0, 3))
	ripe.data.planted = true
	ripe.data.grow = 1.0
	var ruzena := _add("ruzena", "zahrada")
	var poses := {}
	for i in 1200:
		Hra.step(1.0 / 30.0)
		poses[ruzena.pose] = true
	assert_true(poses.has("harvest") and poses.has("plant") and poses.has("water"), "práce je vidět")
	assert_eq(int(shelf.data.goods.brambory), 4)
	assert_true(ripe.data.planted and ripe.data.watered)
	assert_eq(int(shelf.data.goods.voda), 0)
	assert_eq(int(ruzena.done), 3, "síla 3 úkony")

func test_sber_a_lov() -> void:
	var shelf := _item("shelf", Vector2i(3, 0))
	var a := _add("ota", "sber")
	var b := _add("lenka", "lov")
	var ground := false
	for i in 2700:
		Hra.step(1.0 / 30.0)
		ground = ground or a.deck == ""
	assert_true(ground)
	assert_eq(int(shelf.data.goods.get("korinky", 0)), 1)
	assert_eq(int(shelf.data.goods.get("maso", 0)), 1)
	assert_true(b.job.is_empty())
