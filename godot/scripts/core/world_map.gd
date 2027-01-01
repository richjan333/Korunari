class_name WorldMap
## Pevná mapa světa (kap. 2): stromy, místa, hranice. Jeden zdroj pro pravidla (kolize) i vzhled (les).
## Osy: x, z na zemi, y výška, 1 jednotka = 1 m, terén je rovný (y = 0). Body Vector2 jsou vždy (x, z).

const BOUNDS := Rect2(-30.0, -7.5, 74.0, 51.5)
const MAIN_TREE := Vector2(-2.73, -2.57)
const BUILD_TREES: Array[Vector2] = [Vector2(-2.73, -2.57), Vector2(-5, 1.78), Vector2(0.84, -5.36), Vector2(-6.65, -5.82), Vector2(-4.59, -9.35), Vector2(-8.68, -1.94), Vector2(0.31, -9.26), Vector2(-9.59, 2.08), Vector2(-8.48, -11.38), Vector2(-11.48, -7.11), Vector2(-4.87, -13.59), Vector2(1.14, -13.22), Vector2(-14.27, -0.47), Vector2(5.99, -4.95)]
const LOG_PILES: Array[Vector2] = [Vector2(5.2, 3), Vector2(-5.2, 7.3), Vector2(1, 7.4), Vector2(-8.1, 6.8), Vector2(3.1, 11.6), Vector2(9.4, 8.5)]
const SITES := {
	"kameny": Vector2(1, 3.8), "plachta": Vector2(13.2, 16.6), "taboriste": Vector2(-13.4, 13.2), "hlina": Vector2(3.8, 5.8),
	"potok": Vector2(6.45, 4.6), "dodavka": Vector2(12.2, -2.2), "kulna": Vector2(-24, 37),
	"plot": Vector2(-7.5, 13), "vozik": Vector2(-12.5, 23.5), "pristresek": Vector2(-19.5, 33),
	"boruvky": Vector2(29, 11), "posed": Vector2(37.6, 22.4), "koryto": Vector2(27.4, 34), "autobus": Vector2(36.8, -1.5),
	"kolo": Vector2(6.1, 7.2), "obchodnik": Vector2(-0.9, 5.9), "host": Vector2(7.5, 7.5)}
## Pevné věci na zemi: poloviční rozměry (délka, šířka) a pevné natočení (bez něj se hledá místo mezi kmeny).
const SOLIDS := {"dodavka": {"half": Vector2(1.85, 0.88), "room": Vector2(2.1, 1.0)}, "autobus": {"half": Vector2(2.5, 1.07), "room": Vector2(2.6, 1.15)},
	"kulna": {"half": Vector2(1.55, 1.25), "room": Vector2(1.7, 1.4)}, "vozik": {"half": Vector2(0.75, 0.5), "yaw": 0.9}, "koryto": {"half": Vector2(0.9, 0.32), "yaw": 0.6}}
## Místo bez značky, kde také neroste strom (kdysi tu ležel generátor; les kvůli tomu zůstává stejný).
const CLEARING := Vector2(6.1, 9.2)
## Potok: osa koryta od severu k jihu (vzhled i překážka; brod všude, zpomalení žádné).
const CREEK: Array[Vector2] = [Vector2(11.5, -22), Vector2(9.2, -10), Vector2(7.6, -3), Vector2(7.1, 4.6), Vector2(7.9, 12), Vector2(12, 21), Vector2(17, 32), Vector2(19, 50)]
## Trasa prvního dne (kap. 8).
const ESCAPE: Array[Vector2] = [Vector2(-27, 23), Vector2(-22, 18), Vector2(-16.5, 17.5), Vector2(-11, 18.5), Vector2(-5.5, 16), Vector2(-1, 11.5), Vector2(2, 6)]

static var _trees: Array[Dictionary] = []
static var _yaws := {}

static func build_radius(i: int) -> float:
	return 0.6 if i == 0 else 0.4

