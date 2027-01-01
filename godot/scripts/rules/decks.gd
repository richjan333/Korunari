class_name Decks
## Stavba plošin (kap. 11): návrh, cena, spojení žebříkem nebo lávkou, bourání a střechy.
## spec: {tree: id, y: float, size: Vector2, anchor: "center"|"edge"|"corner", side: 0..3, from: "ground"|id, kind: "ladder"|"bridge"|""}
## side u "edge": u které hrany je kmen (0 zadní −z, 1 pravá +x, 2 přední +z, 3 levá −x);
## u "corner": 0 zadní levý, 1 zadní pravý, 2 přední pravý, 3 přední levý (dílna je 0).

const ROOF_COST := {"klady": 2, "prkna": 2, "plachty": 1}
const FIRST_ROOF_COST := {"klady": 2, "plachty": 1} ## první střecha dílny
const LADDER_OUT := 0.6      ## pata žebříku před hranou horní plošiny
const CAMP := Vector2(1.0, 3.5) ## žebřík ze země se otáčí k mýtině
const NORMALS: Array[Vector2] = [Vector2(0, -1), Vector2(1, 0), Vector2(0, 1), Vector2(-1, 0)]

# ---------------------------------------------------------------- návrh

static func propose(s: GameState, spec: Dictionary) -> Dictionary:
	var tree := WorldMap.tree(spec.get("tree", ""))
	if tree.is_empty() or not tree.build:
		return _fail("Vyber stavební strom.")
	var y: float = spec.get("y", 0.0)
	if not Balance.LEVELS.any(func(v: float) -> bool: return is_equal_approx(v, y)):
		return _fail("Plošina může být ve výšce 3,2, 5,0, 6,8 nebo 8,6 m.")
	var size: Vector2 = spec.get("size", Vector2.ZERO)
	for v: float in [size.x, size.y]:
		if v < Balance.DECK_MIN - 0.001 or v > Balance.DECK_MAX + 0.001 or not is_zero_approx(v / Balance.CELL - roundf(v / Balance.CELL)):
			return _fail("Rozměry plošiny jsou 1,5 až 6 m po půl metru.")
	var rect := _rect(tree, size, spec.get("anchor", "center"), int(spec.get("side", 0)))

	var trees: Array[String] = [String(tree.id)]
	for t in WorldMap.trees():
		var p: Vector2 = t.pos
		var inside := rect.has_point(p)
		var edge := minf(minf(p.x - rect.position.x, rect.end.x - p.x), minf(p.y - rect.position.y, rect.end.y - p.y)) if inside else p.distance_to(p.clamp(rect.position, rect.end))
		if edge < t.r - 0.001:
			return _fail("Okraj plošiny by protínal kmen.")
		if inside and t.id != tree.id:
			trees.append(String(t.id))

	for d in s.decks:
		if rect.intersects(d.rect) and rect.intersection(d.rect).get_area() > 0.001 and absf(d.y - y) < Balance.DECK_GAP_Y:
			return _fail("Překrývá jinou plošinu a výškový rozdíl je menší než %s m." % _num(Balance.DECK_GAP_Y))
		if not d.has("link"):
			continue
		var a: Vector3 = d.link.a
		var b: Vector3 = d.link.b
		if d.link.kind == "bridge":
			if absf(a.y - y) < Balance.DECK_GAP_Y and _segment_hits(Vector2(a.x, a.z), Vector2(b.x, b.z), rect.grow(Balance.BRIDGE_WIDTH * 0.5)):
				return _fail("Plošina by stála v cestě lávce.")
		else:
			var low := a if a.y < b.y else b
			if y > low.y + 0.01 and y <= maxf(a.y, b.y) + 0.01 and rect.grow(0.1).has_point(Vector2(low.x, low.z)):
				return _fail("Plošina by stála v cestě žebříku.")

	var braces: Array[Vector2] = []
	var farthest := 0.0
	for corner: Vector2 in [rect.position, Vector2(rect.end.x, rect.position.y), rect.end, Vector2(rect.position.x, rect.end.y)]:
		var near := INF
		for id in trees:
			near = minf(near, corner.distance_to(WorldMap.tree(id).pos))
		farthest = maxf(farthest, near)
		if near > Balance.OVERHANG_FREE + 0.001:
			braces.append(corner)
	if farthest > Balance.OVERHANG_MAX + 0.001:
		return _fail("Převis %s m je moc: roh smí být od kmene nejvýš %s m. Zmenši plošinu, nebo posuň kmen víc doprostřed." % [_num(farthest), _num(Balance.OVERHANG_MAX)])

	var deck := {"id": "", "tree": String(tree.id), "trees": trees, "y": y, "rect": rect, "braces": braces, "link": {}, "roof": false, "built": false, "items": []}
	var link := _link(s, deck, spec.get("from", "ground"), spec.get("kind", ""))
	if not link.ok:
		return _fail(link.reason)
	deck.link = link.link
	return {"ok": true, "reason": "", "deck": deck, "cost": cost_of(deck)}

