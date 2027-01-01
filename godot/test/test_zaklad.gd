extends GutTest

func test_ulozeni_stavu_je_presne() -> void:
	var s := GameState.fresh()
	s.add("klady", 3)
	s.decks[0].items.append({"id": "i1", "type": "fire", "cell": Vector2i(3, 3), "rot": 0, "built": true, "data": {"fuel": 0.5}})
	var t := GameState.from_dict(bytes_to_var(var_to_bytes(s.to_dict())))
	assert_eq(t.to_dict(), s.to_dict())

func test_plateni_vse_nebo_nic() -> void:
	var s := GameState.fresh()
	s.add("prkna", 2)
	assert_false(s.pay({"prkna": 2, "klady": 1}))
	assert_eq(s.count("prkna"), 2)
	assert_eq(GameState.missing_text(s.missing({"prkna": 3})), "Chybí prkna 1 ks")

func test_stromy_nejsou_v_cestach() -> void:
	var n := WorldMap.trees().size()
	gut.p("stromů: %d" % n)
	assert_gt(n, 250)
	for p: Vector2 in WorldMap.SITES.values():
		for t in WorldMap.trees():
			if not t.build:
				assert_gt(p.distance_to(t.pos), 1.5)

func test_hrac_se_zastavi_o_kmen_a_okraj() -> void:
	var s := GameState.fresh()
	var r := Nav.move(s, "", Vector3(-2.73, 0, -1.5), Vector2(0, -1))
	assert_gt(Vector2(r.pos.x, r.pos.z).distance_to(WorldMap.MAIN_TREE), 0.8)
	assert_false(Nav.can_stand(s, "p1", Vector2(0, 0)))

func test_ohniste_se_vejde_na_dilnu() -> void:
	var s := GameState.fresh()
	var spot := Furniture.free_spot(s, "p1", "fire")
	assert_false(spot.is_empty())
	assert_ne(Furniture.place(s, "p1", "fire", spot.cell, spot.rot), "")
	assert_ne(Furniture.why_not(s, "p1", "fire", spot.cell, spot.rot), "")
