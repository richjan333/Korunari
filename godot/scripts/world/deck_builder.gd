class_name DeckBuilder
## Postaví jednu plošinu ze slovníku GameState (kap. 11): prkna s otvory pro kmeny, trámy, vzpěry,
## zábradlí s mezerami u ústí, žebřík / visutou lávku a plachtu. Jen vzhled, nic nemění.
## Výsledek: uzel s dětmi "Body" (paluba), "Link" (žebřík nebo lávka; žebřík ze země se neprůhlední) a "Roof".

const BOARD_W := 0.2
const BOARD_T := 0.045
const JOIST_GAP := 0.75
const RAIL_H := 0.88
const POST_GAP := 1.05
const OPENING := 0.36          ## polovina mezery v zábradlí u ústí
const HATCH := 0.3             ## polovina otvoru průlezu
const ROOF_H := 2.1            ## výška rohů plachty nad palubou
const ROOF_PEAK := 0.5         ## o kolik výš je uvázaná u kmene
const ROOF_OVER := 0.2
const ROOF_CELL := 0.1

## Zatím celý obdélník; později sem přijde Decks.roof_parts.
static func roof_parts(_s: GameState, deck: Dictionary) -> Array[Rect2]:
	var out: Array[Rect2] = [deck.rect as Rect2]
	return out

## Ústí na plošině: vlastní konec spojení a začátky spojení dětí.
static func access_points(s: GameState, d: Dictionary) -> Array[Vector3]:
	var out: Array[Vector3] = []
	if d.has("link") and not (d.link as Dictionary).is_empty():
		out.append(d.link.b)
	for o in s.decks:
		if o.id != d.id and o.built and o.link.get("from", "") == d.id:
			out.append(o.link.a)
	return out

static func _trunks(d: Dictionary) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for id: String in d.trees:
		var t := WorldMap.tree(id)
		if not t.is_empty():
			out.append(t)
	return out

static func _inside(r: Rect2, p: Vector2, margin: float) -> bool:
	return p.x > r.position.x + margin and p.x < r.end.x - margin and p.y > r.position.y + margin and p.y < r.end.y - margin

static func _hatches(d: Dictionary) -> Array[Vector2]:
	var out: Array[Vector2] = []
	var link: Dictionary = d.get("link", {})
	if link.get("kind", "") == "ladder":
		var p := Vector2(link.b.x, link.b.z)
		if _inside(d.rect, p, 0.12):
			out.append(p)
	return out

## Odečte z intervalu [a, b] zakázané úseky; vrací zbylé [Vector2(od, do)].
static func _subtract(a: float, b: float, cuts: Array[Vector2], min_len := 0.05) -> Array[Vector2]:
	cuts.sort_custom(func(p: Vector2, q: Vector2) -> bool: return p.x < q.x)
	var out: Array[Vector2] = []
	var x := a
	for c in cuts:
		if minf(c.x, b) - x > min_len:
			out.append(Vector2(x, minf(c.x, b)))
		x = maxf(x, c.y)
	if b - x > min_len:
		out.append(Vector2(x, b))
	return out

## Úseky přerušené kmeny a průlezy v pásu šířky w okolo přímky (axis 0 = pás běží po x na souřadnici z = at).
static func _cuts(axis: int, at: float, w: float, trunks: Array[Dictionary], hatches: Array[Vector2], margin: float) -> Array[Vector2]:
	var cuts: Array[Vector2] = []
	var o := 1 - axis
	for t in trunks:
		var rad: float = t.r + margin
		var near := maxf(0.0, absf((t.pos as Vector2)[o] - at) - w * 0.5)
		if near < rad:
			var half := sqrt(rad * rad - near * near)
			cuts.append(Vector2(t.pos[axis] - half, t.pos[axis] + half))
	for h in hatches:
		if absf(h[o] - at) < HATCH + w * 0.5:
			cuts.append(Vector2(h[axis] - HATCH, h[axis] + HATCH))
	return cuts

