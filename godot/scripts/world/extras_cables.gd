class_name ExtrasCables
## Natažené kabely (kap. 16): od svorky ke svorce po zábradlí, přes tyče a kmeny, s průvěsy a úchyty.

const R := 0.014
const CLIP_GAP := 0.62       ## rozteč úchytů na zábradlí
const RAIL_Y := 0.8          ## těsně pod madlem
const INSET := 0.1
const POLE_GAP := 4.2        ## rozteč tyčí nad zemí
const POLE_H := 2.5

static var _mat: ShaderMaterial

static func material() -> ShaderMaterial:
	if _mat == null:
		_mat = ShaderMaterial.new()
		_mat.shader = load("res://scripts/world/shaders/extras_kabel.gdshader")
		_mat.set_shader_parameter("noise_tex", StavbyMat.noise3d())
	return _mat

static func set_live(node: Node3D, on: bool) -> void:
	var cable := node.get_node_or_null("Cable") as MeshInstance3D
	if cable:
		cable.set_instance_shader_parameter("live", 1.0 if on else 0.0)
	node.set_meta("live", on)

static func _deck_of(s: GameState, id: String) -> Dictionary:
	return {} if id == "kolo" else s.find_item(id).get("deck", {})

## Bod na obvodu plošiny nejblíž p (po zábradlí).
static func _rail_point(d: Dictionary, p: Vector3) -> Vector3:
	var r: Rect2 = (d.rect as Rect2).grow(-INSET)
	var q := Vector2(clampf(p.x, r.position.x, r.end.x), clampf(p.z, r.position.y, r.end.y))
	var best := Vector2(r.position.x, q.y)
	for c: Vector2 in [Vector2(r.end.x, q.y), Vector2(q.x, r.position.y), Vector2(q.x, r.end.y)]:
		if c.distance_to(Vector2(p.x, p.z)) < best.distance_to(Vector2(p.x, p.z)):
			best = c
	return Vector3(best.x, d.y + RAIL_Y, best.y)

## Poloha na obvodu 0..délka (po směru od levého zadního rohu).
static func _along(r: Rect2, p: Vector2) -> float:
	if absf(p.y - r.position.y) < 0.001:
		return p.x - r.position.x
	if absf(p.x - r.end.x) < 0.001:
		return r.size.x + p.y - r.position.y
	if absf(p.y - r.end.y) < 0.001:
		return r.size.x + r.size.y + r.end.x - p.x
	return r.size.x * 2.0 + r.size.y + r.end.y - p.y

static func _at(r: Rect2, t: float) -> Vector2:
	var per := (r.size.x + r.size.y) * 2.0
	t = fposmod(t, per)
	if t <= r.size.x:
		return r.position + Vector2(t, 0)
	t -= r.size.x
	if t <= r.size.y:
		return Vector2(r.end.x, r.position.y + t)
	t -= r.size.y
	if t <= r.size.x:
		return Vector2(r.end.x - t, r.end.y)
	return Vector2(r.position.x, r.end.y - (t - r.size.x))

## Úchyty po zábradlí z a do b kratší stranou (včetně rohů).
static func _rail_path(d: Dictionary, a: Vector3, b: Vector3) -> Array[Vector3]:
	var r: Rect2 = (d.rect as Rect2).grow(-INSET)
	var per := (r.size.x + r.size.y) * 2.0
	var from := _along(r, Vector2(a.x, a.z))
	var delta := fposmod(_along(r, Vector2(b.x, b.z)) - from + per * 0.5, per) - per * 0.5
	var stops: Array[float] = [0.0, absf(delta)]
	for corner: float in [0.0, r.size.x, r.size.x + r.size.y, r.size.x * 2.0 + r.size.y]:
		var k := fposmod((corner - from) * signf(delta), per)
		if k > 0.08 and k < absf(delta) - 0.08:
			stops.append(k)
	stops.sort()
	var out: Array[Vector3] = []
	for i in stops.size() - 1:
		var n := maxi(1, ceili((stops[i + 1] - stops[i]) / CLIP_GAP))
		for j in n:
			var p := _at(r, from + signf(delta) * lerpf(stops[i], stops[i + 1], float(j) / n))
			out.append(Vector3(p.x, d.y + RAIL_Y, p.y))
	out.append(b)
	return out