static func _fail(reason: String) -> Dictionary:
	return {"ok": false, "reason": reason, "deck": {}, "cost": {}}

static func _num(v: float) -> String:
	return String.num(snappedf(v, 0.01)).replace(".", ",")

static func _rect(tree: Dictionary, size: Vector2, anchor: String, side: int) -> Rect2:
	var t: Vector2 = tree.pos
	var h: float = tree.r + Balance.HOLE_MARGIN
	var pos := t - size * 0.5
	var side4 := posmod(side, 4)
	if anchor == "edge":
		match side4:
			0: pos.y = t.y - h
			1: pos.x = t.x + h - size.x
			2: pos.y = t.y + h - size.y
			3: pos.x = t.x - h
	elif anchor == "corner":
		pos.x = t.x - h if side4 == 0 or side4 == 3 else t.x + h - size.x
		pos.y = t.y - h if side4 < 2 else t.y + h - size.y
	return Rect2(pos, size)

static func cost_of(deck: Dictionary) -> Dictionary:
	var area: float = (deck.rect as Rect2).get_area()
	for id: String in deck.trees:
		area -= PI * pow(float(WorldMap.tree(id).r) + Balance.HOLE_MARGIN, 2.0)
	var braces: int = deck.braces.size()
	var planks := maxi(2, ceili(area * 0.6 - 0.0001))
	var logs := 1 + braces
	var nails := 1 if braces == 0 else maxi(1, ceili(braces / 2.0))
	var a: Vector3 = deck.link.a
	var b: Vector3 = deck.link.b
	if deck.link.kind == "ladder":
		planks += ceili(absf(b.y - a.y) / 1.1 - 0.0001)
	else:
		var length := Vector2(a.x, a.z).distance_to(Vector2(b.x, b.z))
		planks += ceili(length * 1.2 - 0.0001)
		if length > 3.0:
			logs += 1
	return {"prkna": planks, "klady": logs, "hrebiky": nails}

# ---------------------------------------------------------------- spojení

## Nejkratší platné spojení nové plošiny deck s from: {ok, link} nebo {ok: false, reason}.
static func _link(s: GameState, deck: Dictionary, from: String, kind: String) -> Dictionary:
	if from == "ground" or from == "":
		if kind == "bridge":
			return {"ok": false, "reason": "Ze země vede na plošinu jen žebřík."}
		if deck.y > Balance.GROUND_LADDER_MAX + 0.001:
			return {"ok": false, "reason": "Žebřík ze země dosáhne jen do %s m. Vyšší plošinu napoj na jinou plošinu." % _num(Balance.GROUND_LADDER_MAX)}
		return _ground_ladder(s, deck)
	var parent := s.deck(from)
	if parent.is_empty() or not parent.built:
		return {"ok": false, "reason": "Plošina, ze které má vést spojení, ještě nestojí."}
	var dy: float = deck.y - parent.y
	if kind == "":
		kind = "bridge" if absf(dy) <= Balance.BRIDGE_DY + 0.001 else "ladder"
	if kind == "bridge":
		if absf(dy) > Balance.BRIDGE_DY + 0.001:
			return {"ok": false, "reason": "Lávka spojí jen plošiny skoro ve stejné výšce (rozdíl do 35 cm). Postav žebřík."}
		return _find_bridge(s, deck, parent)
	if absf(dy) < Balance.LADDER_DY[0] - 0.001:
		return {"ok": false, "reason": "Plošiny ve stejné výšce spoj lávkou."}
	if absf(dy) > Balance.LADDER_DY[1] + 0.001:
		return {"ok": false, "reason": "Žebřík mezi plošinami zvládne nejvýš %s m výšky." % _num(Balance.LADDER_DY[1])}
	return _deck_ladder(s, deck, parent)