static func build(s: GameState, d: Dictionary) -> Node3D:
	var root := Node3D.new()
	root.name = "Deck_" + str(d.id)
	var seed_value := hash(str(d.id) + str(d.rect))
	var body := Node3D.new()
	body.name = "Body"
	root.add_child(body)
	var link_node := Node3D.new()
	link_node.name = "Link"
	root.add_child(link_node)
	if not d.built:
		_ghost(body, d)
		return root
	var b := StavbyMesh.new(seed_value)
	var trunks := _trunks(d)
	var hatches := _hatches(d)
	_boards(b, d, trunks, hatches)
	_frame(b, d, trunks, hatches)
	_braces(b, d, trunks)
	_railing(b, d, trunks, access_points(s, d))
	b.commit(body)
	var link: Dictionary = d.get("link", {})
	if not link.is_empty():
		var l := StavbyMesh.new(seed_value + 1)
		if link.kind == "bridge":
			_bridge(l, link.a, link.b)
		else:
			_ladder(l, link.a, link.b)
			link_node.set_meta("keep", link.from == "ground")
		l.commit(link_node)
	if d.roof:
		root.add_child(_roof(s, d, trunks, seed_value + 2))
	return root

static func _ghost(parent: Node3D, d: Dictionary) -> void:
	var r: Rect2 = d.rect
	var b := StavbyMesh.new(1)
	var c := r.get_center()
	b.block("wood", Vector3(c.x, d.y - 0.04, c.y), Vector3(r.size.x, 0.07, r.size.y))
	for x in [r.position.x + 0.05, r.end.x - 0.05]:
		for z in [r.position.y + 0.05, r.end.y - 0.05]:
			b.block("wood", Vector3(x, d.y + 0.45, z), Vector3(0.07, 0.9, 0.07))
	var link: Dictionary = d.get("link", {})
	if not link.is_empty():
		b.beam("wood", link.a, link.b, 0.4, 0.06)
	for mi in b.commit(parent, "Ghost", false):
		mi.material_override = StavbyMat.ghost()

static func _boards(b: StavbyMesh, d: Dictionary, trunks: Array[Dictionary], hatches: Array[Vector2]) -> void:
	var r: Rect2 = d.rect
	var y: float = d.y
	var n := maxi(4, roundi(r.size.y / BOARD_W))
	var dz := r.size.y / n
	for i in n:
		var z := r.position.y + (i + 0.5) * dz
		var base := b.tint(0.34)
		for seg in _subtract(r.position.x, r.end.x, _cuts(0, z, dz, trunks, hatches, Balance.HOLE_MARGIN)):
			var parts: Array[Vector2] = [seg]
			if seg.y - seg.x > 1.7:
				var at := lerpf(seg.x, seg.y, b.rand(0.3, 0.7))
				parts = [Vector2(seg.x, at - 0.004), Vector2(at + 0.004, seg.y)]
			for p in parts:
				var x0 := p.x - (b.rand(0.0, 0.035) if is_equal_approx(p.x, r.position.x) else 0.0)
				var x1 := p.y + (b.rand(0.0, 0.035) if is_equal_approx(p.y, r.end.x) else 0.0)
				var top := y + b.rand(-0.004, 0.002)
				var shade := base * b.tint(0.12)
				b.box("wood", Transform3D(Basis(Vector3.UP, b.rand(-0.004, 0.004)), Vector3((x0 + x1) * 0.5, top - BOARD_T * 0.5, z + b.rand(-0.003, 0.003))),
					Vector3(x1 - x0, BOARD_T, dz - b.rand(0.008, 0.018)), Color(shade.r, shade.g, shade.b), 0.007)
				if x1 - x0 > 0.2:
					for x: float in [x0 + 0.06, x1 - 0.06]:
						for s: float in [-0.28, 0.28]:
							b.lathe("iron", Vector3(x + b.rand(-0.008, 0.008), top - 0.001, z + s * dz), PackedVector2Array([Vector2(0.009, 0.0), Vector2(0.006, 0.004), Vector2(0.0, 0.005)]), 6)

