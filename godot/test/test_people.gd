extends GutTest

var s: GameState
var asked: Dictionary = {}

func before_each() -> void:
	_new_state()
	asked = {}
	Hra.dialog.connect(_on_dialog)

func after_each() -> void:
	Hra.dialog.disconnect(_on_dialog)

func _on_dialog(d: Dictionary) -> void:
	asked = d

func _new_state() -> void:
	s = GameState.fresh()
	s.day = 4
	s.clock = 6.0
	s.player.deck = "p1"
	s.player.pos = Vector3(-1.5, 3.2, -1.0)
	s.flags.beds_done = true
	s.flags.saw_built = true
	Hra.start(s)
	Hra.running = false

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

func _item(type: String, cell: Vector2i, rot := 0) -> Dictionary:
	var id := Furniture.place(s, "p1", type, cell, rot)
	assert_ne(id, "", type)
	return s.find_item(id).item

func _add(id: String, x := -1.5, z := -1.5) -> Dictionary:
	var p := People.make(id, Vector3(x, 3.2, z), "p1")
	s.people.append(p)
	return p

func _state(id: String) -> String:
	return s.person(id).get("state", "")

func test_od_dne_4_prijde_jirka_a_bez_luzka_ho_nelze_prijmout() -> void:
	s.day = 3
	_run(5.0)
	assert_true(s.people.is_empty())
	s.day = 4
	_run(1.0)
	assert_eq(_state("jirka"), "coming")
	assert_true(_until(func() -> bool: return _state("jirka") == "waiting"))
	assert_eq(s.people.size(), 1, "jeden host naráz")
	assert_eq(People.goal(s).order, 100)
	People.talk(s, "jirka")
	assert_ne(asked.options[0].reason, "")
	asked.options[0].run.call()
	assert_eq(_state("jirka"), "waiting")
	assert_eq(People.goal(s).order, 101)
	var bunk := _item("bunk", Vector2i(5, 0))
	assert_eq(People.capacity(s), 4)
	People.talk(s, "jirka")
	assert_eq(asked.options[0].reason, "")
	asked.options[0].run.call()
	var jirka := s.person("jirka")
	assert_eq(jirka.state, "here")
	assert_eq(jirka.bed, bunk.id)
	assert_eq(jirka.role, "drevo")
	assert_eq(bunk.data.beds[0], "jirka")
	assert_eq(People.count_here(s), 2)
	_run(5.0)
	assert_true(People.guest(s).is_empty(), "další nejdřív za 2 dny")
	s.day = 6
	_run(1.0)
	assert_eq(People.guest(s).id, "vera")

func test_odmitnuty_prijde_nejdriv_za_dva_dny() -> void:
	assert_true(_until(func() -> bool: return _state("jirka") == "waiting"))
	People.reject(s, "jirka")
	assert_true(_until(func() -> bool: return s.person("jirka").is_empty()))
	assert_true(People.guest(s).is_empty(), "dnes už nikdo")
	s.day = 5
	_run(1.0)
	assert_eq(People.guest(s).id, "vera")

func test_porce_z_regalu_a_stolovani() -> void:
	var shelf := _item("shelf", Vector2i(3, 0))
	shelf.data.goods = {"korinky": 1, "pecene": 1}
	var marta := _add("marta")
	s.clock = s.day_length() * 0.4
	assert_true(_until(func() -> bool: return marta.ate == 4 and marta.job.is_empty()))
	assert_eq(int(shelf.data.goods.pecene), 0, "pečená má přednost")
	assert_eq(int(shelf.data.goods.korinky), 1)
	assert_eq(marta.mood, 50.0, "vestoje +5 -5")
	_item("table", Vector2i(2, 3))
	var chair := _item("chair", Vector2i(2, 5))
	marta.ate = 0
	assert_true(_until(func() -> bool: return marta.ate == 4 and marta.pose == "eat"))
	assert_eq(marta.mood, 55.0)
	var at := GameState.item_center(s.deck("p1"), chair)
	assert_lt((marta.pos as Vector3).distance_to(at), 0.25, "sedí na židli")
	var start := s.time
	assert_true(_until(func() -> bool: return marta.job.is_empty()))
	assert_almost_eq(s.time - start, 8.0, 0.2)

func test_tri_hladove_dny_a_navrat_marta_zustane() -> void:
	var bunk := _item("bunk", Vector2i(5, 0))
	var vera := _add("vera")
	var marta := _add("marta", -2.0, -1.0)
	for day in [5, 6, 7]:
		s.day = day
		var report: Array[String] = []
		People.morning(s, report)
	assert_eq(marta.state, "here")
	assert_eq(marta.hungry, 3)
	assert_eq(marta.mood, 20.0)
	assert_eq(vera.state, "away")
	assert_true(_until(func() -> bool: return vera.state == "left"))
	var shelf := _item("shelf", Vector2i(0, 4))
	shelf.data.goods = {"konzervy": 2}
	_run(3.0)
	assert_eq(vera.state, "left", "porcí musí být o jednu víc než lidí")
	shelf.data.goods.konzervy = 5
	assert_true(_until(func() -> bool: return vera.state == "here"))
	assert_eq(vera.bed, bunk.id)