## Body na hranách (středy krajních buněk): {p, n: vnější normála}.
static func _edge_points(rect: Rect2) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for side in 4:
		var along := rect.size.x if side % 2 == 0 else rect.size.y
		for i in roundi(along / Balance.CELL):
			var k := (i + 0.5) * Balance.CELL
			var p: Vector2 = [Vector2(rect.position.x + k, rect.position.y), Vector2(rect.end.x, rect.position.y + k), Vector2(rect.position.x + k, rect.end.y), Vector2(rect.position.x, rect.position.y + k)][side]
			out.append({"p": p, "n": NORMALS[side]})
	return out

static func _clear_of_trunks(d: Dictionary, p: Vector2) -> bool:
	for id: String in d.trees:
		var t := WorldMap.tree(id)
		if p.distance_to(t.pos) < float(t.r) + Balance.HOLE_MARGIN + Nav.TRUNK_EXTRA:
			return false
	return true

## Nevadí ústí link = {p, hatch} plošině d? Nesmí stát na nábytku ani na jiném ústí a nesmí nic odříznout.
static func _mouth_fits(s: GameState, d: Dictionary, link: Dictionary) -> bool:
	var reserved := Furniture.reserved_cells(d, link)
	for it: Dictionary in d.items:
		for c in Furniture.cells(it.type, it.cell, it.rot):
			if reserved.has(c):
				return false
	var links := links_at(s, d.id) if d.id != "" else ([] as Array[Dictionary])
	for other in links:
		if Vector2(other.p.x, other.p.z).distance_to(Vector2(link.p.x, link.p.z)) < 0.49:
			return false
	var props := Story.boxes(s, d.id)
	for r in props:
		if reserved.any(func(c: Vector2i) -> bool: return r.has_point((d.rect as Rect2).position + (Vector2(c) + Vector2(0.5, 0.5)) * Balance.CELL)):
			return false
	var before := Furniture.violations(d, d.items, links, props)
	var all := links.duplicate()
	all.append(link)
	for key: String in Furniture.violations(d, d.items, all, props):
		if not before.has(key):
			return false
	return true

## Prochází žebřík (spodní konec low, výšky lo..hi) podlahou jiné plošiny?
static func _ladder_pierces(s: GameState, low: Vector2, lo: float, hi: float, skip: Array) -> bool:
	for d in s.decks:
		if not skip.has(d.id) and d.y > lo + 0.01 and d.y <= hi + 0.01 and (d.rect as Rect2).has_point(low):
			return true
	return false

static func _ground_ladder(s: GameState, deck: Dictionary) -> Dictionary:
	var best := {}
	var score := INF
	for e in _edge_points(deck.rect):
		var p: Vector2 = e.p
		var foot: Vector2 = p + e.n * LADDER_OUT
		var dist := foot.distance_to(CAMP)
		if dist >= score or not _clear_of_trunks(deck, p - e.n * 0.25) or not Nav.can_stand(s, "", foot) \
				or _ladder_pierces(s, foot, 0.0, deck.y, []) or not _mouth_fits(s, deck, {"p": Vector3(p.x, deck.y, p.y), "kind": "ladder", "hatch": false}):
			continue
		score = dist
		best = {"kind": "ladder", "from": "ground", "a": Vector3(foot.x, 0, foot.y), "b": Vector3(p.x, deck.y, p.y)}
	if best.is_empty():
		return {"ok": false, "reason": "Kolem plošiny není místo pro žebřík ze země (kmeny nebo konec lesa)."}
	return {"ok": true, "link": best}