static func _frame(b: StavbyMesh, d: Dictionary, trunks: Array[Dictionary], hatches: Array[Vector2]) -> void:
	var r: Rect2 = d.rect
	var y: float = d.y
	var under := y - BOARD_T
	# nosníky pod prkny (po z)
	var n := maxi(1, ceili((r.size.x - 0.2) / JOIST_GAP))
	for i in n + 1:
		var x := lerpf(r.position.x + 0.09, r.end.x - 0.09, float(i) / n)
		for seg in _subtract(r.position.y + 0.05, r.end.y - 0.05, _cuts(1, x, 0.09, trunks, hatches, 0.04)):
			b.beam("wood_dark", Vector3(x, under - 0.045, seg.x), Vector3(x, under - 0.045, seg.y), 0.08, 0.09, b.tint(0.2))
	# obvodové trámy
	for z: float in [r.position.y + 0.065, r.end.y - 0.065]:
		for seg in _subtract(r.position.x - 0.03, r.end.x + 0.03, _cuts(0, z, 0.11, trunks, [], 0.02)):
			b.beam("wood_dark", Vector3(seg.x, under - 0.066, z), Vector3(seg.y, under - 0.066, z), 0.11, 0.13, b.tint(0.15), 0.018)
	for x: float in [r.position.x + 0.058, r.end.x - 0.058]:
		for seg in _subtract(r.position.y + 0.01, r.end.y - 0.01, _cuts(1, x, 0.11, trunks, [], 0.02)):
			b.beam("wood_dark", Vector3(x, under - 0.062, seg.x), Vector3(x, under - 0.062, seg.y), 0.11, 0.125, b.tint(0.15), 0.018)
	for t in trunks:
		var p: Vector2 = t.pos
		# dvojice hlavních trámů po stranách kmene a úvaz lanem
		for s: float in [-1.0, 1.0]:
			var z: float = p.y + s * (float(t.r) + 0.065)
			if z < r.position.y + 0.08 or z > r.end.y - 0.08:
				continue
			for seg in _subtract(r.position.x + 0.02, r.end.x - 0.02, _cuts(0, z, 0.11, [], hatches, 0.0)):
				b.beam("wood_dark", Vector3(seg.x, under - 0.15, z), Vector3(seg.y, under - 0.15, z), 0.11, 0.12, b.tint(0.15), 0.018)
		_lashing(b, p, t.r, y - 0.33, 5)
		_lashing(b, p, t.r, y - 1.6, 4)
	for h in hatches:
		var e := HATCH + 0.035
		var c := [Vector2(-e, -e), Vector2(e, -e), Vector2(e, e), Vector2(-e, e)]
		for i in 4:
			var p: Vector2 = h + c[i]
			var q: Vector2 = h + c[(i + 1) % 4]
			b.beam("wood_dark", Vector3(p.x, y + 0.008, p.y), Vector3(q.x, y + 0.008, q.y), 0.07, 0.035, b.tint(0.1))
			b.beam("wood_dark", Vector3(p.x, y - 0.1, p.y), Vector3(q.x, y - 0.1, q.y), 0.07, 0.09, b.tint(0.15))

## Lano ovinuté několikrát kolem kmene.
static func _lashing(b: StavbyMesh, p: Vector2, rad: float, y: float, turns: int) -> void:
	var pts := PackedVector3Array()
	var steps := turns * 20
	for i in steps + 1:
		var a := TAU * i / 20.0
		var rr := rad + 0.02 + b.rand(-0.002, 0.003)
		pts.append(Vector3(p.x + cos(a) * rr, y + 0.032 * i / 20.0, p.y + sin(a) * rr))
	b.tube("rope", pts, 0.017, -1.0, 6, b.tint(0.1))
	# uzel s volným koncem
	var k := Vector3(p.x + (rad + 0.035), y + 0.07, p.y + 0.02)
	b.tube("rope", PackedVector3Array([k, k + Vector3(0.03, -0.06, 0.02), k + Vector3(0.025, -0.19, 0.03)]), 0.015, 0.011, 6)

