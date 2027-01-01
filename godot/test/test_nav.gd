extends GutTest

func _add(s: GameState, y: float, from: String) -> String:
	var r := Decks.propose(s, {"tree": "t2", "y": y, "size": Vector2(2.5, 2.5), "anchor": "center", "side": 0, "from": from, "kind": ""})
	assert_true(r.ok, r.reason)
	return Decks.build(s, r.deck)

## Dílna, lávka na druhou plošinu a nad ní patro.
func _town() -> Dictionary:
	var s := GameState.fresh()
	var b := _add(s, 3.2, "p1")
	var c := _add(s, 5.0, b)
	return {"s": s, "b": b, "c": c}

## Dojde po bodech cesty pomocí Nav.move; žebřík přeskočí.
func _follow(s: GameState, deck: String, pos: Vector3, path: Array[Dictionary], dt: float) -> Dictionary:
	for step in path:
		if step.kind == "ladder":
			deck = step.deck
			pos = step.pos
			continue
		var goal := Vector2(step.pos.x, step.pos.z)
		for i in 2000:
			var left := goal - Vector2(pos.x, pos.z)
			if left.length() < 0.03:
				break
			var r := Nav.move(s, deck, pos, left.limit_length(Balance.WALK_SPEED * dt))
			deck = r.deck
			pos = r.pos
		assert_lt(Vector2(pos.x, pos.z).distance_to(goal), 0.35, "zaseknutí na cestě k %s %s (%s %s)" % [step.deck, step.pos, deck, pos])
	return {"deck": deck, "pos": pos}

func test_cesta_ze_zeme_na_patro() -> void:
	var t := _town()
	var s: GameState = t.s
	var target := Nav.mouth_point(s, t.c, s.deck(t.c).link.b)
	var start := Vector3(0.6, 0, 2.2)
	assert_true(Nav.reachable(s, "", t.c))
	var path := Nav.find_path(s, "", start, t.c, target)
	assert_false(path.is_empty())
	var kinds := path.map(func(p: Dictionary) -> String: return p.kind)
	assert_eq(kinds.count("ladder"), 2)
	assert_eq(kinds.count("bridge"), 2)
	for dt: float in [1.0 / 30.0, 1.0 / 120.0]:
		var end := _follow(s, "", start, path, dt)
		assert_eq(end.deck, t.c)
		assert_lt(end.pos.distance_to(target), 0.1)
	assert_false(Nav.find_path(s, t.c, target, "", start).is_empty())

func test_most_tam_a_zpet() -> void:
	var t := _town()
	var s: GameState = t.s
	var link: Dictionary = s.deck(t.b).link
	var here := Nav.mouth_point(s, "p1", link.a)
	var there := Nav.mouth_point(s, t.b, link.b)
	var dir := Vector2(link.b.x - link.a.x, link.b.z - link.a.z).normalized()
	for dt: float in [1.0 / 30.0, 1.0 / 120.0]:
		var deck := "p1"
		var pos := Vector3(link.a.x - dir.x * 0.3, 3.2, link.a.z - dir.y * 0.3)
		for way: float in [1.0, -1.0]:
			var seen := {}
			var low := 10.0
			for i in 600:
				var r := Nav.move(s, deck, pos, dir * way * Balance.WALK_SPEED * dt)
				deck = r.deck
				pos = r.pos
				seen[deck] = true
				low = minf(low, pos.y)
				if deck == (t.b if way > 0 else "p1"):
					break
			assert_eq(deck, t.b if way > 0 else "p1")
			assert_true(seen.has("b:" + t.b))
			assert_lt(low, 3.2)
			for i in 5:
				var r := Nav.move(s, deck, pos, dir * way * 0.05)
				deck = r.deck
				pos = r.pos
	# z lávky se dá pokračovat cestou oběma směry
	var mid: Vector3 = (link.a + link.b) * 0.5
	mid.y = Nav.height(s, "b:" + t.b, Vector2(mid.x, mid.z))
	assert_false(Nav.find_path(s, "b:" + t.b, mid, "p1", here).is_empty())
	assert_false(Nav.find_path(s, "p1", here, "b:" + t.b, mid).is_empty())
	assert_false(Nav.find_path(s, "p1", here, t.b, there).is_empty())

