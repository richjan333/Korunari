class_name Furniture
## Nábytek na plošinách (kap. 12): umístění, přesun, odstranění a pravidlo průchodu.

const BLOCKED := "Zablokovalo by to průchod."
const SIDES: Array[Vector2i] = [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]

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
	var others: Array = []
	for it: Dictionary in d.items:
		if it.id != ignore:
			others.append(it)
			for c in cells(it.type, it.cell, it.rot):
				if mine.has(c):
					return "Tady už něco stojí."
	var props := Story.boxes(s, deck_id)
	for c in mine:
		var mid: Vector2 = d.rect.position + (Vector2(c) + Vector2(0.5, 0.5)) * Balance.CELL
		if props.any(func(r: Rect2) -> bool: return r.has_point(mid)):
			return "Tady stojí stavba z příběhu."
	var links := Decks.links_at(s, deck_id)
	for l in links:
		var reserved := reserved_cells(d, l)
		for c in mine:
			if reserved.has(c):
				return "Tady ústí žebřík." if l.kind == "ladder" else "Tady ústí lávka."
	var piece := {"id": "?", "type": type, "cell": cell, "rot": rot}
	var before := violations(d, others, links, props)
	for key: String in violations(d, others + [piece], links, props):
		if not before.has(key):
			return BLOCKED
	if _traps(s, d, piece, links):
		return "Někdo by zůstal zavřený."
	return ""

## Odřízl by kus od ústí někoho, kdo na plošině právě stojí? Kapsy samy zadání dovoluje, uvězněné lidi ne.
static func _traps(s: GameState, d: Dictionary, piece: Dictionary, links: Array[Dictionary]) -> bool:
	if Nav.PASSABLE.has(piece.type):
		return false
	var standing: Array[Vector3] = []
	if s.player.deck == d.id:
		standing.append(s.player.pos)
	for p in s.people:
		if p.get("deck", "") == d.id:
			standing.append(p.pos)
	if standing.is_empty():
		return false
	var blocked := Nav.boxes(s, d)
	var before := _reach(d, Nav.free_cells(d, blocked), links)
	blocked.append_array(Nav.item_rects(d, piece.type, piece.cell, piece.rot))
	var after := _reach(d, Nav.free_cells(d, blocked), links)
	var mine := cells(piece.type, piece.cell, piece.rot)
	for pos in standing:
		var c := Vector2i(((Vector2(pos.x, pos.z) - (d.rect as Rect2).position) / Balance.CELL).floor())
		if before.has(c) and not mine.has(c) and not after.has(c):
			return true
	return false