static func _braces(b: StavbyMesh, d: Dictionary, trunks: Array[Dictionary]) -> void:
	var y: float = d.y
	for corner: Vector2 in d.get("braces", []):
		var best := {}
		for t in trunks:
			if best.is_empty() or corner.distance_to(t.pos) < corner.distance_to(best.pos):
				best = t
		if best.is_empty():
			continue
		var dir: Vector2 = (corner - best.pos).normalized()
		var from: Vector2 = best.pos + dir * best.r * 0.85
		var to: Vector2 = corner - dir * 0.18
		var a := Vector3(from.x, y - 1.55, from.y)
		var e := Vector3(to.x, y - 0.17, to.y)
		b.beam("wood_dark", a, e, 0.12, 0.12, b.tint(0.15), 0.022)
		# železné třmeny na koncích
		for k: float in [0.07, 0.93]:
			b.beam("iron", a.lerp(e, k - 0.02), a.lerp(e, k + 0.02), 0.14, 0.14, Color.WHITE, 0.012)

static func _railing(b: StavbyMesh, d: Dictionary, trunks: Array[Dictionary], access: Array[Vector3]) -> void:
	var r: Rect2 = d.rect
	var y: float = d.y
	var posts := {}
	# hrany: [osa běhu, souřadnice hrany, posun dovnitř]
	for edge: Array in [[0, r.position.y, 0.05], [0, r.end.y, -0.05], [1, r.position.x, 0.05], [1, r.end.x, -0.05]]:
		var axis: int = edge[0]
		var at: float = edge[1] + edge[2]
		var cuts: Array[Vector2] = _cuts(axis, at, 0.07, trunks, [], 0.05)
		for p in access:
			var p2 := Vector2(p.x, p.z)
			if absf(p2[1 - axis] - edge[1]) < 0.12 and absf(p.y - y) < 0.5:
				cuts.append(Vector2(p2[axis] - OPENING, p2[axis] + OPENING))
		for seg in _subtract(r.position[axis] + 0.05, r.end[axis] - 0.05, cuts, 0.1):
			var count := maxi(1, ceili((seg.y - seg.x) / POST_GAP))
			var prev := Vector3.ZERO
			for i in count + 1:
				var t := lerpf(seg.x, seg.y, float(i) / count)
				var p := Vector3(t, y, at) if axis == 0 else Vector3(at, y, t)
				var key := Vector2i(roundi(p.x * 12.0), roundi(p.z * 12.0))
				if not posts.has(key):
					posts[key] = true
					_post(b, p)
				if i > 0:
					var up := Vector3(0, RAIL_H, 0)
					var over: Vector3 = (p - prev).normalized() * 0.045
					b.tube("wood", PackedVector3Array([prev + up - over, (prev + p) * 0.5 + up + Vector3(0, b.rand(-0.008, 0.008), 0), p + up + over]), 0.034, 0.031, 9, b.tint(0.2), true, "endgrain")
					var rope := PackedVector3Array()
					for k in 9:
						rope.append(prev.lerp(p, k / 8.0) + Vector3(0, 0.48 - 0.05 * sin(PI * k / 8.0), 0))
					b.tube("rope", rope, 0.014, -1.0, 6, b.tint(0.15), false)
				prev = p

