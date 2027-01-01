extends GutTest
## Stavby: modely nábytku se vejdou do buněk, ohně jsou všude stejné, přestavuje se jen změněné.

const TOL := 0.06

func after_each() -> void:
	Hra.s = null
	Hra.running = false

## Obálka pevných sítí (bez plamene a částic) v souřadnicích uzlu root.
func _aabb(root: Node3D, node: Node = null, xf := Transform3D.IDENTITY) -> AABB:
	var out := AABB()
	var at := node if node else root
	if at is MeshInstance3D and at.name != "Flame":
		out = xf * (at as MeshInstance3D).mesh.get_aabb()
	for c in at.get_children():
		if c is Node3D:
			var b := _aabb(root, c, xf * (c as Node3D).transform)
			if b.size != Vector3.ZERO:
				out = b if out.size == Vector3.ZERO else out.merge(b)
	return out

func _full_data(type: String) -> Dictionary:
	var d := Furniture.default_data(type)
	match type:
		"fire", "cauldron": d.fuel = 1.0
		"shelf": for k: String in Balance.GOODS: d.goods[k] = 9
		"planter": d.merge({"planted": true, "grow": 1.0}, true)
		"collector": d.water = 6
		"battery": d.charge = 1.0
	return d

func test_kazdy_kus_se_vejde_do_svych_bunek() -> void:
	for type: String in Balance.FURNITURE:
		var n := FurnitureModels.create(type)
		add_child_autofree(n)
		# regál pojme devět druhů naráz; zbylé druhy se zkoušejí po devíticích
		var datas := [_full_data(type)]
		if type == "shelf":
			datas.clear()
			var keys: Array = Balance.GOODS.keys()
			for i in range(0, keys.size(), 9):
				var goods := {}
				for k: String in keys.slice(i, i + 9):
					goods[k] = 9
				datas.append({"goods": goods})
		for data: Dictionary in datas:
			FurnitureModels.refresh(n, {"data": data})
			var box := _aabb(n)
			var half: Vector2 = Vector2(Balance.FURNITURE[type].cells) * Balance.CELL * 0.5 + Vector2(TOL, TOL)
			assert_gt(box.size.length(), 0.1, type + " má nějaký tvar")
			assert_true(box.position.x >= -half.x and box.end.x <= half.x, "%s šířka %.3f…%.3f" % [type, box.position.x, box.end.x])
			assert_true(box.position.z >= -half.y and box.end.z <= half.y, "%s hloubka %.3f…%.3f" % [type, box.position.z, box.end.z])
			assert_gt(box.position.y, -TOL, type + " není zapuštěný v palubě")

func test_lavice_kolem_kmene_nezasahuje_do_kmene() -> void:
	var n := FurnitureModels.create("arcbench")
	add_child_autofree(n)
	var free := AABB(Vector3(-0.7, 0.05, -0.7), Vector3(0.9, 1.0, 0.9))
	for c in n.get_children():
		var mesh := (c as MeshInstance3D).mesh
		for i in mesh.get_surface_count():
			for v: Vector3 in mesh.surface_get_arrays(i)[Mesh.ARRAY_VERTEX]:
				if free.has_point(v):
					fail_test("lavice zasahuje do volného rohu: %s" % v)
					return
	pass_test("roh u kmene je volný")

func _structure(n: Node) -> String:
	var out := n.get_class() + ":" + str(n.name).rstrip("0123456789@")
	for c in n.get_children():
		out += "(" + _structure(c) + ")"
	return out

func _two_decks() -> GameState:
	var s := GameState.fresh()
	var d := GameState.workshop()
	d.id = "p2"
	d.trees = ["t1"]
	d.rect = Rect2(-7.0, 0.5, 3.0, 3.0)
	d.braces = []
	d.link = {"kind": "bridge", "from": "p1", "a": Vector3(-3.1, 3.2, -0.32), "b": Vector3(-4.2, 3.2, 0.5)}
	s.decks.append(d)
	for id in ["p1", "p2"]:
		for type in ["fire", "torch"]:
			var it := {"id": s.new_id("i"), "type": type, "cell": Vector2i(4, 4) if type == "fire" else Vector2i(1, 5), "rot": 0, "built": true, "data": Furniture.default_data(type)}
			if type == "fire":
				it.data.fuel = 0.8
			s.deck(id).items.append(it)
	return s

