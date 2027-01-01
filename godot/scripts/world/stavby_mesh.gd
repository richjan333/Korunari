class_name StavbyMesh
extends RefCounted
## Skladač tvarů: hranoly se sraženými hranami, tyče, lana a rotační tělesa. Vše jednoho materiálu
## skončí v jedné síti (málo vykreslení). Barva = odstín kusu (sRGB), UV.y běží po délce (léta dřeva).

var _st := {}          # materiál → SurfaceTool
var _rng := RandomNumberGenerator.new()

func _init(seed_value := 1) -> void:
	_rng.seed = seed_value

func rand(a: float, b: float) -> float:
	return _rng.randf_range(a, b)

func tint(spread := 0.14, base := Color.WHITE) -> Color:
	var v := 1.0 - _rng.randf() * spread
	var w := _rng.randf_range(-spread, spread) * 0.25
	return Color(clampf(base.r * v * (1.0 + w), 0, 1), clampf(base.g * v, 0, 1), clampf(base.b * v * (1.0 - w), 0, 1))

func _tool(mat: String) -> SurfaceTool:
	if not _st.has(mat):
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		_st[mat] = st
	return _st[mat]

func _vert(st: SurfaceTool, p: Vector3, n: Vector3, uv: Vector2, c: Color) -> void:
	st.set_color(c.srgb_to_linear())
	st.set_uv(uv)
	st.set_normal(n)
	st.add_vertex(p)

## Trojúhelník; pořadí vrcholů si srovná podle normály (přední strana ven).
func tri(mat: String, p: Array, n: Array, uv: Array, c: Color) -> void:
	var st := _tool(mat)
	var face: Vector3 = (p[1] - p[0]).cross(p[2] - p[0])
	var order := [0, 2, 1] if face.dot(n[0] + n[1] + n[2]) > 0.0 else [0, 1, 2]
	for i: int in order:
		_vert(st, p[i], n[i], uv[i], c)

func quad(mat: String, p: Array, n: Array, uv: Array, c: Color) -> void:
	tri(mat, [p[0], p[1], p[2]], [n[0], n[1], n[2]], [uv[0], uv[1], uv[2]], c)
	tri(mat, [p[0], p[2], p[3]], [n[0], n[2], n[3]], [uv[0], uv[2], uv[3]], c)

## Hranol se sraženými hranami. xf = poloha a natočení středu, size = plné rozměry.
func box(mat: String, xf: Transform3D, size: Vector3, c := Color.WHITE, bevel := 0.008) -> void:
	var h := size * 0.5
	var b := minf(bevel, minf(h.x, minf(h.y, h.z)) * 0.6)
	var long := size.max_axis_index()
	var off := Vector2(_rng.randf(), _rng.randf())
	var bs := xf.basis
	# bod na stěně "axis": v ose stěny plný rozměr, v ostatních zmenšený o sražení
	var pt := func(axis: int, sg: Vector3) -> Vector3:
		var v := Vector3((h.x - b) * sg.x, (h.y - b) * sg.y, (h.z - b) * sg.z)
		v[axis] = h[axis] * sg[axis]
		return v
	var uv_of := func(axis: int, v: Vector3) -> Vector2:
		var along := long if long != axis else (axis + 1) % 3
		var across := 3 - axis - along
		return Vector2(v[across], v[along]) + off
	var put := func(points: Array, axes: Array, uv_axis: int) -> void:
		var p := []
		var n := []
		var uv := []
		for i in points.size():
			var nn := Vector3.ZERO
			nn[axes[i]] = signf((points[i] as Vector3)[axes[i]])
			p.append(xf * (points[i] as Vector3))
			n.append((bs * nn).normalized())
			uv.append(uv_of.call(uv_axis, points[i]))
		if p.size() == 4:
			quad(mat, p, n, uv, c)
		else:
			tri(mat, p, n, uv, c)
	for a in 3: # stěny
		var u := (a + 1) % 3
		var w := (a + 2) % 3
		for s: float in [-1.0, 1.0]:
			var pts := []
			for q: Array in [[-1, -1], [1, -1], [1, 1], [-1, 1]]:
				var sg := Vector3.ZERO
				sg[a] = s
				sg[u] = q[0]
				sg[w] = q[1]
				pts.append(pt.call(a, sg))
			put.call(pts, [a, a, a, a], a)
	if b <= 0.0:
		return
	for a in 3: # hrany rovnoběžné s osou a
		var u := (a + 1) % 3
		var w := (a + 2) % 3
		for su: float in [-1.0, 1.0]:
			for sw: float in [-1.0, 1.0]:
				var s0 := Vector3.ZERO
				s0[a] = -1
				s0[u] = su
				s0[w] = sw
				var s1 := s0
				s1[a] = 1
				put.call([pt.call(u, s0), pt.call(u, s1), pt.call(w, s1), pt.call(w, s0)], [u, u, w, w], u if u != long else w)
	for i in 8: # rohy
		var sg := Vector3(1 if i & 1 else -1, 1 if i & 2 else -1, 1 if i & 4 else -1)
		put.call([pt.call(0, sg), pt.call(1, sg), pt.call(2, sg)], [0, 1, 2], 0)

