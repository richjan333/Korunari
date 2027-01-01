class_name Ukazka
## Rozestavěná osada pro snímky a zkoušky: čtyři plošiny, ohně, plachty a lidé (-- --hra --ukazka=1).

static func osada() -> GameState:
	var s := GameState.fresh()
	s.day = 9
	s.flags["rat_t"] = 1e9
	for spec: Dictionary in _specs(s):
		var r := Decks.propose(s, spec)
		if r.ok:
			r.deck.built = true
			Decks.build(s, r.deck)
		else:
			push_warning("Ukázka: %s %s" % [spec.tree, r.reason])
	for d in s.decks:
		for type: String in ["fire", "torch", "bunk", "table", "chair", "shelf", "planter", "stool"]:
			var spot := Furniture.free_spot(s, d.id, type)
			if not spot.is_empty():
				var id := Furniture.place(s, d.id, type, spot.cell, spot.rot)
				var e := s.find_item(id)
				if not e.is_empty() and e.item.data.has("fuel"):
					e.item.data.fuel = 1.0
		if d.id != "p1":
			Decks.set_roof(s, d.id)
	s.flags["ohniste"] = true
	var i := 0
	for id: String in ["marta", "jirka", "vera", "ota"]:
		var d: Dictionary = s.decks[i % s.decks.size()]
		var mouth: Vector3 = Nav.mouth_point(s, d.id, d.link.b)
		var p := People.make(id, mouth, d.id)
		p.state = "here"
		p.ate = s.day
		s.people.append(p)
		i += 1
	for k: String in ["klady", "prkna", "hrebiky", "brambory"]:
		s.add(k, 3)
	s.flags["beds_done"] = true
	return s

static func _specs(s: GameState) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	var main := WorldMap.MAIN_TREE
	var trees := WorldMap.trees().filter(func(t: Dictionary) -> bool: return t.build and (t.pos as Vector2).distance_to(main) > 1.0)
	trees.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return (a.pos as Vector2).distance_to(main) < (b.pos as Vector2).distance_to(main))
	for t: Dictionary in trees.slice(0, 3):
		out.append({"tree": t.id, "y": 3.2, "size": Vector2(3.5, 3.5), "anchor": "center", "side": 0, "from": "p1", "kind": ""})
	return out

## Jedna situace pro kontrolu obrazem: řezání, lezení, čekající Marta, hráč tlačící se do dodávky.
static func scenka(s: GameState, kind: String) -> void:
	s.flags["rat_t"] = 1e9
	s.flags["saw_built"] = true
	s.clock = s.day_length() * 0.35
	match kind:
		"rezani":
			var spot := Furniture.free_spot(s, "p1", "saw", Vector2(-1.5, -1.5))
			var id := Furniture.place(s, "p1", "saw", spot.cell, spot.rot)
			s.find_item(id).item.data["logs"] = 40
			var p := People.make("marta", Nav.mouth_point(s, "p1", s.deck("p1").link.b), "p1")
			p.state = "here"
			s.people.append(p)
			s.flags["beds_done"] = true
			s.player.deck = "p1"
			s.player.pos = Nav.mouth_point(s, "p1", s.deck("p1").link.b)
		"lezeni":
			var l: Dictionary = s.deck("p1").link
			s.player.pos = l.a
			s.player.pose = "climb"
			s.player.climb = {"start": l.a, "from": l.a, "end": l.b, "to": Nav.mouth_point(s, "p1", l.b), "deck": "p1", "t": 0.0, "time": float(Snimek.arg("doba", "12"))}
		"marta":
			var p := People.make("marta", People.ladder_foot(s), "")
			p.state = "waiting"
			s.people.append(p)
			s.player.pos = (p.pos as Vector3) + Vector3(1.0, 0, 1.3)
		"auto":
			var q := Nav._free_point(s, "", (WorldMap.SITES.dodavka as Vector2) + Vector2(-1.5, 1.2))
			s.player.pos = Vector3(q.x, 0, q.y)