func test_vecer_u_ohne() -> void:
	var fire := _item("fire", Vector2i(0, 4))
	var a := _add("marta")
	var b := _add("vera", -2.5, -1.0)
	a.ate = 4
	b.ate = 4
	s.add("klady", 1)
	s.clock = s.day_length() * 0.87
	assert_true(_until(func() -> bool: return a.mood == 56.0 and b.mood == 56.0))
	assert_gt(float(fire.data.fuel), 0.5, "vyhaslé zapálí")
	assert_eq(s.count("klady"), 0)
	assert_true(String(a.pose).begins_with("sit"))
	assert_gt((a.pos as Vector3).distance_to(b.pos), 0.3)
	_run(20.0)
	assert_eq(a.mood, 56.0, "jen jednou za den")

func test_spanek_v_luzku() -> void:
	var bunk := _item("bunk", Vector2i(5, 0))
	var vera := _add("vera")
	vera.ate = 4
	_run(0.2)
	assert_eq(vera.bed, bunk.id)
	s.phase = "night"
	assert_true(_until(func() -> bool: return vera.pose == "sleep"))
	s.phase = "day"
	_run(0.2)
	assert_eq(vera.pose, "idle")
	assert_true(Nav.can_stand(s, "p1", Vector2(vera.pos.x, vera.pos.z)))

func test_ranni_prinosy() -> void:
	s.player.food = 50.0
	s.player.health = 50.0
	for id: String in ["vera", "hruby", "bohous", "ruzena"]:
		var p := _add(id)
		p.ate = 4
		p.joined = 1
	var planter := _item("planter", Vector2i(0, 4))
	planter.data.planted = true
	s.day = 5
	var report: Array[String] = []
	People.morning(s, report)
	assert_eq(s.player.food, 60.0)
	assert_eq(s.player.health, 65.0)
	assert_eq(s.count("prkna"), 1)
	assert_true(planter.data.watered)

func test_deset_lidi_osm_plosin_je_rychlych() -> void:
	for spec: Dictionary in [
			{"tree": "t2", "y": 3.2, "size": Vector2(2.5, 2.5), "from": "p1"},
			{"tree": "t1", "y": 3.2, "size": Vector2(3, 3), "from": "p1"},
			{"tree": "t3", "y": 3.2, "size": Vector2(3, 3), "from": "p1"},
			{"tree": "t5", "y": 3.2, "size": Vector2(3, 3), "from": "ground"},
			{"tree": "t7", "y": 3.2, "size": Vector2(3, 3), "from": "ground"},
			{"tree": "t13", "y": 3.2, "size": Vector2(3, 3), "from": "ground"},
			{"tree": "t12", "y": 3.2, "size": Vector2(3, 3), "from": "ground"},
			{"tree": "t10", "y": 3.2, "size": Vector2(3, 3), "from": "ground"},
			{"tree": "t11", "y": 3.2, "size": Vector2(3, 3), "from": "ground"}]:
		var p := Decks.propose(s, spec)
		if p.ok and s.decks.size() < 8:
			Decks.build(s, p.deck)
	assert_eq(s.decks.size(), 8)
	var shelf := _item("shelf", Vector2i(3, 0))
	shelf.data.goods = {"konzervy": 20, "klady": 40}
	var spot := Furniture.free_spot(s, "p1", "fire")
	_item("fire", spot.cell, spot.rot).data.fuel = 1.0
	Furniture.place(s, s.decks[1].id, "saw", Furniture.free_spot(s, s.decks[1].id, "saw").cell, Furniture.free_spot(s, s.decks[1].id, "saw").rot)
	_add("marta")
	var i := 0
	for id: String in People.ORDER:
		var p := _add(id, -1.5 - 0.1 * i)
		p.role = ["drevo", "zahrada", "sber", "lov", "hlidka"][i % 5] if id != "kaja" else "volno"
		i += 1
	assert_eq(s.people.size(), 10)
	var steps := 3600
	# měří se jen pravidla lidí; réžii Hra.step (hledání funkcí modulů) tu nepočítáme
	var spent := 0
	for n in steps:
		s.clock = fmod(s.time * 4.0, s.day_length() * 0.95)
		s.time += 1.0 / 30.0
		var t0 := Time.get_ticks_usec()
		People.tick(s, 1.0 / 30.0)
		Marta.tick(s, 1.0 / 30.0)
		Work.tick(s, 1.0 / 30.0)
		Roles.tick(s, 1.0 / 30.0)
		spent += Time.get_ticks_usec() - t0
	var ms := spent / 1000.0 / steps
	gut.p("průměrný krok %.3f ms" % ms)
	assert_lt(ms, 1.5)
	for k: String in shelf.data.goods:
		assert_true(int(shelf.data.goods[k]) >= 0, k)
