class_name Nav
## Pohyb a hledání cesty (kap. 11). Povrchy: "" = zem, id plošiny, "b:<id>" = lávka té plošiny.
## Vše je čistá geometrie nad GameState; Vector2 je vždy (x, z).

const EDGE := 0.12            ## jak blízko k okraji paluby smí střed postavy
const FURN_R := 0.18          ## poloměr postavy proti nábytku a průlezu (jednobuňková ulička musí projít)
const TRUNK_EXTRA := 0.1      ## v palubě: kmen + Balance.HOLE_MARGIN + tohle
const STEP := 0.04            ## nejdelší dílčí krok pohybu
const BRIDGE_LIP := 0.3       ## lávka zasahuje takhle hluboko na paluby, ať přechod nedrhne
const GRID := 0.5             ## mřížka cest na zemi
const BUCKET := 2.0
## Kusy, které se obcházet nemusí (nízké drobnosti a sezení).
const PASSABLE: Array[String] = ["chair", "arcbench", "stool", "footrest", "frame"]

static var _buckets := {}              ## Vector2i -> PackedVector3Array(x, z, poloměr i s tělem); kmeny a pevné věci
static var _tree_circles := PackedVector3Array()
static var _ground: AStarGrid2D = null

# ---------------------------------------------------------------- povrchy

static func _index_trees() -> void:
	if not _tree_circles.is_empty():
		return
	var solid := WorldMap.solid_circles()
	for t in WorldMap.trees():
		solid.append(Vector3(t.pos.x, t.pos.y, t.r))
	for o in solid:
		var pos := Vector2(o.x, o.y)
		var r := o.z + Balance.BODY_RADIUS
		var c := Vector3(pos.x, pos.y, r)
		_tree_circles.append(c)
		for x in range(floori((pos.x - r) / BUCKET), floori((pos.x + r) / BUCKET) + 1):
			for z in range(floori((pos.y - r) / BUCKET), floori((pos.y + r) / BUCKET) + 1):
				var k := Vector2i(x, z)
				var list: PackedVector3Array = _buckets.get(k, PackedVector3Array())
				list.append(c)
				_buckets[k] = list

## Překážky, které brání v chůzi po palubě: postavený nábytek a průlezy.
static func boxes(s: GameState, d: Dictionary) -> Array[Rect2]:
	var out: Array[Rect2] = []
	for it: Dictionary in d.items:
		if it.built and not PASSABLE.has(it.type):
			out.append_array(item_rects(d, it.type, it.cell, it.rot))
	out.append_array(Decks.holes(s, d.id))
	out.append_array(Story.boxes(s, d.id))
	return out

## Půdorys kusu ve světě (obdélníkový kus = jeden obdélník).
static func item_rects(d: Dictionary, type: String, cell: Vector2i, rot: int) -> Array[Rect2]:
	var out: Array[Rect2] = []
	var origin: Vector2 = (d.rect as Rect2).position
	if not Balance.FURNITURE[type].has("shape"):
		out.append(Rect2(origin + Vector2(cell) * Balance.CELL, Vector2(GameState.item_dims(type, rot)) * Balance.CELL))
		return out
	for c in Furniture.cells(type, cell, rot):
		out.append(Rect2(origin + Vector2(c) * Balance.CELL, Vector2.ONE * Balance.CELL))
	return out

## Oblast chůze (zem nebo paluba): obrys, kruhy kmenů, obdélníky překážek. Prázdná = povrch neexistuje.
## U země se kmeny berou jen z okolí `around`.
static func _area(s: GameState, deck: String, around := Rect2()) -> Dictionary:
	var circles := PackedVector3Array()
	if deck.is_empty():
		_index_trees()
		for x in range(floori(around.position.x / BUCKET), floori(around.end.x / BUCKET) + 1):
			for z in range(floori(around.position.y / BUCKET), floori(around.end.y / BUCKET) + 1):
				circles.append_array(_buckets.get(Vector2i(x, z), PackedVector3Array()))
		var none: Array[Rect2] = []
		return {"region": WorldMap.BOUNDS.grow(-0.001), "circles": circles, "boxes": none}
	var d := s.deck(deck)
	if d.is_empty() or not d.built:
		return {}
	return {"region": (d.rect as Rect2).grow(-EDGE), "circles": _deck_circles(d), "boxes": boxes(s, d)}

