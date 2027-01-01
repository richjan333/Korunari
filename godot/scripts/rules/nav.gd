class_name Nav
## Pohyb a hledání cesty (kap. 11). ZÁKLADNÍ VERZE: země s kmeny a holé plošiny bez lávek; úplnou verzi dodělá balík Plošiny.
## Signatury jsou závazné.

## Posune postavu o delta (x, z) a vrátí {pos: Vector3, deck: String}. Klouže podél překážek, z okraje nejde spadnout,
## na lávku a z lávky se přechází obyčejnou chůzí (deck se změní).
static func move(s: GameState, deck: String, pos: Vector3, delta: Vector2) -> Dictionary:
	var p := Vector2(pos.x, pos.z)
	for step in [delta, Vector2(delta.x, 0), Vector2(0, delta.y)]:
		if can_stand(s, deck, p + step):
			p += step
			break
	if deck.is_empty(): # klouzání kolem kmenů
		for t in WorldMap.trees():
			var d: Vector2 = p - t.pos
			var r: float = t.r + Balance.BODY_RADIUS
			if d.length() < r + 0.01 and delta.length() > 0.0:
				var tang := d.orthogonal().normalized()
				var q: Vector2 = p + tang * signf(tang.dot(delta)) * delta.length() * 0.7
				if can_stand(s, deck, q):
					p = q
	return {"pos": Vector3(p.x, height(s, deck, p), p.y), "deck": deck}

static func can_stand(s: GameState, deck: String, p: Vector2) -> bool:
	if deck.is_empty():
		if not WorldMap.BOUNDS.has_point(p):
			return false
		for t in WorldMap.trees():
			if p.distance_to(t.pos) < t.r + Balance.BODY_RADIUS:
				return false
		return true
	var d := s.deck(deck)
	if d.is_empty() or not (d.rect as Rect2).grow(-0.12).has_point(p):
		return false
	for id: String in d.trees:
		var t := WorldMap.tree(id)
		if p.distance_to(t.pos) < t.r + Balance.HOLE_MARGIN + 0.1:
			return false
	return true

static func height(s: GameState, deck: String, _p: Vector2) -> float:
	return 0.0 if deck.is_empty() else float(s.deck(deck).y)

## Žebříky v dosahu: [{deck: id plošiny, které žebřík patří, from: Vector3, to: Vector3, to_deck: String, up: bool}]
static func ladders_near(s: GameState, deck: String, pos: Vector3, reach := Balance.REACH) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for d in s.decks:
		if not d.built or d.link.kind != "ladder":
			continue
		var low: String = "" if d.link.from == "ground" else d.link.from
		if deck == low and pos.distance_to(d.link.a) < reach:
			out.append({"deck": d.id, "from": d.link.a, "to": d.link.b, "to_deck": d.id, "up": true})
		elif deck == d.id and pos.distance_to(d.link.b) < reach:
			out.append({"deck": d.id, "from": d.link.b, "to": d.link.a, "to_deck": low, "up": false})
	return out

## Cesta: [{pos: Vector3, deck: String, kind: "walk"|"ladder"|"bridge"}], prázdné pole = cesta není (nebo už je v cíli do 0,2 m).
static func find_path(_s: GameState, _from_deck: String, _from: Vector3, _to_deck: String, _to: Vector3) -> Array[Dictionary]:
	return []

## Dojde se z plošiny na plošinu ("" = zem)?
static func reachable(_s: GameState, from_deck: String, to_deck: String) -> bool:
	return from_deck == to_deck
