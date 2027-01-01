class_name Furniture
## Umisťování nábytku (kap. 12). ZÁKLADNÍ VERZE: bez kontroly průchodu; úplnou dodělá balík Plošiny. Signatury jsou závazné.

## Buňky, které kus zabírá.
static func cells(type: String, cell: Vector2i, rot: int) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	var base: Vector2i = Balance.FURNITURE[type].cells
	var shape: Array = Balance.FURNITURE[type].get("shape", [])
	for x in base.x:
		for z in base.y:
			if not shape.is_empty() and not shape.has(Vector2i(x, z)):
				continue
			var c := Vector2i(x, z)
			for i in rot % 4: # otočení o 90° po směru hodin při pohledu shora
				c = Vector2i((base.y if i % 2 == 0 else base.x) - 1 - c.y, c.x)
			out.append(cell + c)
	return out

## Proč kus nejde umístit; "" = jde. ignore = id kusu, který se přesouvá.
static func why_not(s: GameState, deck_id: String, type: String, cell: Vector2i, rot: int, ignore := "") -> String:
	var d := s.deck(deck_id)
	if d.is_empty() or not d.built:
		return "Plošina ještě nestojí."
	var size := Vector2i((d.rect.size / Balance.CELL).round())
	var mine := cells(type, cell, rot)
	for c in mine:
		if c.x < 0 or c.y < 0 or c.x >= size.x or c.y >= size.y:
			return "Nevejde se na plošinu."
		var mid: Vector2 = d.rect.position + (Vector2(c) + Vector2(0.5, 0.5)) * Balance.CELL
		for id: String in d.trees:
			var t := WorldMap.tree(id)
			if mid.distance_to(t.pos) < t.r + Balance.HOLE_MARGIN + 0.2:
				return "Tady prochází kmen."
	for it: Dictionary in d.items:
		if it.id != ignore:
			for c in cells(it.type, it.cell, it.rot):
				if mine.has(c):
					return "Tady už něco stojí."
	return ""

## Postaví kus (bez placení) a vrátí jeho id, nebo "" když to nejde.
static func place(s: GameState, deck_id: String, type: String, cell: Vector2i, rot: int, built := true) -> String:
	if why_not(s, deck_id, type, cell, rot) != "":
		return ""
	var id := s.new_id("i")
	s.deck(deck_id).items.append({"id": id, "type": type, "cell": cell, "rot": rot, "built": built, "data": default_data(type)})
	return id

static func default_data(type: String) -> Dictionary:
	match type:
		"fire", "cauldron": return {"fuel": 0.0}
		"shelf": return {"goods": {}}
		"planter": return {"planted": false, "grow": 0.0, "watered": false}
		"collector": return {"water": 0}
		"battery": return {"charge": 0.0}
		"cot": return {"owner": ""}
		"bunk": return {"beds": ["", ""]}
	return {}

## První vhodné místo {cell, rot}, nebo {}; near = bod světa, ke kterému má být co nejblíž.
static func free_spot(s: GameState, deck_id: String, type: String, near := Vector2.INF) -> Dictionary:
	var d := s.deck(deck_id)
	var size := Vector2i((d.rect.size / Balance.CELL).round())
	var best := {}
	var bd := INF
	for rot in 2:
		for x in size.x:
			for z in size.y:
				if why_not(s, deck_id, type, Vector2i(x, z), rot) == "":
					var dist: float = 0.0 if near == Vector2.INF else (d.rect.position + Vector2(x, z) * Balance.CELL).distance_to(near)
					if dist < bd:
						bd = dist
						best = {"cell": Vector2i(x, z), "rot": rot}
	return best