static func _deck_ladder(s: GameState, deck: Dictionary, parent: Dictionary) -> Dictionary:
	var up: Dictionary = deck if deck.y > parent.y else parent
	var low: Dictionary = parent if deck.y > parent.y else deck
	var ur: Rect2 = up.rect
	var lr: Rect2 = low.rect
	if not ur.grow(0.01).intersects(lr, true):
		return {"ok": false, "reason": "Na žebřík se plošiny musí půdorysně dotýkat nebo překrývat."}
	# kandidáti {len, rank, top, foot, hatch}: průlez (svisle) a výstup přes okraj
	var candidates: Array = []
	var size := Vector2i((ur.size / Balance.CELL).round())
	for x in size.x:
		for z in size.y:
			var p := ur.position + (Vector2(x, z) + Vector2(0.5, 0.5)) * Balance.CELL
			if lr.grow(-0.2).has_point(p):
				candidates.append([up.y - low.y, -p.distance_to(ur.get_center()), candidates.size(), p, p, true])
	for e in _edge_points(ur):
		var foot: Vector2 = e.p + e.n * LADDER_OUT
		if lr.grow(-0.2).has_point(foot):
			candidates.append([Vector2(LADDER_OUT, up.y - low.y).length(), -(e.p as Vector2).distance_to(ur.get_center()), candidates.size(), e.p, foot, false])
	candidates.sort()
	for c: Array in candidates:
		var top: Vector2 = c[3]
		var foot: Vector2 = c[4]
		var hatch: bool = c[5]
		if not _clear_of_trunks(up, top) or not _clear_of_trunks(low, foot) or _ladder_pierces(s, foot, low.y, up.y, [up.id, low.id]):
			continue
		var at_top := Vector3(top.x, up.y, top.y)
		var at_foot := Vector3(foot.x, low.y, foot.y)
		if not _mouth_fits(s, up, {"p": at_top, "kind": "ladder", "hatch": hatch}) or not _mouth_fits(s, low, {"p": at_foot, "kind": "ladder", "hatch": false}):
			continue
		var a := at_top if up == parent else at_foot
		var b := at_top if up == deck else at_foot
		return {"ok": true, "link": {"kind": "ladder", "from": parent.id, "a": a, "b": b}}
	return {"ok": false, "reason": "Žebřík nemá kde stát: kmen nebo nábytek zabírá všechna místa."}

static func _find_bridge(s: GameState, deck: Dictionary, parent: Dictionary) -> Dictionary:
	var lo: float = Balance.BRIDGE_LEN[0]
	var hi: float = Balance.BRIDGE_LEN[1]
	var pairs: Array = []
	var shortest := INF
	var targets := _edge_points(deck.rect)
	for a in _edge_points(parent.rect):
		for b in targets:
			var pa: Vector2 = a.p
			var pb: Vector2 = b.p
			var length := pa.distance_to(pb)
			if length < lo - 0.001:
				continue
			var dir := pa.direction_to(pb)
			var facing: float = dir.dot(a.n)
			var facing_b: float = -dir.dot(b.n)
			if facing < 0.5 or facing_b < 0.5:
				continue
			shortest = minf(shortest, length)
			if length <= hi + 0.001:
				pairs.append([snappedf(length, 0.001), -(facing + facing_b), pa.distance_to(parent.rect.get_center()) + pb.distance_to(deck.rect.get_center()), pairs.size(), pa, pb])
	if pairs.is_empty():
		if shortest < INF and shortest > hi:
			return {"ok": false, "reason": "Lávka by byla moc dlouhá: %s m, nejvýš %s m." % [_num(shortest), _num(hi)]}
		return {"ok": false, "reason": "Mezi plošinami nejde natáhnout rovnou lávku (aspoň 0,3 m od hrany k hraně)."}
	pairs.sort()
	var usable := {} # ústí na nové plošině a na rodiči se posuzují jen jednou
	for pair: Array in pairs:
		var pa: Vector2 = pair[4]
		var pb: Vector2 = pair[5]
		if not _bridge_clear(s, pa, pb, parent, deck):
			continue
		var fits := true
		for end: Array in [[parent, pa], [deck, pb]]:
			var d: Dictionary = end[0]
			var p: Vector2 = end[1]
			var key := [d.id, p]
			if not usable.has(key):
				var inward := p.clamp(d.rect.position + Vector2.ONE * 0.25, d.rect.end - Vector2.ONE * 0.25)
				usable[key] = _clear_of_trunks(d, inward) and _mouth_fits(s, d, {"p": Vector3(p.x, d.y, p.y), "kind": "bridge", "hatch": false})
			fits = fits and usable[key]
		if fits:
			return {"ok": true, "link": {"kind": "bridge", "from": parent.id, "a": Vector3(pa.x, parent.y, pa.y), "b": Vector3(pb.x, deck.y, pb.y)}}
	return {"ok": false, "reason": "Lávka by vedla kmenem, jinou plošinou nebo nábytkem."}