static func _deck_circles(d: Dictionary) -> PackedVector3Array:
	var out := PackedVector3Array()
	for id: String in d.trees:
		var t := WorldMap.tree(id)
		out.append(Vector3(t.pos.x, t.pos.y, float(t.r) + Balance.HOLE_MARGIN + TRUNK_EXTRA))
	return out

static func _clear(area: Dictionary, p: Vector2) -> bool:
	for c: Vector3 in area.circles:
		if p.distance_to(Vector2(c.x, c.y)) < c.z - 0.002:
			return false
	for b: Rect2 in area.boxes:
		if p.distance_to(p.clamp(b.position, b.end)) < FURN_R - 0.002:
			return false
	return true

static func _ok(area: Dictionary, p: Vector2) -> bool:
	var r: Rect2 = area.region
	return p.x >= r.position.x - 0.001 and p.y >= r.position.y - 0.001 and p.x <= r.end.x + 0.001 and p.y <= r.end.y + 0.001 and _clear(area, p)

## Vytlačí bod z překážek a vrátí do obrysu; tím postava po překážkách i okrajích klouže.
static func _resolve(area: Dictionary, p: Vector2) -> Vector2:
	var r: Rect2 = area.region
	for i in 6:
		p = p.clamp(r.position, r.end)
		var moved := false
		for c: Vector3 in area.circles:
			var mid := Vector2(c.x, c.y)
			if p.distance_to(mid) < c.z:
				var n := (p - mid).normalized() if p != mid else Vector2.RIGHT
				p = mid + n * c.z
				moved = true
		for b: Rect2 in area.boxes:
			var near := p.clamp(b.position, b.end)
			var dist := p.distance_to(near)
			if dist >= FURN_R:
				continue
			if dist > 0.0001:
				p = near + (p - near) / dist * FURN_R
			else: # bod uvnitř: ven nejbližší stěnou
				var left := p.x - b.position.x
				var right := b.end.x - p.x
				var back := p.y - b.position.y
				var front := b.end.y - p.y
				var m := minf(minf(left, right), minf(back, front))
				if m == left:
					p.x = b.position.x - FURN_R
				elif m == right:
					p.x = b.end.x + FURN_R
				elif m == back:
					p.y = b.position.y - FURN_R
				else:
					p.y = b.end.y + FURN_R
			moved = true
		if not moved:
			break
	return p.clamp(r.position, r.end)

## Nejbližší místo, kde se dá stát (p samo, když vyhovuje).
static func _nearest(area: Dictionary, p: Vector2) -> Vector2:
	if _ok(area, p):
		return p
	var r: Rect2 = area.region
	var start := p.clamp(r.position, r.end)
	if _ok(area, start):
		return start
	for ring in range(1, 61):
		for a in 24:
			var q := start + Vector2.from_angle(TAU * a / 24.0) * ring * 0.05
			if _ok(area, q):
				return q
	return p

# ---------------------------------------------------------------- lávky

## Lávka plošiny id: {a, b: Vector2, ya, yb, len, dir, from, to} nebo {}.
static func _bridge(s: GameState, id: String) -> Dictionary:
	var d := s.deck(id)
	if d.is_empty() or not d.built or d.link.kind != "bridge" or s.deck(d.link.from).is_empty():
		return {}
	var a := Vector2(d.link.a.x, d.link.a.z)
	var b := Vector2(d.link.b.x, d.link.b.z)
	return {"id": id, "a": a, "b": b, "ya": float(d.link.a.y), "yb": float(d.link.b.y), "len": a.distance_to(b), "dir": a.direction_to(b), "from": String(d.link.from), "to": id}