func _view(s: GameState) -> DecksView:
	var v := DecksView.new()
	add_child_autofree(v)
	Hra.start(s)
	Hra.running = false
	return v

func test_ohne_jsou_vsude_stejne_bez_ohledu_na_hrace() -> void:
	var s := _two_decks()
	s.phase = "night"
	var v := _view(s)
	var results := []
	for deck in ["", "p1", "p2"]:
		s.player.deck = deck
		s.player.pos = Vector3.ZERO if deck == "" else Vector3((s.deck(deck).rect as Rect2).get_center().x, 3.2, (s.deck(deck).rect as Rect2).get_center().y)
		v._refresh()
		v._fade(10.0)
		var row := []
		for d in s.decks:
			for it: Dictionary in d.items:
				var f := v.item_node(it.id).get_node("Fire") as FireView
				row.append([it.type, _structure(f), f.energy_base, f.light.omni_range, f.light.light_color, f.light.shadow_enabled, f.light.visible, f.flame.visible])
		results.append(row)
		assert_eq(row[0].slice(1), row[2].slice(1), "obě ohniště stejná, hráč: " + deck)
		assert_eq(row[1].slice(1), row[3].slice(1), "obě louče stejné, hráč: " + deck)
		assert_true(row[0][5] and row[1][5], "ohniště i louč mají stíny")
	assert_eq(results[0], results[1])
	assert_eq(results[0], results[2])

func test_bez_paliva_nesviti_a_ve_dne_je_slabsi() -> void:
	var f := FireView.create("pit")
	add_child_autofree(f)
	f.dark_override = 1.0
	f.set_power(1.0)
	var night := f.energy_base
	assert_true(f.light.visible)
	f.dark_override = 0.0
	f.set_power(1.0)
	assert_lt(f.energy_base, night)
	f.set_power(0.0)
	assert_false(f.light.visible, "bez paliva nesvítí")
	assert_false(f.flame.visible)
	assert_false(f.sparks.emitting)
	assert_true(f.smoke.emitting, "vyhaslé ohniště doutná")
	assert_eq(f.energy_base, 0.0)

func test_prestavi_se_jen_zmenena_plosina() -> void:
	var s := _two_decks()
	var v := _view(s)
	var a := v.deck_node("p1")
	var b := v.deck_node("p2")
	var fire: String = s.deck("p1").items[0].id
	var fire_node := v.item_node(fire)
	Hra.decks_changed.emit()
	assert_same(v.deck_node("p1"), a, "beze změny se nestaví")
	assert_same(v.item_node(fire), fire_node)
	s.deck("p2").roof = true
	Hra.decks_changed.emit()
	assert_same(v.deck_node("p1"), a)
	assert_ne(v.deck_node("p2"), b)
	assert_not_null(v.deck_node("p2").get_node_or_null("Roof"))
	# nový kus nepřestaví plošinu ani ostatní kusy
	b = v.deck_node("p2")
	var id := Furniture.place(s, "p2", "table", Vector2i(0, 0), 0, false)
	assert_ne(id, "")
	Hra.decks_changed.emit()
	assert_same(v.deck_node("p2"), b)
	var ghost := v.item_node(id).get_child(0) as MeshInstance3D
	assert_eq(ghost.material_override, StavbyMat.ghost(), "objednaný kus je průsvitný")

func test_patro_nad_hracem_a_prulez() -> void:
	var s := GameState.fresh()
	var up := GameState.workshop()
	up.id = "p4"
	up.y = 5.0
	up.link = {"kind": "ladder", "from": "p1", "a": Vector3(-1.2, 3.2, -1.2), "b": Vector3(-1.2, 5.0, -1.2)}
	s.decks.append(up)
	assert_true(DecksView.covers_player(up, {"pos": Vector3(-1.5, 3.2, -1.5)}))
	assert_false(DecksView.covers_player(s.decks[0], {"pos": Vector3(-1.5, 3.2, -1.5)}))
	assert_eq(DeckBuilder._hatches(up).size(), 1, "žebřík uvnitř paluby má průlez")
	assert_eq(DeckBuilder.access_points(s, s.decks[0]).size(), 2, "vlastní ústí a pata žebříku do patra")