static func _bridge_clear(s: GameState, a: Vector2, b: Vector2, parent: Dictionary, deck: Dictionary) -> bool:
	var half := Balance.BRIDGE_WIDTH * 0.5
	for t in WorldMap.trees():
		var p: Vector2 = t.pos
		if Geometry2D.get_closest_point_to_segment(p, a, b).distance_to(p) < float(t.r) + half:
			return false
	for d in s.decks:
		if d.id != parent.id and absf(d.y - deck.y) < Balance.DECK_GAP_Y and _segment_hits(a, b, (d.rect as Rect2).grow(half)):
			return false
		if d.link.kind == "bridge" and absf(d.link.a.y - deck.y) < Balance.DECK_GAP_Y:
			if Geometry2D.segment_intersects_segment(a, b, Vector2(d.link.a.x, d.link.a.z), Vector2(d.link.b.x, d.link.b.z)) != null:
				return false
	return true

static func _segment_hits(a: Vector2, b: Vector2, r: Rect2) -> bool:
	if r.has_point(a) or r.has_point(b):
		return true
	var c: Array[Vector2] = [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]
	for i in 4:
		if Geometry2D.segment_intersects_segment(a, b, c[i], c[(i + 1) % 4]) != null:
			return true
	return false

# ---------------------------------------------------------------- ústí a průlezy

## Ústí na plošině (i u zatím nepostavených spojení): [{p: Vector3, kind, hatch: bool, deck: plošina spojení}]
static func links_at(s: GameState, deck_id: String) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for d in s.decks:
		var from: String = "" if d.link.from == "ground" else d.link.from
		if d.id != deck_id and from != deck_id:
			continue
		var p: Vector3 = d.link.b if d.id == deck_id else d.link.a
		var hole := hatch(s, d)
		out.append({"p": p, "kind": d.link.kind, "hatch": hole.has_area() and hole.has_point(Vector2(p.x, p.z)) and p.y >= maxf(d.link.a.y, d.link.b.y) - 0.01, "deck": d.id})
	return out

## Ústí žebříků a lávek na plošině ("" = zem).
static func mouths(s: GameState, deck_id: String) -> Array[Vector3]:
	var out: Array[Vector3] = []
	for l in links_at(s, deck_id):
		out.append(l.p)
	return out

## Otvor v horní plošině, když její žebřík ústí uvnitř (svislý žebřík); jinak prázdný Rect2.
static func hatch(_s: GameState, deck: Dictionary) -> Rect2:
	var link: Dictionary = deck.link
	if link.kind != "ladder" or link.from == "ground" or Vector2(link.a.x, link.a.z).distance_to(Vector2(link.b.x, link.b.z)) > 0.01:
		return Rect2()
	return Rect2(Vector2(link.a.x, link.a.z) - Vector2.ONE * Balance.CELL * 0.5, Vector2.ONE * Balance.CELL)

## Všechny postavené průlezy v podlaze plošiny.
static func holes(s: GameState, id: String) -> Array[Rect2]:
	var out: Array[Rect2] = []
	for d in s.decks:
		if not d.built or d.link.kind != "ladder" or d.link.from == "ground":
			continue
		var upper: String = d.id if d.link.b.y > d.link.a.y else d.link.from
		if upper == id:
			var r := hatch(s, d)
			if r.has_area():
				out.append(r)
	return out

# ---------------------------------------------------------------- stavba a bourání

## Přidá hotovou plošinu (bez placení) a vrátí její id.
static func build(s: GameState, deck: Dictionary) -> String:
	var d := deck.duplicate(true)
	d.id = s.new_id("p")
	d.built = true
	s.decks.append(d)
	return d.id