## Lomená trasa: body, kde kabel drží. Mezi nimi se prověsí. poles = body nad zemí, pod kterými stojí tyč.
static func route(s: GameState, a: String, b: String) -> Dictionary:
	var pa := Energy.anchor(s, a)
	var pb := Energy.anchor(s, b)
	var da := _deck_of(s, a)
	var db := _deck_of(s, b)
	var points: Array[Vector3] = [pa]
	var poles: Array[Vector3] = []
	var clips: Array[Vector3] = []
	if not da.is_empty() and not db.is_empty() and da.id == db.id:
		if pa.distance_to(pb) > 1.25:
			var path := _rail_path(da, _rail_point(da, pa), _rail_point(da, pb))
			points.append_array(path)
			clips.append_array(path)
	else:
		var head: Array[Vector3] = []
		var tail: Array[Vector3] = []
		if not da.is_empty():
			head.append(_rail_point(da, pb))
		if not db.is_empty():
			tail.append(_rail_point(db, pa))
		if not da.is_empty():
			var path := _rail_path(da, _rail_point(da, pa), head[0])
			points.append_array(path)
			clips.append_array(path)
		var from: Vector3 = points[-1]
		var to: Vector3 = tail[0] if not tail.is_empty() else pb
		if da.is_empty() or db.is_empty():
			# rozpětí od země: po cestě tyče s izolátorem
			var flat := Vector2(to.x - from.x, to.z - from.z).length()
			var n := ceili(flat / POLE_GAP)
			for i in range(1, n):
				var p := from.lerp(to, float(i) / n)
				p.y = maxf(POLE_H, p.y)
				p = _clear_of_trees(p)
				points.append(p)
				poles.append(p)
		if not db.is_empty():
			var path := _rail_path(db, tail[0], _rail_point(db, pb))
			points.append_array(path)
			clips.append_array(path)
	points.append(pb)
	return {"points": points, "poles": poles, "clips": clips}

static func _clear_of_trees(p: Vector3) -> Vector3:
	for t in WorldMap.trees():
		var d := Vector2(p.x, p.z) - (t.pos as Vector2)
		if d.length() < t.r + 0.25:
			var q: Vector2 = (t.pos as Vector2) + (d.normalized() if d.length() > 0.01 else Vector2.RIGHT) * (float(t.r) + 0.03)
			return Vector3(q.x, p.y, q.y)
	return p

static func _sampled(points: Array) -> PackedVector3Array:
	var out := PackedVector3Array()
	for i in points.size() - 1:
		var a: Vector3 = points[i]
		var b: Vector3 = points[i + 1]
		var length := a.distance_to(b)
		if length < 0.02:
			continue
		var sag := clampf(length * length * 0.012 + 0.015, 0.0, 0.42) * clampf(1.0 - absf(a.y - b.y) / length, 0.15, 1.0)
		var n := clampi(ceili(length / 0.16), 3, 40)
		for k in n:
			var t := float(k) / n
			out.append(a.lerp(b, t) - Vector3(0, sag * 4.0 * t * (1.0 - t), 0))
	out.append(points[-1])
	return out

static func build(s: GameState, a: String, b: String) -> Node3D:
	var node := Node3D.new()
	var r := route(s, a, b)
	var mesh := StavbyMesh.new(hash(a + b))
	mesh.tube("iron", _sampled(r.points), R, -1.0, 7)
	var cable := mesh.commit(node)[0]
	cable.name = "Cable"
	cable.material_override = material()
	for p: Vector3 in r.clips:
		# kožený úchyt s hřebíkem
		mesh.rod("rope", p + Vector3(0, -0.028, 0), p + Vector3(0, 0.032, 0), 0.022, Color(0.55, 0.4, 0.25), 7)
		mesh.rod("iron", p + Vector3(0, 0.03, 0), p + Vector3(0, 0.05, 0), 0.008, Color.WHITE, 6)
	for p: Vector3 in r.poles:
		if _on_trunk(p):
			_insulator(mesh, p)
			continue
		var lean := Vector3(mesh.rand(-0.06, 0.06), 0, mesh.rand(-0.06, 0.06))
		mesh.tube("bark", PackedVector3Array([Vector3(p.x, -0.05, p.z) + lean, Vector3(p.x, p.y * 0.5, p.z) + lean * 0.3, p + Vector3(0, 0.07, 0)]), 0.065, 0.045, 9, mesh.tint(0.2), true, "endgrain")
		for i in 3:
			var ang := TAU * i / 3.0 + 0.4
			mesh.rod("wood_dark", Vector3(p.x + cos(ang) * 0.22, 0.0, p.z + sin(ang) * 0.22) + lean, Vector3(p.x, 0.42, p.z) + lean * 0.8, 0.028, mesh.tint(0.2), 7)
		_insulator(mesh, p)
	# svorky na koncích: tyčka od kusu a porcelánový izolátor
	for end: Vector3 in [r.points[0], r.points[-1]]:
		mesh.rod("iron", end + Vector3(0, -0.26, 0), end, 0.009, Color.WHITE, 6)
		_insulator(mesh, end)
	mesh.commit(node)
	node.set_meta("ends", [r.points[0], r.points[-1]])
	node.set_meta("wire", [a, b])
	return node

static func _on_trunk(p: Vector3) -> bool:
	for t in WorldMap.trees():
		if Vector2(p.x, p.z).distance_to(t.pos) < t.r + 0.1:
			return true
	return false

static func _insulator(mesh: StavbyMesh, p: Vector3) -> void:
	mesh.lathe("paint", p + Vector3(0, -0.035, 0), PackedVector2Array([Vector2(0.018, 0), Vector2(0.032, 0.012), Vector2(0.02, 0.028), Vector2(0.03, 0.044), Vector2(0.012, 0.062), Vector2(0.0, 0.066)]), 10, Color(0.75, 0.76, 0.68))