## (podél, napříč) vzhledem k ose lávky.
static func _bridge_local(br: Dictionary, p: Vector2) -> Vector2:
	var rel: Vector2 = p - br.a
	return Vector2(rel.dot(br.dir), rel.dot((br.dir as Vector2).orthogonal()))

static func _on_bridge(s: GameState, br: Dictionary, p: Vector2) -> bool:
	var l := _bridge_local(br, p)
	if absf(l.y) > Balance.BRIDGE_WIDTH * 0.5 + 0.001 or l.x < -BRIDGE_LIP or l.x > br.len + BRIDGE_LIP:
		return false
	for end: String in [br.from, br.to]:
		var d := s.deck(end)
		if (d.rect as Rect2).grow(0.001).has_point(p):
			var area := _area(s, end)
			if not area.is_empty() and _clear(area, p):
				return true
	return l.x >= -0.001 and l.x <= br.len + 0.001

static func _bridge_clamp(br: Dictionary, p: Vector2) -> Vector2:
	var l := _bridge_local(br, p)
	var hw := Balance.BRIDGE_WIDTH * 0.5
	return br.a + br.dir * clampf(l.x, 0.0, br.len) + (br.dir as Vector2).orthogonal() * clampf(l.y, -hw, hw)

# ---------------------------------------------------------------- pohyb

## Posune postavu o delta (x, z) a vrátí {pos: Vector3, deck: String}. Klouže podél překážek, z okraje nejde spadnout,
## na lávku a z lávky se přechází obyčejnou chůzí (deck se změní).
static func move(s: GameState, deck: String, pos: Vector3, delta: Vector2) -> Dictionary:
	var p := Vector2(pos.x, pos.z)
	if not can_stand(s, deck, p): # např. nábytek postavený pod nohama
		p = _free_point(s, deck, p)
		if not can_stand(s, deck, p):
			return {"pos": pos, "deck": deck}
	var n := ceili(delta.length() / STEP)
	if n > 0:
		var d := delta / n
		var ground := _area(s, "", Rect2(p, Vector2.ZERO).grow(delta.length() + 1.0)) if deck.is_empty() else {}
		for i in n:
			var r := _step(s, deck, p, d, ground)
			p = r.p
			deck = r.deck
	return {"pos": Vector3(p.x, height(s, deck, p), p.y), "deck": deck}

static func _step(s: GameState, deck: String, p: Vector2, d: Vector2, ground: Dictionary) -> Dictionary:
	if deck.begins_with("b:"):
		var br := _bridge(s, deck.substr(2))
		var q := p + d
		for end: String in [br.from, br.to]:
			var area := _area(s, end)
			if _ok(area, q):
				return {"p": q, "deck": end}
		if _on_bridge(s, br, q):
			return {"p": q, "deck": deck}
		q = _bridge_clamp(br, q)
		if (q - p).dot(d) > 0.000001 and _on_bridge(s, br, q):
			return {"p": q, "deck": deck}
		return {"p": p, "deck": deck}
	var area := ground if deck.is_empty() else _area(s, deck)
	# vstup na lávku: jen ven za okraj paluby a v šířce lávky
	if not deck.is_empty() and not (area.region as Rect2).has_point(p + d):
		for other in s.decks:
			if not other.built or other.link.kind != "bridge" or (other.id != deck and other.link.from != deck):
				continue
			var br := _bridge(s, other.id)
			if br.is_empty() or not _on_bridge(s, br, p + d):
				continue
			var along: float = _bridge_local(br, p + d).x
			var out: float = d.dot(br.dir) if br.from == deck else -d.dot(br.dir)
			var near: bool = along < br.len * 0.5 if br.from == deck else along >= br.len * 0.5
			if near and out > 0.0:
				return {"p": p + d, "deck": "b:" + String(other.id)}
	for v: Vector2 in [d, Vector2(d.x, 0), Vector2(0, d.y)]:
		if v.length_squared() < 0.0000001:
			continue
		var target := p + v
		for c: Vector3 in area.circles: # skoro proti středu kmene: přidej tečnou složku, ať se neplazí
			var to := Vector2(c.x, c.y) - p
			var off := absf(to.normalized().cross(v.normalized()))
			if to.length() < c.z + 0.02 and off < 0.5 and to.dot(v) > 0.0:
				var side := to.orthogonal().normalized()
				target += side * (1.0 if side.dot(v) >= 0.0 else -1.0) * (0.5 - off) * v.length()
				break # kmen je v okolí i vícekrát (kbelíky)
		var q := _resolve(area, target)
		if _ok(area, q) and (q - p).dot(d) > 0.000001 and q.distance_to(p) <= v.length() * 1.6 + 0.002:
			return {"p": q, "deck": deck}
	return {"p": p, "deck": deck}