static func why_not_remove(s: GameState, id: String) -> String:
	var d := s.deck(id)
	if d.is_empty():
		return "Taková plošina není."
	if id == GameState.workshop().id:
		return "První plošinu zbourat nejde, drží žebřík do osady."
	if not d.built:
		return "Plošina ještě nestojí."
	for other in s.decks:
		if other.link.from == id:
			return "Napřed zbourej plošinu, která na ni navazuje."
	for it: Dictionary in d.items:
		if not Furniture.is_empty_shelf(it):
			return "Napřed vyprázdni regály."
		for w in s.wires:
			if w.a == it.id or w.b == it.id:
				return "Napřed odpoj kabely."
	if not Story.boxes(s, id).is_empty():
		return "Stojí na ní stavba z příběhu."
	var here := [id, "b:" + id]
	if here.has(s.player.deck):
		return "Napřed z ní sejdi."
	for p in s.people:
		if here.has(p.get("deck", "")):
			return "Na plošině někdo je."
	return ""

## Zbourá plošinu, když to jde; postavený nábytek se vrátí do skladu.
static func remove(s: GameState, id: String) -> void:
	if why_not_remove(s, id) != "":
		return
	var d := s.deck(id)
	for it: Dictionary in d.items:
		Furniture.salvage(s, it)
		if it.built:
			s.stock[it.type] = int(s.stock.get(it.type, 0)) + 1
	s.decks.erase(d)

# ---------------------------------------------------------------- střechy

static func roof_cost(s: GameState, id: String) -> Dictionary:
	return (FIRST_ROOF_COST if id == GameState.workshop().id and not s.flags.has("roof_p1") else ROOF_COST).duplicate()

static func roof_why_not(s: GameState, id: String) -> String:
	var d := s.deck(id)
	if d.is_empty() or not d.built:
		return "Plošina ještě nestojí."
	if d.roof:
		return "Střecha už tu je."
	if roof_parts(s, id).is_empty():
		return "Celou ji kryje plošina nad ní."
	return ""

## Natáhne střechu (bez placení) a zapamatuje si, že levná první střecha dílny je pryč.
static func set_roof(s: GameState, id: String) -> void:
	s.deck(id).roof = true
	if id == GameState.workshop().id:
		s.flags["roof_p1"] = true

## Plošiny, které tuhle kryjí shora.
static func _above(s: GameState, d: Dictionary) -> Array[Rect2]:
	var out: Array[Rect2] = []
	for o in s.decks:
		if o.built and o.id != d.id and o.y > d.y + 0.01 and o.y - d.y <= Balance.ROOF_COVER_DY:
			out.append(o.rect)
	return out

static func _minus(rect: Rect2, holes_: Array[Rect2]) -> Array[Rect2]:
	var out: Array[Rect2] = [rect]
	for h in holes_:
		var next: Array[Rect2] = []
		for r in out:
			var i := r.intersection(h)
			if i.size.x < 0.001 or i.size.y < 0.001:
				next.append(r)
				continue
			for part: Rect2 in [
					Rect2(r.position, Vector2(r.size.x, i.position.y - r.position.y)),
					Rect2(r.position.x, i.end.y, r.size.x, r.end.y - i.end.y),
					Rect2(r.position.x, i.position.y, i.position.x - r.position.x, i.size.y),
					Rect2(i.end.x, i.position.y, r.end.x - i.end.x, i.size.y)]:
				if part.size.x > 0.001 and part.size.y > 0.001:
					next.append(part)
		out = next
	return out

## Části plachty: plocha plošiny mimo to, nad čím stojí jiná plošina.
static func roof_parts(s: GameState, id: String) -> Array[Rect2]:
	var d := s.deck(id)
	if d.is_empty():
		return [] as Array[Rect2]
	return _minus(d.rect, _above(s, d))

## Je kus celý pod plachtou nebo pod jinou plošinou?
static func covered(s: GameState, deck_id: String, item: Dictionary) -> bool:
	var d := s.deck(deck_id)
	if d.is_empty():
		return false
	if d.roof:
		return true
	var above := _above(s, d)
	for r in Nav.item_rects(d, item.type, item.cell, item.rot):
		if not _minus(r, above).is_empty():
			return false
	return true