## Hranol zadaný středem a otočením kolem Y.
func block(mat: String, pos: Vector3, size: Vector3, c := Color.WHITE, yaw := 0.0, bevel := 0.008) -> void:
	box(mat, Transform3D(Basis(Vector3.UP, yaw), pos), size, c, bevel)

## Trám z bodu a do bodu b s průřezem w × h.
func beam(mat: String, a: Vector3, b: Vector3, w: float, h: float, c := Color.WHITE, bevel := 0.01) -> void:
	var d := b - a
	var len := d.length()
	if len < 0.001:
		return
	var z := d / len
	var up := Vector3.UP if absf(z.y) < 0.98 else Vector3.RIGHT
	var x := up.cross(z).normalized()
	box(mat, Transform3D(Basis(x, z.cross(x), z), (a + b) * 0.5), Vector3(w, h, len), c, bevel)

## Oblá tyč nebo lano po lomené čáře; r0 → r1 od začátku ke konci, cap = zavřené konce.
func tube(mat: String, pts: PackedVector3Array, r0: float, r1 := -1.0, sides := 8, c := Color.WHITE, cap := true, cap_mat := "") -> void:
	if r1 < 0.0:
		r1 = r0
	var n := pts.size()
	var rings := []
	var norms := []
	var lens := PackedFloat32Array()
	var len := 0.0
	var side := Vector3.ZERO
	for i in n:
		var dir := (pts[mini(i + 1, n - 1)] - pts[maxi(i - 1, 0)]).normalized()
		if i == 0:
			side = dir.cross(Vector3.UP if absf(dir.y) < 0.95 else Vector3.RIGHT).normalized()
		else:
			len += pts[i].distance_to(pts[i - 1])
		side = (side - dir * side.dot(dir)).normalized()
		var other := dir.cross(side)
		var r := lerpf(r0, r1, float(i) / maxf(1.0, n - 1))
		var ring := PackedVector3Array()
		var nr := PackedVector3Array()
		for k in sides + 1:
			var a := TAU * k / sides
			var nv := side * cos(a) + other * sin(a)
			ring.append(pts[i] + nv * r)
			nr.append(nv)
		rings.append(ring)
		norms.append(nr)
		lens.append(len)
	var circ := TAU * r0
	for i in n - 1:
		for k in sides:
			var u0 := circ * k / sides
			var u1 := circ * (k + 1) / sides
			quad(mat, [rings[i][k], rings[i][k + 1], rings[i + 1][k + 1], rings[i + 1][k]], [norms[i][k], norms[i][k + 1], norms[i + 1][k + 1], norms[i + 1][k]],
				[Vector2(u0, lens[i]), Vector2(u1, lens[i]), Vector2(u1, lens[i + 1]), Vector2(u0, lens[i + 1])], c)
	if not cap:
		return
	var cm := cap_mat if cap_mat != "" else mat
	for end: Array in [[0, (pts[0] - pts[1]).normalized()], [n - 1, (pts[n - 1] - pts[n - 2]).normalized()]]:
		var i: int = end[0]
		var nv: Vector3 = end[1]
		var ring: PackedVector3Array = rings[i]
		var r := lerpf(r0, r1, float(i) / maxf(1.0, n - 1))
		for k in sides:
			var a := TAU * k / sides
			var a2 := TAU * (k + 1) / sides
			tri(cm, [pts[i], ring[k], ring[k + 1]], [nv, nv, nv], [Vector2.ZERO, Vector2(cos(a), sin(a)) * r, Vector2(cos(a2), sin(a2)) * r], c)

