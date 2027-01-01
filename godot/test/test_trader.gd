extends GutTest

func _ids(s: GameState) -> Array:
	return Trader.offers(s).map(func(o: Dictionary) -> String: return o.id)

func test_navstevy_a_stridani() -> void:
	var s := GameState.fresh()
	s.day = 5
	assert_false(Trader.here(s))
	assert_eq(Trader.offers(s).size(), 0)
	s.day = 6
	assert_true(Trader.here(s))
	assert_eq(_ids(s), ["A", "D", "F", "G", "H"])
	s.day = 9
	assert_eq(_ids(s), ["B", "C", "E", "G", "F"])
	s.day = 12
	assert_eq(_ids(s), ["A", "C", "D", "F", "H"])
	s.day = 15
	assert_eq(_ids(s), ["A", "D", "F", "G", "H"])
	s.phase = "night"
	assert_false(Trader.here(s))

func test_vymena_a_limity() -> void:
	var s := GameState.fresh()
	s.day = 6
	assert_string_contains(Trader.trade(s, "A"), "Chybí")
	s.add("prkna", 20)
	for i in 3:
		assert_eq(Trader.trade(s, "A"), "")
	assert_eq(s.count("hrebiky"), 12)
	assert_eq(s.count("prkna"), 11)
	assert_eq(Trader.trade(s, "A"), "Dnes už vyprodáno.")
	assert_eq(Trader.offers(s)[0].left, 0)
	assert_eq(Trader.trade(s, "B"), "Tohle dnes nenabízí.")
	s.day = 12
	assert_eq(Trader.offers(s)[0].left, 3)
	assert_eq(Trader.trade(s, "A"), "")
	assert_eq(Trader.offers(s)[0].left, 2)

func test_akce_a_ranni_hlaseni() -> void:
	var s := GameState.fresh()
	s.day = 6
	s.player.pos = Trader.POS + Vector3(0.5, 0, 0)
	var a := Trader.actions(s)[0]
	assert_eq(a.label, "Obchodovat")
	watch_signals(Hra)
	a.run.call(s)
	assert_signal_emitted_with_parameters(Hra, "screen_requested", ["obchod"])
	var report: Array[String] = []
	Trader.morning(s, report)
	assert_eq(report.size(), 1)