static func _post(b: StavbyMesh, p: Vector3) -> void:
	var yaw := b.rand(-0.08, 0.08)
	b.block("wood", p + Vector3(0, (RAIL_H + 0.03) * 0.5 - 0.06, 0), Vector3(0.075, RAIL_H + 0.15, 0.075), b.tint(0.25), yaw, 0.018)
	for h: float in [0.48, RAIL_H - 0.02]:
		var pts := PackedVector3Array()
		for i in 25:
			var a := TAU * i / 8.0
			var q := Vector3(cos(a), 0, sin(a))
			var k := 0.043 / maxf(absf(q.x), absf(q.z)) * 0.93
			pts.append(p + q.rotated(Vector3.UP, yaw) * k + Vector3(0, h - 0.025 + 0.018 * i / 8.0, 0))
		b.tube("rope", pts, 0.01, -1.0, 5, b.tint(0.1), false)

static func _ladder(b: StavbyMesh, a: Vector3, e: Vector3) -> void:
	var h := Vector2(e.x - a.x, e.z - a.z)
	var side := Vector3(-h.y, 0, h.x).normalized() * 0.23 if h.length() > 0.05 else Vector3(0.23, 0, 0)
	var dir := (e - a).normalized()
	var top := e + dir * (0.9 / maxf(0.3, dir.y))
	for s: float in [-1.0, 1.0]:
		var col := b.tint(0.15)
		b.tube("wood", PackedVector3Array([a + side * s * 1.06, a.lerp(top, 0.5) + side * s, top + side * s * 0.96]), 0.042, 0.034, 9, col, true, "endgrain")
	var count := maxi(3, roundi((e.y - a.y) / 0.28))
	for i in range(1, count + 3):
		var p := a.lerp(e, float(i) / count)
		if p.y > top.y - 0.1:
			break
		b.rod("wood", p - side * 1.18, p + side * 1.18, 0.026, b.tint(0.25), 8, -1.0, "endgrain")
		for s: float in [-1.0, 1.0]:
			var c := p + side * s
			b.tube("rope", PackedVector3Array([c - dir * 0.05, c + dir * 0.05]), 0.048, -1.0, 8, b.tint(0.15), false)

## Bod lávky: t 0..1, boční posun, výška nad prkny; sag_k = jak moc se prověsí.
static func bridge_point(a: Vector3, e: Vector3, t: float, off := 0.0, lift := 0.0, sag_k := 1.0) -> Vector3:
	var flat := Vector2(e.x - a.x, e.z - a.z)
	var side := Vector3(-flat.y, 0, flat.x).normalized()
	var sag := minf(0.3, 0.05 + 0.04 * flat.length()) * sin(PI * t) * sag_k
	return a.lerp(e, t) + side * off + Vector3(0, lift - sag, 0)

static func _bridge(b: StavbyMesh, a: Vector3, e: Vector3) -> void:
	var len := Vector2(e.x - a.x, e.z - a.z).length()
	var half := Balance.BRIDGE_WIDTH * 0.5
	var n := maxi(3, ceili(len / 0.17))
	var step := len / n
	for i in n:
		var p := bridge_point(a, e, (i + 0.5) / n)
		var q := bridge_point(a, e, (i + 0.7) / n)
		var z := (q - p).normalized()
		var x := Vector3.UP.cross(z).normalized()
		var basis := Basis(x, z.cross(x), z).rotated(Vector3.UP, b.rand(-0.04, 0.04))
		b.box("wood", Transform3D(basis, p - basis.y * 0.022), Vector3(Balance.BRIDGE_WIDTH + b.rand(-0.05, 0.04), 0.04, step - 0.018), b.tint(0.35), 0.008)
	var m := maxi(8, ceili(len / 0.2))
	for s: float in [-1.0, 1.0]:
		var low := PackedVector3Array()
		var high := PackedVector3Array()
		for k in m + 1:
			var t := float(k) / m
			low.append(bridge_point(a, e, t, s * (half - 0.04), -0.065))
			high.append(bridge_point(a, e, t, s * (half + 0.045), RAIL_H, 0.6))
		b.tube("rope", low, 0.028, -1.0, 7, b.tint(0.1))
		b.tube("rope", high, 0.026, -1.0, 7, b.tint(0.1))
		var hangers := maxi(1, floori(len / 0.36))
		for k in range(1, hangers):
			var t := float(k) / hangers
			b.rod("rope", bridge_point(a, e, t, s * (half - 0.02), -0.07), bridge_point(a, e, t, s * (half + 0.045), RAIL_H, 0.6), 0.009, b.tint(0.2), 5)
		for t: float in [0.0, 1.0]:
			var p := bridge_point(a, e, t, s * (half + 0.05))
			b.rod("wood_dark", p + Vector3(0, -0.2, 0), p + Vector3(0, 1.02, 0), 0.052, b.tint(0.15), 10, 0.045, "endgrain")
			_lashing(b, Vector2(p.x, p.z), 0.035, p.y + RAIL_H - 0.05, 3)