## Všechny stromy: {id:String, pos:Vector2, r:float poloměr kmene, kind:String, scale:float, yaw:float, build:bool}.
## kind: smrk, smrk_b, borovice, briza, buk, mlady. Id stavebních stromů t0…t13 (t0 = hlavní smrk), ostatní d0….
static func trees() -> Array[Dictionary]:
	if not _trees.is_empty():
		return _trees
	var rng := RandomNumberGenerator.new()
	rng.seed = 20261220
	for i in BUILD_TREES.size():
		_trees.append({"id": "t%d" % i, "pos": BUILD_TREES[i], "r": build_radius(i), "kind": "smrk" if i % 2 == 0 else "smrk_b", "scale": 1.0 if i == 0 else 0.85, "yaw": rng.randf() * TAU, "build": true})
	var n := 0
	for attempt in 5200:
		var p := Vector2(rng.randf_range(-52, 66), rng.randf_range(-34, 64))
		var inside := BOUNDS.grow(-1.0).has_point(p)
		if rng.randf() > (0.34 if inside else 0.8) or not _free_for_decor(p, 2.3 if inside else 2.7):
			continue
		var roll := rng.randf()
		var kind := "smrk" if roll < 0.34 else "smrk_b" if roll < 0.62 else "borovice" if roll < 0.74 else "briza" if roll < 0.86 else "buk" if roll < 0.95 else "mlady"
		var s := rng.randf_range(0.72, 1.12)
		_trees.append({"id": "d%d" % n, "pos": p, "r": (0.12 if kind == "mlady" else 0.2 if kind == "briza" else 0.34) * s, "kind": kind, "scale": s, "yaw": rng.randf() * TAU, "build": false})
		n += 1
	return _trees

static func tree(id: String) -> Dictionary:
	for t in trees():
		if t.id == id:
			return t
	return {}

static func _free_for_decor(p: Vector2, gap: float) -> bool:
	if p.distance_to(Vector2(1.0, 3.5)) < 7.5 or Rect2(-16, -15.5, 24, 21).has_point(p): # mýtina a stavební háj
		return false
	for q in LOG_PILES:
		if p.distance_to(q) < 1.9:
			return false
	for q: Vector2 in SITES.values() + [CLEARING]:
		if p.distance_to(q) < 2.2:
			return false
	for path: Array[Vector2] in [ESCAPE, CREEK]:
		for i in path.size() - 1:
			if Geometry2D.get_closest_point_to_segment(p, path[i], path[i + 1]).distance_to(p) < 1.9:
				return false
	for t in _trees:
		if p.distance_to(t.pos) < gap:
			return false
	return true

# ---------------------------------------------------------------- pevné věci na zemi

## Natočení, při kterém velký objekt nejméně zasahuje do kmenů.
static func best_yaw(id: String, half: Vector2) -> float:
	if _yaws.has(id):
		return _yaws[id]
	var c: Vector2 = SITES[id]
	var best := 0.0
	var best_cost := 1e9
	for i in 16:
		var yaw := PI * i / 16.0
		var cost := 0.0
		for x in [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0]:
			for z in [-1.0, 0.0, 1.0]:
				var q := c + Vector2(x * half.x, z * half.y).rotated(-yaw)
				for t in trees():
					cost += maxf(0.0, t.r + 0.3 - q.distance_to(t.pos))
		if cost < best_cost:
			best_cost = cost
			best = yaw
	_yaws[id] = best
	return best

static func solid_yaw(id: String) -> float:
	var d: Dictionary = SOLIDS[id]
	return d.yaw if d.has("yaw") else best_yaw(id, d.room)

## Půdorysy pevných věcí jako kruhy (x, z, poloměr) pro chůzi.
static func solid_circles() -> PackedVector3Array:
	var out := PackedVector3Array()
	for id: String in SOLIDS:
		var half: Vector2 = SOLIDS[id].half
		var r := minf(0.25, half.y)
		var inner := half - Vector2.ONE * r
		var nx := maxi(1, ceili(inner.x * 2.0 / 0.3))
		var nz := maxi(1, ceili(inner.y * 2.0 / 0.3)) if inner.y > 0.01 else 0
		for i in nx + 1:
			for j in nz + 1:
				var q := Vector2(lerpf(-inner.x, inner.x, float(i) / nx), lerpf(-inner.y, inner.y, float(j) / nz) if nz > 0 else 0.0)
				var p: Vector2 = (SITES[id] as Vector2) + q.rotated(-solid_yaw(id))
				out.append(Vector3(p.x, p.y, r))
	return out

## Jak daleko je bod od místa; u pevné věci od jejího kraje, ne od středu.
static func site_distance(id: String, p: Vector2) -> float:
	var c: Vector2 = SITES[id]
	if not SOLIDS.has(id):
		return p.distance_to(c)
	var half: Vector2 = SOLIDS[id].half
	var q := (p - c).rotated(solid_yaw(id))
	return q.distance_to(q.clamp(-half, half))