func rod(mat: String, a: Vector3, b: Vector3, r: float, c := Color.WHITE, sides := 8, r1 := -1.0, cap_mat := "") -> void:
	tube(mat, PackedVector3Array([a, b]), r, r1, sides, c, true, cap_mat)

## Rotační těleso kolem svislé osy v místě pos; profile = [Vector2(poloměr, výška)] zdola nahoru.
## Hrany profilu jsou ostré; inner = i vnitřní stěna (otevřená nádoba).
func lathe(mat: String, pos: Vector3, profile: PackedVector2Array, sides := 18, c := Color.WHITE, squash := Vector2.ONE) -> void:
	var v := 0.0
	for i in profile.size() - 1:
		var p := profile[i]
		var q := profile[i + 1]
		var d := q - p
		var nn := Vector2(d.y, -d.x).normalized()
		var seg := d.length()
		for k in sides:
			var a := TAU * k / sides
			var a2 := TAU * (k + 1) / sides
			var e := Vector3(cos(a) * squash.x, 0, sin(a) * squash.y)
			var e2 := Vector3(cos(a2) * squash.x, 0, sin(a2) * squash.y)
			var n1 := Vector3(cos(a) * nn.x, nn.y, sin(a) * nn.x).normalized()
			var n2 := Vector3(cos(a2) * nn.x, nn.y, sin(a2) * nn.x).normalized()
			var u := a * maxf(p.x, q.x)
			var u2 := a2 * maxf(p.x, q.x)
			var pa := pos + e * p.x + Vector3(0, p.y, 0)
			var pb := pos + e2 * p.x + Vector3(0, p.y, 0)
			var qb := pos + e2 * q.x + Vector3(0, q.y, 0)
			var qa := pos + e * q.x + Vector3(0, q.y, 0)
			if p.x < 0.0001:
				tri(mat, [pa, qb, qa], [n1, n2, n1], [Vector2(u, v), Vector2(u2, v + seg), Vector2(u, v + seg)], c)
			elif q.x < 0.0001:
				tri(mat, [pa, pb, qa], [n1, n2, n1], [Vector2(u, v), Vector2(u2, v), Vector2(u, v + seg)], c)
			else:
				quad(mat, [pa, pb, qb, qa], [n1, n2, n2, n1], [Vector2(u, v), Vector2(u2, v), Vector2(u2, v + seg), Vector2(u, v + seg)], c)
		v += seg

## Hotové sítě pod parent; vrací vytvořené uzly.
func commit(parent: Node3D, prefix := "", shadows := true) -> Array[MeshInstance3D]:
	var out: Array[MeshInstance3D] = []
	for mat: String in _st:
		var st: SurfaceTool = _st[mat]
		st.generate_tangents()
		var mi := MeshInstance3D.new()
		mi.name = prefix + mat
		mi.mesh = st.commit()
		mi.material_override = StavbyMat.surface(mat)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		parent.add_child(mi)
		out.append(mi)
	_st.clear()
	return out
