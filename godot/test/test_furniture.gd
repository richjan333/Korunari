extends GutTest

func test_usti_zebriku_je_volne() -> void:
	var s := GameState.fresh()
	assert_eq(Furniture.why_not(s, "p1", "crate", Vector2i(5, 5), 0), "Tady ústí žebřík.")

func test_zablokovany_pruchod() -> void:
	var s := GameState.fresh()
	# kus v rohu a bedýnky, které by ho uzavřely
	assert_ne(Furniture.place(s, "p1", "crate", Vector2i(5, 0), 0), "")
	assert_eq(Furniture.why_not(s, "p1", "crate", Vector2i(4, 0), 0), "")
	assert_ne(Furniture.place(s, "p1", "crate", Vector2i(4, 0), 0), "")
	assert_eq(Furniture.why_not(s, "p1", "crate", Vector2i(5, 1), 0), Furniture.BLOCKED)
	# židle se obejít nemusí, takže bedýnka v rohu zůstane dosažitelná
	assert_eq(Furniture.why_not(s, "p1", "chair", Vector2i(5, 1), 0), "")

func test_presun_odstraneni_a_stani() -> void:
	var s := GameState.fresh()
	var id := Furniture.place(s, "p1", "table", Vector2i(3, 3), 0)
	assert_ne(id, "")
	assert_false(Furniture.cell_free_for_walk(s, "p1", Vector2i(3, 3)))
	assert_ne(Furniture.move_item(s, id, Vector2i(9, 9), 0), "")
	assert_eq(Furniture.move_item(s, id, Vector2i(4, 1), 0), "")
	assert_true(Furniture.cell_free_for_walk(s, "p1", Vector2i(3, 3)))
	var p := Furniture.stand_point(s, "p1", id)
	assert_true(Nav.can_stand(s, "p1", Vector2(p.x, p.z)))
	assert_lt(p.distance_to(GameState.item_center(s.deck("p1"), s.find_item(id).item)), 1.0)
	assert_eq(Furniture.remove(s, id), "")
	assert_eq(s.stock.table, 1)

func test_nejblizsi_misto() -> void:
	var s := GameState.fresh()
	var spot := Furniture.free_spot(s, "p1", "bunk", Vector2(-0.5, -3.3))
	assert_false(spot.is_empty())
	assert_eq(Furniture.why_not(s, "p1", "bunk", spot.cell, spot.rot), "")