static func can_stand(s: GameState, deck: String, p: Vector2) -> bool:
	if deck.begins_with("b:"):
		var br := _bridge(s, deck.substr(2))
		return not br.is_empty() and _on_bridge(s, br, p)
	var area := _area(s, deck, Rect2(p, Vector2.ZERO))
	return not area.is_empty() and _ok(area, p)

static func height(s: GameState, deck: String, p: Vector2) -> float:
	if deck.is_empty():
		return 0.0
	if not deck.begins_with("b:"):
		return float(s.deck(deck).y)
	var br := _bridge(s, deck.substr(2))
	if br.is_empty():
		return 0.0
	var t := clampf(_bridge_local(br, p).x / float(br.len), 0.0, 1.0)
	return lerpf(br.ya, br.yb, t) - sag(br.len) * sin(PI * t)

## Průvěs lávky uprostřed.
static func sag(length: float) -> float:
	return minf(0.3, 0.05 + 0.04 * length)

static func _free_point(s: GameState, deck: String, p: Vector2) -> Vector2:
	if deck.begins_with("b:"):
		var br := _bridge(s, deck.substr(2))
		return p if br.is_empty() else _bridge_clamp(br, p)
	var area := _area(s, deck, Rect2(p, Vector2.ZERO).grow(4.0))
	return p if area.is_empty() else _nearest(area, p)

static func _v3(s: GameState, deck: String, p: Vector2) -> Vector3:
	return Vector3(p.x, height(s, deck, p), p.y)

# ---------------------------------------------------------------- mřížka paluby

## Volné buňky (střed buňky vyhovuje): {Vector2i: true}. `blocked` jsou překážky ve světě.
static func free_cells(d: Dictionary, blocked: Array[Rect2]) -> Dictionary:
	var out := {}
	var rect: Rect2 = d.rect
	var size := Vector2i((rect.size / Balance.CELL).round())
	var area := {"region": rect.grow(-EDGE), "circles": _deck_circles(d), "boxes": blocked}
	for x in size.x:
		for z in size.y:
			if _ok(area, rect.position + (Vector2(x, z) + Vector2(0.5, 0.5)) * Balance.CELL):
				out[Vector2i(x, z)] = true
	return out

## Souvislá oblast volných buněk od start (po stranách, ne přes rohy).
static func flood(free: Dictionary, start: Vector2i) -> Dictionary:
	var seen := {}
	if not free.has(start):
		return seen
	seen[start] = true
	var queue: Array[Vector2i] = [start]
	while not queue.is_empty():
		var c: Vector2i = queue.pop_back()
		for n: Vector2i in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
			if free.has(c + n) and not seen.has(c + n):
				seen[c + n] = true
				queue.append(c + n)
	return seen