# ---------------- plachta ----------------

static func _roof(s: GameState, d: Dictionary, trunks: Array[Dictionary], seed_value: int) -> Node3D:
	var node := Node3D.new()
	node.name = "Roof"
	var b := StavbyMesh.new(seed_value)
	var y: float = d.y
	var noise := FastNoiseLite.new()
	noise.seed = seed_value
	noise.frequency = 1.0
	for part in roof_parts(s, d):
		var outer := part.grow(ROOF_OVER)
		var nx := maxi(4, ceili(outer.size.x / ROOF_CELL))
		var nz := maxi(4, ceili(outer.size.y / ROOF_CELL))
		var height := func(p: Vector2) -> float:
			var u := clampf((p.x - outer.position.x) / outer.size.x, 0.0, 1.0)
			var v := clampf((p.y - outer.position.y) / outer.size.y, 0.0, 1.0)
			var h := y + ROOF_H
			var best := INF
			var ang := 0.0
			for t in trunks:
				var dist: float = p.distance_to(t.pos) - t.r
				if dist < best:
					best = dist
					ang = (p - (t.pos as Vector2)).angle()
			best = maxf(0.0, best)
			h += ROOF_PEAK * exp(-best / 0.8)
			# průvěs mezi lany, po krajích i uprostřed
			h -= 0.16 * sin(PI * u) * sin(PI * v) + 0.07 * (sin(PI * u) * absf(2.0 * v - 1.0) + sin(PI * v) * absf(2.0 * u - 1.0))
			# paprsčité záhyby od úvazu a drobné zvlnění
			var fold := sin(ang * 11.0 + noise.get_noise_2d(p.x * 1.3, p.y * 1.3) * 5.0)
			h += 0.045 * fold * exp(-best / 0.7) * smoothstep(0.0, 0.15, best)
			h += noise.get_noise_2d(p.x * 2.6 + 9.0, p.y * 2.6) * 0.06
			return h
		var pts: Array[Vector3] = []
		for j in nz + 1:
			for i in nx + 1:
				var u := float(i) / nx
				var v := float(j) / nz
				var p := outer.position + outer.size * Vector2(u, v)
				# okraje mezi rohy jsou vykrojené dovnitř
				p.x -= (2.0 * u - 1.0) * pow(absf(2.0 * u - 1.0), 5) * 0.11 * sin(PI * v)
				p.y -= (2.0 * v - 1.0) * pow(absf(2.0 * v - 1.0), 5) * 0.11 * sin(PI * u)
				for t in trunks:
					var off: Vector2 = p - (t.pos as Vector2)
					if off.length() < t.r + 0.03:
						p = t.pos + (off.normalized() if off.length() > 0.001 else Vector2.RIGHT) * (t.r + 0.03)
				pts.append(Vector3(p.x, height.call(p), p.y))
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for j in nz + 1:
			for i in nx + 1:
				var p := pts[j * (nx + 1) + i]
				var edge := mini(mini(i, nx - i), mini(j, nz - j))
				var col := Color(0.6, 0.55, 0.5) if edge == 0 else Color(0.86, 0.84, 0.8) if edge == 1 else Color.WHITE
				st.set_color(col.srgb_to_linear())
				st.set_uv(Vector2(p.x, p.z))
				st.add_vertex(p)
		for j in nz:
			for i in nx:
				var k := j * (nx + 1) + i
				var mid := (pts[k] + pts[k + nx + 2]) * 0.5
				var hole := false
				for t in trunks:
					if Vector2(mid.x, mid.z).distance_to(t.pos) < t.r + 0.01:
						hole = true
				if hole:
					continue
				for idx: int in [k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1]:
					st.add_index(idx)
		st.generate_normals()
		st.generate_tangents()
		var mi := MeshInstance3D.new()
		mi.name = "Tarp"
		mi.mesh = st.commit()
		mi.material_override = StavbyMat.tarp()
		node.add_child(mi)
		_hem(b, pts, nx, nz)
		# rohy: tyč ze zábradlí a lano ke kmeni
		for c: Array in [[0, 0], [nx, 0], [0, nz], [nx, nz]]:
			var corner: Vector3 = pts[c[1] * (nx + 1) + c[0]]
			var px := clampf(corner.x, part.position.x + 0.05, part.end.x - 0.05)
			var pz := clampf(corner.z, part.position.y + 0.05, part.end.y - 0.05)
			var near := {}
			for t in trunks:
				if near.is_empty() or Vector2(px, pz).distance_to(t.pos) < Vector2(px, pz).distance_to(near.pos):
					near = t
			if not near.is_empty() and Vector2(px, pz).distance_to(near.pos) > near.r + 0.3:
				var top := Vector3(px, corner.y - 0.02, pz)
				b.rod("wood_dark", Vector3(px, y, pz), top, 0.033, b.tint(0.2), 8, 0.027, "endgrain")
				b.rod("rope", top, corner, 0.012, Color.WHITE, 5)
			if not near.is_empty():
				var dir := (Vector2(corner.x, corner.z) - (near.pos as Vector2)).normalized()
				var tie := Vector3(near.pos.x + dir.x * near.r, y + ROOF_H + ROOF_PEAK + 0.45, near.pos.y + dir.y * near.r)
				var rope := PackedVector3Array()
				for k in 13:
					var t := k / 12.0
					rope.append(corner.lerp(tie, t) - Vector3(0, 0.07 * sin(PI * t), 0))
				b.tube("rope", rope, 0.012, -1.0, 5, b.tint(0.1))
		for t in trunks:
			if outer.grow(-0.05).has_point(t.pos):
				_lashing(b, t.pos, t.r, y + ROOF_H + ROOF_PEAK - 0.12, 4)
				_lashing(b, t.pos, t.r, y + ROOF_H + ROOF_PEAK + 0.4, 3)
	b.commit(node)
	return node

## Lem s lanem a třásněmi po obvodu plachty.
static func _hem(b: StavbyMesh, pts: Array[Vector3], nx: int, nz: int) -> void:
	var ring := PackedVector3Array()
	for i in nx + 1:
		ring.append(pts[i])
	for j in range(1, nz + 1):
		ring.append(pts[j * (nx + 1) + nx])
	for i in range(nx - 1, -1, -1):
		ring.append(pts[nz * (nx + 1) + i])
	for j in range(nz - 1, -1, -1):
		ring.append(pts[j * (nx + 1)])
	b.tube("rope", ring, 0.012, -1.0, 5, Color(0.8, 0.75, 0.6), false)
	for i in ring.size() - 1:
		var a := ring[i]
		var c := ring[i + 1]
		var k := int(a.distance_to(c) / 0.022) + 1
		for f in k:
			var p := a.lerp(c, (f + 0.5) / k)
			var len := b.rand(0.035, 0.1)
			b.rod("rope", p, p + Vector3(b.rand(-0.015, 0.015), -len, b.rand(-0.015, 0.015)), 0.0045, b.tint(0.3, Color(0.75, 0.7, 0.55)), 3, 0.002)
