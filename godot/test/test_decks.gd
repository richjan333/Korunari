extends GutTest

func _spec(tree: String, y: float, size: Vector2, from := "ground", kind := "", anchor := "center", side := 0) -> Dictionary:
	return {"tree": tree, "y": y, "size": size, "anchor": anchor, "side": side, "from": from, "kind": kind}

func _build(s: GameState, spec: Dictionary) -> String:
	var r := Decks.propose(s, spec)
	assert_true(r.ok, r.reason)
	return Decks.build(s, r.deck) if r.ok else ""

func test_kontrolni_ceny() -> void:
	var s := GameState.new()
	var a := Decks.propose(s, _spec("t2", 3.2, Vector2(2.5, 2.5)))
	assert_true(a.ok, a.reason)
	assert_eq(a.cost, {"prkna": 7, "klady": 1, "hrebiky": 1})
	var b := Decks.propose(s, _spec("t2", 3.2, Vector2(4, 4)))
	assert_true(b.ok, b.reason)
	assert_eq(b.cost, {"prkna": 13, "klady": 5, "hrebiky": 2})
	assert_eq(b.deck.braces.size(), 4)

func test_previs() -> void:
	var r := Decks.propose(GameState.new(), _spec("t2", 3.2, Vector2(5.5, 5.5)))
	assert_false(r.ok)
	assert_string_contains(r.reason, "Převis")

func test_kotveni_rohu_jako_dilna() -> void:
	var r := Decks.propose(GameState.new(), _spec("t0", 3.2, Vector2(3, 3), "ground", "", "corner", 0))
	assert_true(r.ok, r.reason)
	assert_almost_eq(r.deck.rect.position, GameState.workshop().rect.position, Vector2(0.001, 0.001))

func test_prekryv_a_kmen_na_okraji() -> void:
	var s := GameState.fresh()
	var r := Decks.propose(s, _spec("t0", 3.2, Vector2(2.5, 2.5)))
	assert_false(r.ok)
	assert_string_contains(r.reason, "Překrývá")

func test_dlouha_lavka() -> void:
	var r := Decks.propose(GameState.fresh(), _spec("t9", 3.2, Vector2(2.5, 2.5), "p1"))
	assert_false(r.ok)
	assert_string_contains(r.reason, "moc dlouhá")

func test_zebrik_ze_zeme_jen_nizko() -> void:
	var r := Decks.propose(GameState.fresh(), _spec("t2", 5.0, Vector2(2.5, 2.5)))
	assert_false(r.ok)
	assert_string_contains(r.reason, "Žebřík ze země")

func test_lavka_a_patro() -> void:
	var s := GameState.fresh()
	var b := _build(s, _spec("t2", 3.2, Vector2(2.5, 2.5), "p1"))
	assert_eq(s.deck(b).link.kind, "bridge")
	var c := _build(s, _spec("t2", 5.0, Vector2(2.5, 2.5), b))
	assert_eq(s.deck(c).link.kind, "ladder")
	var hole := Decks.hatch(s, s.deck(c))
	assert_true(hole.has_area(), "žebřík na patro nad plošinou vede průlezem")
	assert_false(Nav.can_stand(s, c, hole.get_center()))
	assert_eq(Decks.holes(s, c).size(), 1)
	assert_eq(Decks.mouths(s, b).size(), 2)
	assert_ne(Decks.why_not_remove(s, b), "")
	assert_ne(Decks.why_not_remove(s, "p1"), "")
	var near := Nav.ladders_near(s, b, s.deck(c).link.a)
	assert_eq(near.size(), 1)
	assert_eq(near[0].to_deck, c)
	assert_true(Nav.can_stand(s, c, Vector2(near[0].to.x, near[0].to.z)))

func test_zebrik_pres_okraj() -> void:
	var s := GameState.new()
	var a := _build(s, _spec("t2", 3.2, Vector2(3.5, 3.5)))
	var b := _build(s, _spec("t2", 5.0, Vector2(1.5, 1.5), a))
	assert_true(b != "")

func test_strecha_pod_patrem() -> void:
	var s := GameState.fresh()
	var b := _build(s, _spec("t2", 3.2, Vector2(2.5, 2.5), "p1"))
	assert_eq(Decks.roof_cost(s, "p1"), {"klady": 2, "plachty": 1})
	assert_eq(Decks.roof_cost(s, b), {"klady": 2, "prkna": 2, "plachty": 1})
	var id := Furniture.place(s, b, "crate", Vector2i(0, 0), 0)
	assert_false(Decks.covered(s, b, s.find_item(id).item))
	assert_eq(Decks.roof_parts(s, b).size(), 1)
	var c := _build(s, _spec("t2", 5.0, Vector2(2.5, 2.5), b))
	assert_true(Decks.roof_parts(s, b).is_empty())
	assert_true(Decks.covered(s, b, s.find_item(id).item))
	assert_ne(Decks.roof_why_not(s, b), "")
	assert_eq(Decks.roof_why_not(s, c), "")
	Decks.set_roof(s, "p1")
	assert_eq(Decks.roof_cost(s, "p1").prkna, 2)

func test_zbourani_vrati_nabytek() -> void:
	var s := GameState.fresh()
	var b := _build(s, _spec("t2", 3.2, Vector2(2.5, 2.5), "p1"))
	var shelf := Furniture.place(s, b, "shelf", Vector2i(0, 0), 0)
	assert_ne(shelf, "")
	s.find_item(shelf).item.data.goods = {"prkna": 1}
	assert_ne(Decks.why_not_remove(s, b), "")
	assert_ne(Furniture.remove(s, shelf), "")
	s.find_item(shelf).item.data.goods = {}
	Decks.remove(s, b)
	assert_true(s.deck(b).is_empty())
	assert_eq(s.stock.shelf, 1)