## Kde postava stojí u ústí `at` (konec žebříku nebo lávky) na povrchu deck.
static func mouth_point(s: GameState, deck: String, at: Vector3) -> Vector3:
	var p := Vector2(at.x, at.z)
	if deck.is_empty():
		return _v3(s, deck, _free_point(s, deck, p))
	var d := s.deck(deck)
	var rect: Rect2 = d.rect
	var q := p.clamp(rect.position + Vector2.ONE * 0.25, rect.end - Vector2.ONE * 0.25)
	if can_stand(s, deck, q):
		return _v3(s, deck, q)
	# průlez: vedlejší buňka z největší souvislé části paluby
	var free := free_cells(d, boxes(s, d))
	var hole := Vector2i(((p - rect.position) / Balance.CELL).floor())
	var best := Vector2.INF
	var most := 0
	for n: Vector2i in [Vector2i.LEFT, Vector2i.RIGHT, Vector2i.UP, Vector2i.DOWN]:
		var size := flood(free, hole + n).size()
		if size > most:
			most = size
			best = rect.position + (Vector2(hole + n) + Vector2(0.5, 0.5)) * Balance.CELL
	return _v3(s, deck, best if most > 0 else _free_point(s, deck, q))

# ---------------------------------------------------------------- žebříky

## Žebříky v dosahu: [{deck: id plošiny, které žebřík patří, from: Vector3, to: Vector3, to_deck: String, up: bool}]
## `to` je místo, kde se po přelezení dá stát.
static func ladders_near(s: GameState, deck: String, pos: Vector3, reach := Balance.REACH) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for d in s.decks:
		if not d.built or d.link.kind != "ladder":
			continue
		var other: String = "" if d.link.from == "ground" else d.link.from
		if other != "" and not s.deck(other).get("built", false):
			continue
		var a: Vector3 = d.link.a
		var b: Vector3 = d.link.b
		if deck == other and pos.distance_to(a) < reach:
			out.append({"deck": d.id, "from": a, "end": b, "to": mouth_point(s, d.id, b), "to_deck": d.id, "up": b.y > a.y})
		elif deck == d.id and pos.distance_to(b) < reach:
			out.append({"deck": d.id, "from": b, "end": a, "to": mouth_point(s, other, a), "to_deck": other, "up": a.y > b.y})
	return out

# ---------------------------------------------------------------- cesty

## Hrany grafu z povrchu u: [{to, kind, deck: plošina spojení, here: ústí na u, there: ústí na druhé straně}]
static func _edges(s: GameState, u: String) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for d in s.decks:
		if not d.built:
			continue
		var other: String = "" if d.link.from == "ground" else d.link.from
		if other != "" and not s.deck(other).get("built", false):
			continue
		if u == other:
			out.append({"to": d.id, "kind": d.link.kind, "deck": d.id, "here": d.link.a, "there": d.link.b})
		elif u == d.id:
			out.append({"to": other, "kind": d.link.kind, "deck": d.id, "here": d.link.b, "there": d.link.a})
	return out

## Nejkratší řada hran (BFS) nebo null.
static func _route(s: GameState, from: String, to: String) -> Variant:
	var prev := {from: {}}
	var queue: Array[String] = [from]
	while not queue.is_empty() and not prev.has(to):
		var u: String = queue.pop_front()
		for e in _edges(s, u):
			if not prev.has(e.to):
				e["prev"] = u
				prev[e.to] = e
				queue.append(e.to)
	if not prev.has(to):
		return null
	var out: Array[Dictionary] = []
	var at := to
	while at != from:
		out.push_front(prev[at])
		at = prev[at].prev
	return out

## Dojde se z plošiny na plošinu ("" = zem)?
static func reachable(s: GameState, from_deck: String, to_deck: String) -> bool:
	var ends := func(deck: String) -> Array:
		if not deck.begins_with("b:"):
			return [deck]
		var br := _bridge(s, deck.substr(2))
		return [] if br.is_empty() else [br.from, br.to]
	for a: String in ends.call(from_deck):
		for b: String in ends.call(to_deck):
			if _route(s, a, b) != null:
				return true
	return false

