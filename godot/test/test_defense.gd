extends GutTest

func _night(s: GameState, day: int) -> Array[String]:
	s.day = day + 1
	var report: Array[String] = []
	Defense.morning(s, report)
	return report

func test_rozvrh_a_sily() -> void:
	var got: Array[int] = []
	for i in 9:
		got.append(Defense.raid_strength(7 + 3 * i))
	assert_eq(got, [2, 2, 3, 3, 4, 4, 5, 5, 6] as Array[int])
	assert_false(Defense.raid_day(4))
	assert_false(Defense.raid_day(8))
	assert_eq(Defense.raid_strength(8), 0)
	assert_eq(Defense.raid_strength(100), 6)

func test_mista_jsou_mimo_cestu_a_volna() -> void:
	var s := GameState.fresh()
	var foot: Vector3 = s.deck("p1").link.a
	for key: String in Defense.PARTS:
		var p := Defense.spot(s, key)
		var flat := Vector2(p.x, p.z)
		assert_true(Nav.can_stand(s, "", flat), key)
		var on_path := Geometry2D.get_closest_point_to_segment(flat, Vector2(foot.x, foot.z), Decks.CAMP)
		assert_gt(flat.distance_to(on_path), 0.8, key)

func test_stavba_a_oprava() -> void:
	var s := GameState.fresh()
	s.player.pos = Defense.spot(s, "kuly")
	s.day = 4
	assert_eq(Defense.actions(s).size(), 0)
	s.day = 5
	var a := Defense.actions(s)[0]
	assert_eq(a.id, "defense_kuly")
	assert_false(a.ok())
	s.add("klady", 5)
	a = Defense.actions(s)[0]
	assert_true(a.ok())
	a.run.call(s)
	assert_eq(s.defense.kuly, 3)
	assert_eq(s.count("klady"), 2)
	assert_eq(Defense.points(s), 3)
	assert_eq(Defense.actions(s).size(), 0, "plné se neopravuje")
	s.defense.kuly = 1
	assert_true(Defense.work(s, "kuly"))
	assert_eq(s.defense.kuly, 2)
	assert_eq(s.count("klady"), 1)
	s.phase = "night"
	assert_false(Defense.work(s, "kuly"))

func test_den_7_s_kuly_ubraneno() -> void:
	var s := GameState.fresh()
	s.defense.kuly = 3
	s.add("prkna", 10)
	var report := _night(s, 7)
	assert_eq(s.defense.kuly, 2)
	assert_eq(s.count("prkna"), 10)
	assert_string_contains(report[0], "zastavila")
	assert_eq(_night(s, 7).filter(func(r: String) -> bool: return r.contains("zastavila")).size(), 0, "noc se nevyhodnotí dvakrát")

func test_silny_najezd_ubere_dva_body() -> void:
	var s := GameState.fresh()
	s.defense = {"kuly": 3, "poplach": 2, "zabrana": 3}
	_night(s, 25) # síla 5
	assert_eq(Defense.points(s), 6)

func test_prunik_bez_obrany() -> void:
	var s := GameState.fresh()
	var marta := People.make("marta", Vector3.ZERO, "")
	marta.merge({"mood": 50.0, "state": "here"}, true)
	s.people.append(marta)
	var id := Furniture.place(s, "p1", "shelf", Vector2i(0, 4), 0)
	assert_ne(id, "")
	var goods: Dictionary = s.find_item(id).item.data.goods
	goods["prkna"] = 3
	goods["konzervy"] = 1
	s.add("prkna", 7)
	s.add("klady", 3)
	s.add("brambory", 5)
	var report := _night(s, 7) # rozdíl 2
	assert_eq(int(goods.prkna) + s.count("prkna"), 8)
	assert_eq(s.count("klady"), 2, "nikdy víc než polovina")
	assert_eq(s.count("brambory") + int(goods.konzervy), 4)
	assert_eq(s.people[0].mood, 42.0)
	assert_string_contains(report[0], "Zmizelo: 2 prkna, 1 kláda, 2 porce jídla.")

func test_varovani_dva_dny_predem() -> void:
	var s := GameState.fresh()
	s.day = 4
	assert_eq(Defense.warning(s), "")
	s.day = 5
	assert_string_contains(Defense.warning(s), "Za 2 dny")
	assert_string_contains(Defense.warning(s), "síla 2")
	s.day = 7
	assert_string_contains(Defense.warning(s), "Dnes")
	assert_eq(Defense.goal(s).order, 80)
	s.defense.kuly = 3
	assert_true(Defense.goal(s).is_empty())
	s.day = 8
	assert_eq(Defense.warning(s), "Za 2 dny v noci čekej nájezd (síla 2). Obrana 3. Stačí to.")