func test_pruves_a_sirka_lavky() -> void:
	var t := _town()
	var s: GameState = t.s
	var link: Dictionary = s.deck(t.b).link
	var a := Vector2(link.a.x, link.a.z)
	var b := Vector2(link.b.x, link.b.z)
	var mid := (a + b) * 0.5
	assert_almost_eq(Nav.height(s, "b:" + t.b, mid), 3.2 - Nav.sag(a.distance_to(b)), 0.001)
	var side := a.direction_to(b).orthogonal()
	assert_true(Nav.can_stand(s, "b:" + t.b, mid + side * 0.32))
	assert_false(Nav.can_stand(s, "b:" + t.b, mid + side * 0.4))

func test_nabytek_prekazi_a_da_se_obejit() -> void:
	var s := GameState.fresh()
	assert_ne(Furniture.place(s, "p1", "table", Vector2i(3, 3), 0), "")
	var from := Vector3(-2.23, 3.2, -1.32)
	var r := Nav.move(s, "p1", from, Vector2(2, 0))
	assert_lt(r.pos.x, -1.98 + 0.001)
	var path := Nav.find_path(s, "p1", from, "p1", Vector3(-0.73, 3.2, -2.32))
	assert_false(path.is_empty())
	_follow(s, "p1", from, path, 1.0 / 60.0)

func test_klouzani_kolem_kmene() -> void:
	var s := GameState.fresh()
	var r := Nav.move(s, "", Vector3(-2.73, 0, -1.0), Vector2(0, -3))
	assert_lt(r.pos.z, -2.57)

func test_cesta_po_zemi_obchazi_kmeny_rychle() -> void:
	var s := GameState.fresh()
	Nav.find_path(s, "", Vector3(0, 0, 0), "", Vector3(-27, 0, 23)) # první volání postaví mřížku
	var from := Vector3(-27, 0, 23)
	var to := Vector3(36, 0, 20)
	var start := Time.get_ticks_usec()
	for i in 10:
		Nav.find_path(s, "", from, "", to)
	var ms := (Time.get_ticks_usec() - start) / 10000.0
	gut.p("cesta přes mapu: %.1f ms" % ms)
	assert_lt(ms, 40.0)
	var path := Nav.find_path(s, "", from, "", to)
	assert_false(path.is_empty())
	_follow(s, "", from, path, 1.0 / 30.0)

func test_nahodna_chuze_nikdy_mimo_plochu() -> void:
	var t := _town()
	var s: GameState = t.s
	assert_ne(Furniture.place(s, "p1", "table", Vector2i(3, 2), 0), "")
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	var deck := "p1"
	var pos := Vector3(-1.2, 3.2, -1.2)
	var visited := {}
	var dir := Vector2.RIGHT
	var link: Dictionary = s.deck(t.b).link
	var bad := 0
	for i in 4000:
		if i % 12 == 0:
			dir = Vector2.from_angle(rng.randf() * TAU)
			if rng.randf() < 0.4: # občas zamíří k lávce, ať ji projde
				var end: Vector3 = link.b if deck == "p1" else link.a
				dir = Vector2(end.x - pos.x, end.z - pos.z).normalized()
		if i % 900 == 450:
			deck = t.c
			pos = Nav.mouth_point(s, t.c, s.deck(t.c).link.b)
		elif i % 900 == 899:
			deck = "p1"
			pos = Vector3(-1.2, 3.2, -1.2)
		var r := Nav.move(s, deck, pos, dir * rng.randf_range(0.02, 0.6))
		deck = r.deck
		pos = r.pos
		visited[deck] = true
		var p := Vector2(pos.x, pos.z)
		var inside: bool = Nav.can_stand(s, deck, p) and (deck.begins_with("b:") or (s.deck(deck).rect as Rect2).has_point(p))
		if not inside:
			bad += 1
	assert_eq(bad, 0)
	assert_true(visited.has("b:" + t.b), "test prošel lávku")
	assert_true(visited.has(t.b))