## Cesta: [{pos: Vector3, deck: String, kind: "walk"|"ladder"|"bridge"}], prázdné pole = cesta není (nebo už je v cíli do 0,2 m).
static func find_path(s: GameState, from_deck: String, from: Vector3, to_deck: String, to: Vector3) -> Array[Dictionary]:
	var none: Array[Dictionary] = []
	if from_deck == to_deck and from.distance_to(to) < 0.2:
		return none
	if from_deck.begins_with("b:") or to_deck.begins_with("b:"):
		return _bridge_path(s, from_deck, from, to_deck, to)
	var route: Variant = _route(s, from_deck, to_deck)
	if route == null:
		return none
	var out: Array[Dictionary] = []
	var deck := from_deck
	var at := Vector2(from.x, from.z)
	for e: Dictionary in route:
		var mouth := mouth_point(s, deck, e.here)
		if not _walk(s, deck, at, Vector2(mouth.x, mouth.z), out):
			return none
		var land := mouth_point(s, e.to, e.there)
		if e.kind == "bridge":
			for end: Vector3 in [e.here, e.there]:
				out.append({"pos": end, "deck": "b:" + String(e.deck), "kind": "bridge"})
			out.append({"pos": land, "deck": e.to, "kind": "walk"})
		else:
			out.append({"pos": land, "deck": e.to, "kind": "ladder"})
		deck = e.to
		at = Vector2(land.x, land.z)
	var goal := _free_point(s, deck, Vector2(to.x, to.z))
	if not _walk(s, deck, at, goal, out):
		return none
	return out

## Začátek nebo cíl na lávce: zkusí oba její konce a vezme kratší cestu.
static func _bridge_path(s: GameState, from_deck: String, from: Vector3, to_deck: String, to: Vector3) -> Array[Dictionary]:
	var best: Array[Dictionary] = []
	if from_deck == to_deck:
		best.append({"pos": _v3(s, to_deck, Vector2(to.x, to.z)), "deck": to_deck, "kind": "bridge"})
		return best
	var on_start := from_deck.begins_with("b:")
	var br := _bridge(s, (from_deck if on_start else to_deck).substr(2))
	if br.is_empty():
		return best
	var length := INF
	for i in 2:
		var end: String = br.from if i == 0 else br.to
		var edge: Vector2 = br.a if i == 0 else br.b
		var land := mouth_point(s, end, _v3(s, end, edge))
		var path: Array[Dictionary] = []
		if on_start:
			path.append({"pos": _v3(s, end, edge), "deck": from_deck, "kind": "bridge"})
			path.append({"pos": land, "deck": end, "kind": "walk"})
			if not (end == to_deck and land.distance_to(to) < 0.2):
				var rest := find_path(s, end, land, to_deck, to)
				if rest.is_empty():
					continue
				path.append_array(rest)
		else:
			if not (from_deck == end and from.distance_to(land) < 0.2):
				path = find_path(s, from_deck, from, end, land)
				if path.is_empty():
					continue
			path.append({"pos": _v3(s, end, edge), "deck": to_deck, "kind": "bridge"})
			path.append({"pos": _v3(s, to_deck, Vector2(to.x, to.z)), "deck": to_deck, "kind": "bridge"})
		var l := 0.0
		var last := from
		for step in path:
			l += last.distance_to(step.pos)
			last = step.pos
		if l < length:
			length = l
			best = path
	return best

## Připojí chůzi po jednom povrchu z a do b (bez a); false = nejde to.
static func _walk(s: GameState, deck: String, a: Vector2, b: Vector2, out: Array[Dictionary]) -> bool:
	if a.distance_to(b) < 0.05:
		return true
	var points := PackedVector2Array()
	var area := {} if deck.is_empty() else _area(s, deck)
	if _sees(area, a, b):
		points.append(b)
	else:
		var grid := _ground_grid() if deck.is_empty() else _deck_grid(area, s.deck(deck).rect)
		var origin: Vector2 = grid.offset - grid.cell_size * 0.5
		var i := _grid_cell(grid, origin, area, a)
		var j := _grid_cell(grid, origin, area, b)
		if i.x < 0 or j.x < 0:
			return false
		var path := grid.get_point_path(i, j)
		if path.is_empty():
			return false
		path.insert(0, a)
		path.append(b)
		points = _smooth(area, path)
	for p in points:
		out.append({"pos": _v3(s, deck, p), "deck": deck, "kind": "walk"})
	return true