## Volné buňky, kam se dá dojít od některého ústí.
static func _reach(d: Dictionary, free: Dictionary, links: Array[Dictionary]) -> Dictionary:
	var out := {}
	for l in links:
		for c in reserved_cells(d, l):
			for n: Vector2i in [Vector2i.ZERO, Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
				if free.has(c + n) and not out.has(c + n):
					out.merge(Nav.flood(free, c + n))
	return out

## Buňky, které zabírá ústí (žebřík, lávka nebo průlez); nesmí na nich nic stát.
static func reserved_cells(d: Dictionary, link: Dictionary) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	var rect: Rect2 = d.rect
	var size := Vector2i((rect.size / Balance.CELL).round())
	var p := Vector2(link.p.x, link.p.z).clamp(rect.position + Vector2.ONE * 0.01, rect.end - Vector2.ONE * 0.01)
	for x in size.x:
		for z in size.y:
			var box := Rect2(rect.position + Vector2(x, z) * Balance.CELL, Vector2.ONE * Balance.CELL)
			if box.grow(0.01 if link.hatch else 0.15).has_point(p):
				out.append(Vector2i(x, z))
	return out

## Co je odříznuté: klíče "m<pořadí ústí>" a id kusů, ke kterým se od ústí nedojde.
static func violations(d: Dictionary, items: Array, links: Array[Dictionary], props: Array[Rect2] = []) -> Dictionary:
	var blocked: Array[Rect2] = props.duplicate()
	for it: Dictionary in items:
		if not Nav.PASSABLE.has(it.type):
			blocked.append_array(Nav.item_rects(d, it.type, it.cell, it.rot))
	for l in links:
		if l.hatch:
			blocked.append(Rect2(Vector2(l.p.x, l.p.z) - Vector2.ONE * Balance.CELL * 0.5, Vector2.ONE * Balance.CELL))
	var free := Nav.free_cells(d, blocked)
	# u každého ústí buňky, ze kterých se do něj nastupuje
	var mouths: Array = []
	for l in links:
		var at := reserved_cells(d, l)
		if l.hatch:
			var around: Array[Vector2i] = []
			for c in at:
				for n in SIDES:
					around.append(c + n)
			at = around
		mouths.append(at)
	# hlavní část paluby: ta s nejvíce ústími, jinak největší
	var main := {}
	var main_score := -1
	var seen := {}
	for start: Vector2i in free:
		if seen.has(start):
			continue
		var part := Nav.flood(free, start)
		seen.merge(part)
		var score := part.size()
		for at: Array in mouths:
			if at.any(func(c: Vector2i) -> bool: return part.has(c)):
				score += 1000
		if score > main_score:
			main_score = score
			main = part
	var out := {}
	for i in mouths.size():
		if not mouths[i].any(func(c: Vector2i) -> bool: return main.has(c)):
			out["m%d" % i] = true
	for it: Dictionary in items:
		var reached := false
		for c in cells(it.type, it.cell, it.rot):
			if Nav.PASSABLE.has(it.type) and main.has(c):
				reached = true
			for n in SIDES:
				if main.has(c + n):
					reached = true
		if not reached:
			out[it.id] = true
	for i in props.size(): # i ke stavbám příběhu se musí dát dojít
		var c := Vector2i(((props[i].get_center() - (d.rect as Rect2).position) / Balance.CELL).floor())
		if not SIDES.any(func(n: Vector2i) -> bool: return main.has(c + n)):
			out["s%d" % i] = true
	return out

## Postaví kus (bez placení) a vrátí jeho id, nebo "" když to nejde.
static func place(s: GameState, deck_id: String, type: String, cell: Vector2i, rot: int, built := true) -> String:
	if why_not(s, deck_id, type, cell, rot) != "":
		return ""
	var id := s.new_id("i")
	s.deck(deck_id).items.append({"id": id, "type": type, "cell": cell, "rot": rot, "built": built, "data": default_data(type)})
	# nová postel patří hráči, dokud žádnou nemá (zbouranou by jinak už nikdy nedostal zpátky)
	if type == "cot" and not s.items_of("cot", false).any(func(f: Dictionary) -> bool: return f.item.data.get("owner", "") == "player"):
		s.deck(deck_id).items.back().data.owner = "player"
	return id

## Přesune a otočí kus na jeho plošině; vrací důvod, proč to nejde, nebo "".
static func move_item(s: GameState, item_id: String, cell: Vector2i, rot: int) -> String:
	var found := s.find_item(item_id)
	if found.is_empty():
		return "Ten kus tu není."
	var why := why_not(s, found.deck.id, found.item.type, cell, rot, item_id)
	if why == "":
		found.item.cell = cell
		found.item.rot = rot
	return why

## Odstraní kus; postavený jde do skladu, objednaný jen zmizí. Vrací důvod nebo "".
static func remove(s: GameState, item_id: String) -> String:
	var found := s.find_item(item_id)
	if found.is_empty():
		return "Ten kus tu není."
	var it: Dictionary = found.item
	if not is_empty_shelf(it):
		return "Regál není prázdný."
	salvage(s, it)
	found.deck.items.erase(it)
	for i in range(s.wires.size() - 1, -1, -1): # kabel se vrátí do batohu
		if s.wires[i].a == item_id or s.wires[i].b == item_id:
			s.add("kabel", int(s.wires[i].get("len", 0)))
			s.wires.remove_at(i)
	if it.built:
		s.stock[it.type] = int(s.stock.get(it.type, 0)) + 1
	return ""

## Klády a prkna od kozlíku se při bourání neztratí: jdou do batohu.
static func salvage(s: GameState, it: Dictionary) -> void:
	for good: String in Work.PILE_KEYS:
		var n := int(it.data.get(Work.PILE_KEYS[good], 0))
		if it.type == "saw" and n > 0:
			s.add(good, n)
			it.data.erase(Work.PILE_KEYS[good])
			Hra.bag_changed.emit()

static func is_empty_shelf(it: Dictionary) -> bool:
	var goods: Dictionary = it.data.get("goods", {})
	return goods.values().all(func(n: Variant) -> bool: return n <= 0)

## Volné místo k stání u kusu (pro práci a posezení); Vector3.INF, když žádné není.
static func stand_point(s: GameState, deck_id: String, item_id: String) -> Vector3:
	var d := s.deck(deck_id)
	var found := s.find_item(item_id)
	if d.is_empty() or found.is_empty() or found.deck.id != deck_id:
		return Vector3.INF
	var it: Dictionary = found.item
	var blocked := Nav.boxes(s, d)
	if not it.built and not Nav.PASSABLE.has(it.type):
		# ještě nestojí: stoupnout si tak, ať po postavení nezůstane v kapse za ním
		blocked.append_array(Nav.item_rects(d, it.type, it.cell, it.rot))
	var free := Nav.free_cells(d, blocked)
	# jen buňky, kam se dá dojít od ústí
	var reach := {}
	for l in Decks.links_at(s, deck_id):
		var p := Nav.mouth_point(s, deck_id, l.p)
		reach.merge(Nav.flood(free, Vector2i(((Vector2(p.x, p.z) - d.rect.position) / Balance.CELL).floor())))
	if reach.is_empty():
		reach = free
	var own := cells(it.type, it.cell, it.rot)
	var around: Array[Vector2i] = []
	for c in own:
		for n in SIDES:
			if not own.has(c + n) and reach.has(c + n):
				around.append(c + n)
	if around.is_empty():
		for c in own:
			if reach.has(c):
				around.append(c)
	var center := GameState.item_center(d, it)
	var best := Vector3.INF
	for c in around:
		var p: Vector2 = d.rect.position + (Vector2(c) + Vector2(0.5, 0.5)) * Balance.CELL
		var q := Vector3(p.x, d.y, p.y)
		if q.distance_to(center) < best.distance_to(center) - 0.001:
			best = q
	return best

## Dá se na buňce stát a projít jí?
static func cell_free_for_walk(s: GameState, deck_id: String, cell: Vector2i) -> bool:
	var d := s.deck(deck_id)
	return not d.is_empty() and d.built and Nav.free_cells(d, Nav.boxes(s, d)).has(cell)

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
	if d.is_empty():
		return {}
	var size := Vector2i((d.rect.size / Balance.CELL).round())
	var spots: Array = []
	for rot in 4:
		for x in size.x:
			for z in size.y:
				var dist: float = 0.0 if near == Vector2.INF else (d.rect.position + Vector2(x, z) * Balance.CELL).distance_to(near)
				spots.append([dist, spots.size(), Vector2i(x, z), rot])
	spots.sort() # nejbližší první, při shodě v pořadí vzniku
	for spot: Array in spots:
		if why_not(s, deck_id, type, spot[2], spot[3]) == "":
			return {"cell": spot[2], "rot": spot[3]}
	return {}