## Přímá viditelnost: area prázdná = zem (přesný test proti kmenům).
static func _sees(area: Dictionary, a: Vector2, b: Vector2) -> bool:
	if area.is_empty():
		_index_trees()
		var low := a.min(b)
		var high := a.max(b)
		for c in _tree_circles:
			if c.x + c.z < low.x or c.x - c.z > high.x or c.y + c.z < low.y or c.y - c.z > high.y:
				continue
			var mid := Vector2(c.x, c.y)
			if Geometry2D.get_closest_point_to_segment(mid, a, b).distance_to(mid) < c.z - 0.002:
				return false
		return true
	var n := ceili(a.distance_to(b) / 0.1)
	for i in range(1, n + 1):
		if not _ok(area, a.lerp(b, float(i) / n)):
			return false
	return true

## Vynechá body, které jde přeskočit přímou čarou (první bod se nevrací).
static func _smooth(area: Dictionary, path: PackedVector2Array) -> PackedVector2Array:
	var out := PackedVector2Array()
	var i := 0
	var last := path.size() - 1
	while i < last:
		var good := i + 1
		var step := 1
		var bad := last + 1
		while good + step < bad:
			if _sees(area, path[i], path[good + step]):
				good += step
				step *= 2
			else:
				bad = good + step
				step = maxi(1, step / 2)
		out.append(path[good])
		i = good
	return out

static func _new_grid(region: Rect2i, cell: float, origin: Vector2) -> AStarGrid2D:
	var g := AStarGrid2D.new()
	g.region = region
	g.cell_size = Vector2(cell, cell)
	g.offset = origin + Vector2(cell, cell) * 0.5
	g.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	g.default_compute_heuristic = AStarGrid2D.HEURISTIC_OCTILE
	g.default_estimate_heuristic = AStarGrid2D.HEURISTIC_OCTILE
	g.update()
	return g

## Mřížka země se počítá jednou (kmeny se nehýbou).
static func _ground_grid() -> AStarGrid2D:
	if _ground:
		return _ground
	var b := WorldMap.BOUNDS
	_ground = _new_grid(Rect2i(Vector2i.ZERO, Vector2i((b.size / GRID).floor())), GRID, b.position)
	for x in _ground.region.size.x:
		for z in _ground.region.size.y:
			if not can_stand(null, "", b.position + (Vector2(x, z) + Vector2(0.5, 0.5)) * GRID):
				_ground.set_point_solid(Vector2i(x, z))
	return _ground

static func _deck_grid(area: Dictionary, rect: Rect2) -> AStarGrid2D:
	var g := _new_grid(Rect2i(Vector2i.ZERO, Vector2i((rect.size / Balance.CELL).round())), Balance.CELL, rect.position)
	for x in g.region.size.x:
		for z in g.region.size.y:
			if not _ok(area, rect.position + (Vector2(x, z) + Vector2(0.5, 0.5)) * Balance.CELL):
				g.set_point_solid(Vector2i(x, z))
	return g

## Nejbližší průchozí buňka viditelná z p (nebo aspoň nejbližší průchozí); (-1, -1) když žádná.
static func _grid_cell(g: AStarGrid2D, origin: Vector2, area: Dictionary, p: Vector2) -> Vector2i:
	var base := Vector2i(((p - origin) / g.cell_size.x).floor())
	var best := Vector2i(-1, -1)
	var best_d := INF
	var seen := Vector2i(-1, -1)
	var seen_d := INF
	for x in range(-2, 3):
		for z in range(-2, 3):
			var c := base + Vector2i(x, z)
			if not g.is_in_boundsv(c) or g.is_point_solid(c):
				continue
			var mid := g.get_point_position(c)
			var d := mid.distance_to(p)
			if d < best_d:
				best_d = d
				best = c
			if d < seen_d and _sees(area, p, mid):
				seen_d = d
				seen = c
	return seen if seen.x >= 0 else best
