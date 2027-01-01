class_name ExtrasProps
## Obchodníkův vozík a příběhové stavby (kap. 16–18) z tvarů a PBR materiálů. Uzel stojí v bodě z pravidel.

const MAST_H := 2.5          ## plošinka stožáru (reflektor je 2,6 nad palubou)
const SPOT_RANGE := 30.0
const SPOT_ENERGY := 14.0
const TRADER_SCRIPT := "res://scripts/people/character_view.gd"

## Pomalé otáčení reflektoru a kývání zavěšeného balíku.
class Mover extends Node3D:
	var speed := 0.0
	var sway := 0.0
	var t := 0.0

	func _process(dt: float) -> void:
		t += dt
		rotate_y(speed * dt)
		if sway > 0.0:
			rotation.z = sin(t * 1.1) * sway
			rotation.x = sin(t * 0.73 + 1.0) * sway * 0.6

static var _shared := {}

static func build(p: Dictionary, free := 0) -> Node3D:
	var n := Node3D.new()
	n.position = p.pos
	n.set_meta("kind", p.kind)
	n.set_meta("on", p.on)
	var b := StavbyMesh.new(hash(p.kind + str(p.pos)))
	match p.kind:
		"stozar": _mast(b, n, p)
		"reflektor": _reflector(b, n, p.on)
		"radio":
			n.rotation.y = _face_center(p)
			_radio(b, n, p.on)
		"antena": _antenna(b, p.pos)
		"balik": _parcel(b, n)
		"osetrovna":
			n.rotation.y = free * PI / 2.0
			_infirmary(b, n, p.on)
		"svetlo_v_dalce": _far_light(n, p.on)
	b.commit(n)
	return n

static func _face_center(p: Dictionary) -> float:
	var d: Dictionary = Hra.s.deck(p.deck) if Hra.s else {}
	if d.is_empty():
		return 0.0
	var to: Vector2 = (d.rect as Rect2).get_center() - Vector2(p.pos.x, p.pos.z)
	return atan2(to.x, to.y)

## Do které strany (0..3: +z, +x, -z, -x) je od buňky na plošině volno.
static func free_side(s: GameState, deck: String, pos: Vector3) -> int:
	var d := s.deck(deck)
	if d.is_empty():
		return 0
	var cell := Vector2i(((Vector2(pos.x, pos.z) - (d.rect as Rect2).position) / Balance.CELL).floor())
	var dirs := [Vector2i(0, 1), Vector2i(1, 0), Vector2i(0, -1), Vector2i(-1, 0)]
	for i in 4:
		if Furniture.why_not(s, deck, "crate", cell + dirs[i], 0) == "":
			return i
	return 0

static func _mesh(parent: Node3D, mesh: Mesh, mat: Material, pos := Vector3.ZERO, shadows := false) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.position = pos
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)
	return mi

static func _glow(color: Color, energy: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color * 0.5
	m.roughness = 0.25
	if energy > 0.0:
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = energy
	return m

static func _rope(b: StavbyMesh, a: Vector3, e: Vector3, sag: float, r := 0.011, c := Color(0.85, 0.75, 0.55)) -> void:
	var pts := PackedVector3Array()
	for k in 13:
		var t := k / 12.0
		pts.append(a.lerp(e, t) - Vector3(0, sag * 4.0 * t * (1.0 - t), 0))
	b.tube("rope", pts, r, -1.0, 5, c, false)

static func _ring(b: StavbyMesh, mat: String, c: Vector3, u: Vector3, v: Vector3, r: float, thick: float, col := Color.WHITE) -> void:
	var pts := PackedVector3Array()
	for i in 25:
		var a := TAU * i / 24.0
		pts.append(c + (u * cos(a) + v * sin(a)) * r)
	b.tube(mat, pts, thick, -1.0, 6, col, false)

# ---------------- stožár a reflektor ----------------

static func _mast(b: StavbyMesh, n: Node3D, p: Dictionary) -> void:
	var foot := [Vector3(-0.21, 0, -0.21), Vector3(0.21, 0, -0.21), Vector3(0.21, 0, 0.21), Vector3(-0.21, 0, 0.21)]
	var head: Array[Vector3] = []
	for f: Vector3 in foot:
		head.append(Vector3(f.x * 0.72, MAST_H - 0.16, f.z * 0.72))
	for i in 4:
		var f: Vector3 = foot[i]
		b.tube("wood", PackedVector3Array([f, f.lerp(head[i], 0.5), head[i]]), 0.042, 0.035, 9, b.tint(0.25), true, "endgrain")
		var f2: Vector3 = foot[(i + 1) % 4]
		var h2: Vector3 = head[(i + 1) % 4]
		for k in 3: # příčky a křížové vzpěry
			var lo := 0.08 + k * 0.31
			var hi := lo + 0.31
			b.beam("wood_dark", f.lerp(head[i], lo), f2.lerp(h2, lo), 0.034, 0.045, b.tint(0.2))
			b.beam("wood_dark", f.lerp(head[i], lo if k % 2 else hi), f2.lerp(h2, hi if k % 2 else lo), 0.028, 0.032, b.tint(0.3))
		for k: float in [0.08, 0.39, 0.7, 0.99]:
			_ring(b, "rope", f.lerp(head[i], k), Vector3.RIGHT, Vector3.BACK, 0.044, 0.011)
	for i in 5:
		b.block("wood", Vector3(0, MAST_H - 0.13, -0.18 + i * 0.09), Vector3(0.46, 0.04, 0.082), b.tint(0.35), b.rand(-0.02, 0.02))
	# ráhno s vlajkou, vzadu, aby nepřekáželo reflektoru
	var spar := Vector3(-0.2, 0, -0.2)
	var top := Vector3(-0.2, 4.7, -0.2)
	b.tube("wood", PackedVector3Array([spar + Vector3(0, 1.8, 0), spar.lerp(top, 0.7), top]), 0.038, 0.02, 10, b.tint(0.15), true, "endgrain")
	b.beam("wood_dark", top + Vector3(-0.3, -0.32, 0), top + Vector3(0.3, -0.32, 0), 0.025, 0.025)
	b.lathe("brass", top, PackedVector2Array([Vector2(0.02, 0), Vector2(0.035, 0.025), Vector2(0.02, 0.05), Vector2(0.0, 0.075)]), 10)
	for k in 7: # cípatá vlajka
		var x0 := k * 0.075
		var wave := sin(k * 1.4) * 0.03
		b.box("cloth", Transform3D(Basis(Vector3.UP, cos(k * 1.4) * 0.35), top + Vector3(0.04 + x0, -0.1 - k * 0.006, wave)), Vector3(0.078, 0.17 - k * 0.021, 0.006), Color(0.75, 0.36, 0.14), 0.0)
	# lanoví: k rohům plošiny
	var d: Dictionary = Hra.s.deck(p.deck) if Hra.s else {}
	if d.is_empty():
		return
	var r: Rect2 = (d.rect as Rect2).grow(-0.08)
	var local := func(c: Vector2) -> Vector3: return Vector3(c.x - n.position.x, 0.04, c.y - n.position.z)
	var corners: Array[Vector3] = []
	for c: Vector2 in [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]:
		corners.append(local.call(c))
	corners.sort_custom(func(x: Vector3, y: Vector3) -> bool: return x.length() < y.length())
	for i in 3:
		var at: Vector3 = corners[i]
		_rope(b, top + Vector3(0, -0.34, 0), at + Vector3(0, 0.86, 0), 0.07)
		b.rod("iron", at + Vector3(0, 0.76, 0), at + Vector3(0, 0.88, 0), 0.022, Color.WHITE, 8)
	_rope(b, top + Vector3(0.28, -0.32, 0), Vector3(0.2, MAST_H - 0.1, 0.2), 0.02, 0.007)
	_rope(b, top + Vector3(-0.28, -0.32, 0), Vector3(-0.2, MAST_H - 0.1, 0.2), 0.02, 0.007)

static func _reflector(b: StavbyMesh, n: Node3D, on: bool) -> void:
	# točna na plošince
	b.lathe("iron", Vector3.ZERO, PackedVector2Array([Vector2(0.0, -0.11), Vector2(0.14, -0.11), Vector2(0.13, -0.075), Vector2(0.04, -0.06), Vector2(0.035, -0.02), Vector2(0.0, -0.02)]), 20)
	var pivot := Mover.new()
	pivot.name = "Pivot"
	pivot.speed = 0.22 if on else 0.0
	pivot.rotation.y = 0.55
	n.add_child(pivot)
	var head := StavbyMesh.new(31)
	var y := 0.16
	for s: float in [-1.0, 1.0]:
		head.beam("iron", Vector3(s * 0.235, -0.04, 0), Vector3(s * 0.235, y, 0), 0.022, 0.05)
		head.rod("brass", Vector3(s * 0.205, y, 0), Vector3(s * 0.262, y, 0), 0.028, Color.WHITE, 12)
	head.beam("iron", Vector3(-0.24, -0.04, 0), Vector3(0.24, -0.04, 0), 0.05, 0.022)
	# buben ležící ve směru +z
	var shell := [[-0.17, 0.05], [-0.15, 0.13], [-0.08, 0.18], [0.1, 0.2], [0.12, 0.215], [0.145, 0.215]]
	for i in shell.size() - 1:
		head.tube("rust" if i < 3 else "metal", PackedVector3Array([Vector3(0, y, shell[i][0]), Vector3(0, y, shell[i + 1][0])]), shell[i][1], shell[i + 1][1], 24, Color(0.8, 0.8, 0.75), i == 0)
	_ring(head, "iron", Vector3(0, y, 0.15), Vector3.RIGHT, Vector3.UP, 0.212, 0.018)
	_ring(head, "iron", Vector3(0, y, -0.02), Vector3.RIGHT, Vector3.UP, 0.194, 0.012)
	head.rod("iron", Vector3(-0.2, y, 0.162), Vector3(0.2, y, 0.162), 0.006, Color.WHITE, 5)
	head.rod("iron", Vector3(0, y - 0.2, 0.162), Vector3(0, y + 0.2, 0.162), 0.006, Color.WHITE, 5)
	for k in 5: # chladicí žebra
		head.rod("iron", Vector3(-0.1 + k * 0.05, y + 0.14, -0.13), Vector3(-0.1 + k * 0.05, y + 0.22, -0.1), 0.006, Color.WHITE, 4)
	head.commit(pivot)
	var lens := CylinderMesh.new()
	lens.top_radius = 0.19
	lens.bottom_radius = 0.19
	lens.height = 0.012
	lens.radial_segments = 28
	var l := _mesh(pivot, lens, _glow(Color(1.0, 0.93, 0.76), 5.0 if on else 0.0), Vector3(0, y, 0.135))
	l.name = "Lens"
	l.rotation.x = PI / 2.0
	if not on:
		return
	var tilt := Node3D.new()
	tilt.name = "Beam"
	tilt.position = Vector3(0, y, 0.17)
	tilt.rotation.x = 0.05
	pivot.add_child(tilt)
	var spot := SpotLight3D.new()
	spot.name = "Spot"
	spot.rotation.y = PI
	spot.light_color = Color(1.0, 0.92, 0.74)
	spot.light_energy = SPOT_ENERGY
	spot.spot_range = SPOT_RANGE
	spot.spot_angle = 11.0
	spot.spot_attenuation = 0.6
	spot.light_volumetric_fog_energy = 1.6
	spot.shadow_enabled = true
	Quality.setup_light(spot)
	spot.light_size = 0.1
	tilt.add_child(spot)
	# pára ve světle: jemný kužel s plynoucím šumem
	var cone := CylinderMesh.new()
	cone.top_radius = 0.17
	cone.bottom_radius = 2.4
	cone.height = 17.0
	cone.radial_segments = 40
	cone.rings = 24
	cone.cap_top = false
	cone.cap_bottom = false
	if not _shared.has("cone"):
		var m := ShaderMaterial.new()
		m.shader = load("res://scripts/world/shaders/extras_kuzel.gdshader")
		m.set_shader_parameter("noise_tex", StavbyMat.noise3d())
		_shared["cone"] = m
	var mi := _mesh(tilt, cone, _shared["cone"], Vector3(0, 0, 8.5))
	mi.name = "Cone"
	mi.rotation.x = -PI / 2.0
	mi.set_instance_shader_parameter("half_len", 8.5)

# ---------------- rádio, anténa, balík ----------------

static func _crate(b: StavbyMesh, size: Vector3) -> void:
	var h := size * 0.5
	for i in 4:
		var y := size.y * (i + 0.5) / 4.0
		for z: float in [-h.z, h.z]:
			b.block("wood", Vector3(0, y, z), Vector3(size.x, size.y / 4.0 - 0.01, 0.022), b.tint(0.35))
		for x: float in [-h.x, h.x]:
			b.block("wood", Vector3(x, y, 0), Vector3(0.022, size.y / 4.0 - 0.01, size.z), b.tint(0.35))
	for x: float in [-h.x, h.x]:
		for z: float in [-h.z, h.z]:
			b.block("wood_dark", Vector3(x, h.y, z), Vector3(0.045, size.y + 0.012, 0.045), b.tint(0.2))
	for i in 3:
		b.block("wood", Vector3(0, size.y + 0.012, (i - 1) * size.z / 3.0), Vector3(size.x + 0.03, 0.022, size.z / 3.0 - 0.006), b.tint(0.35))

static func _radio(b: StavbyMesh, n: Node3D, on: bool) -> void:
	_crate(b, Vector3(0.44, 0.38, 0.34))
	var y := 0.405
	var olive := Color(0.3, 0.33, 0.22)
	b.block("paint", Vector3(0, y + 0.115, -0.02), Vector3(0.38, 0.22, 0.18), olive, 0.0, 0.014)
	var front := 0.071
	b.block("metal", Vector3(0, y + 0.115, front), Vector3(0.35, 0.19, 0.006), Color(0.45, 0.47, 0.45))
	for i in 7: # mřížka reproduktoru
		b.rod("iron", Vector3(-0.155, y + 0.05 + i * 0.022, front + 0.005), Vector3(-0.045, y + 0.05 + i * 0.022, front + 0.005), 0.0055, Color.WHITE, 6)
	var dial := BoxMesh.new()
	dial.size = Vector3(0.17, 0.062, 0.006)
	var d := _mesh(n, dial, _glow(Color(1.0, 0.66, 0.24), 2.6 if on else 0.12), Vector3(0.075, y + 0.157, front + 0.004))
	d.name = "Dial"
	for i in 15: # stupnice a ručička
		b.block("iron", Vector3(0.0 + i * 0.0107, y + 0.17, front + 0.008), Vector3(0.002, 0.022 if i % 7 == 0 else 0.012, 0.002), Color.WHITE, 0.0, 0.0)
	b.block("paint", Vector3(0.1, y + 0.155, front + 0.01), Vector3(0.004, 0.056, 0.003), Color(0.75, 0.1, 0.06), 0.0, 0.0)
	for x: float in [0.03, 0.12]:
		b.rod("iron", Vector3(x, y + 0.07, front), Vector3(x, y + 0.07, front + 0.03), 0.027, Color.WHITE, 16, 0.023)
		b.rod("brass", Vector3(x, y + 0.07, front + 0.03), Vector3(x, y + 0.07, front + 0.036), 0.012, Color.WHITE, 12)
	var lamp := SphereMesh.new()
	lamp.radius = 0.009
	lamp.height = 0.018
	_mesh(n, lamp, _glow(Color(1.0, 0.25, 0.1), 5.0 if on else 0.0), Vector3(0.158, y + 0.09, front + 0.008))
	# držadlo, prut antény a mikrofon na kroucené šňůře
	b.tube("iron", PackedVector3Array([Vector3(-0.12, y + 0.22, 0), Vector3(-0.1, y + 0.265, 0), Vector3(0.06, y + 0.265, 0), Vector3(0.08, y + 0.22, 0)]), 0.009, -1.0, 6)
	b.tube("metal", PackedVector3Array([Vector3(0.16, y + 0.22, -0.06), Vector3(0.19, y + 0.6, -0.075), Vector3(0.25, y + 0.98, -0.09)]), 0.006, 0.002, 6)
	var cord := PackedVector3Array()
	for i in 80:
		var t := i / 79.0
		var a := t * TAU * 11.0
		cord.append(Vector3(-0.19, y + 0.08, 0.04).lerp(Vector3(-0.1, y + 0.03, 0.14), t) + Vector3(cos(a) * 0.01, sin(a) * 0.01 - 0.06 * sin(PI * t), 0))
	b.tube("iron", cord, 0.003, -1.0, 4, Color.WHITE, false)
	b.block("iron", Vector3(-0.085, y + 0.045, 0.14), Vector3(0.05, 0.04, 0.075), Color.WHITE, 0.3, 0.015)
	b.block("cloth", Vector3(0.13, y + 0.005, 0.12), Vector3(0.11, 0.008, 0.08), Color(0.85, 0.8, 0.65), -0.25)
	if on:
		var l := OmniLight3D.new()
		l.name = "Light"
		l.position = Vector3(0.07, y + 0.16, 0.16)
		l.light_color = Color(1.0, 0.65, 0.28)
		l.light_energy = 0.45
		l.omni_range = 1.4
		n.add_child(l)

static func _nearest_tree(p: Vector3) -> Dictionary:
	var best := {}
	for t in WorldMap.trees():
		if best.is_empty() or Vector2(p.x, p.z).distance_to(t.pos) < Vector2(p.x, p.z).distance_to(best.pos):
			best = t
	return best

static func _antenna(b: StavbyMesh, pos: Vector3) -> void:
	var t := _nearest_tree(pos)
	var out := Vector3(pos.x - t.pos.x, 0, pos.z - t.pos.y).normalized()
	var side := out.cross(Vector3.UP)
	var c := Vector2(t.pos.x - pos.x, t.pos.y - pos.z)
	var trunk := Vector3(c.x, 0, c.y)
	var r: float = t.r
	var h := 2.25
	var pole := trunk + out * (r + 0.2)
	var alu := Color(1.0, 1.0, 1.0)
	for y: float in [h, h + 0.55]:
		DeckBuilder._lashing(b, c, r, y - 0.05, 4)
		b.beam("wood_dark", trunk + out * r * 0.9 + Vector3(0, y, 0), pole + Vector3(0, y, 0), 0.06, 0.06, b.tint(0.2))
		_ring(b, "iron", pole + Vector3(0, y, 0), Vector3.RIGHT, Vector3.BACK, 0.028, 0.008)
	b.rod("metal", pole + Vector3(0, h - 0.15, 0), pole + Vector3(0, h + 1.7, 0), 0.02, alu, 10, 0.016)
	# směrovka: ráhno a pět prvků, míří od kmene
	var boom := pole + Vector3(0, h + 1.5, 0)
	b.rod("metal", boom - out * 0.12, boom + out * 0.72, 0.014, alu, 8)
	var lens := [0.62, 0.52, 0.45, 0.4, 0.35]
	for i in 5:
		var at := boom - out * 0.1 + out * (i * 0.2)
		b.rod("metal", at - side * lens[i] * 0.5, at + side * lens[i] * 0.5, 0.008, alu, 7)
		b.block("iron", at, Vector3(0.035, 0.045, 0.035), Color.WHITE)
	_ring(b, "brass", boom + out * 0.1, side, Vector3.UP, 0.07, 0.007)
	_rope(b, boom + out * 0.68, pole + Vector3(0, h + 1.05, 0), 0.01, 0.004)
	# svod dolů do krabičky s cívkou
	var box := trunk + out * (r + 0.05) + Vector3(0, 0.95, 0)
	var wire := PackedVector3Array([boom + out * 0.1 - Vector3(0, 0.07, 0), pole + Vector3(0, h + 1.1, 0) + side * 0.04, pole + Vector3(0, h, 0) + side * 0.04,
		trunk + out * (r + 0.04) + side * 0.07 + Vector3(0, 1.7, 0), box + Vector3(0, 0.08, 0)])
	b.tube("iron", wire, 0.007, -1.0, 5)
	b.block("paint", box, Vector3(0.13, 0.17, 0.08), Color(0.28, 0.32, 0.24), atan2(out.x, out.z), 0.012)
	_ring(b, "rust", box + Vector3(0, -0.17, 0) + out * 0.02, side, Vector3.UP, 0.06, 0.012)

static func _parcel(b: StavbyMesh, n: Node3D) -> void:
	var top := Vector3(0, 2.05, 0)
	for i in 3:
		var a := TAU * i / 3.0 + 0.5
		var foot := Vector3(cos(a) * 0.78, -0.03, sin(a) * 0.78)
		b.tube("bark", PackedVector3Array([foot, foot.lerp(top, 0.55), top + (top - foot).normalized() * 0.22]), 0.055, 0.035, 10, b.tint(0.2), true, "endgrain")
	DeckBuilder._lashing(b, Vector2.ZERO, 0.035, top.y - 0.09, 6)
	var hang := Mover.new()
	hang.name = "Hang"
	hang.sway = 0.05
	hang.position = top
	n.add_child(hang)
	var h := StavbyMesh.new(9)
	var c := Vector3(0, -1.18, 0)
	h.rod("rope", Vector3.ZERO, c + Vector3(0, 0.22, 0), 0.012, Color(0.85, 0.75, 0.55), 6)
	h.box("cloth", Transform3D(Basis(Vector3.UP, 0.4), c), Vector3(0.4, 0.3, 0.32), Color(0.68, 0.55, 0.36), 0.09)
	var bs := Basis(Vector3.UP, 0.4)
	for axis: Vector3 in [bs.x, bs.z]:
		var w := 0.2 if axis == bs.x else 0.16
		var pts := PackedVector3Array()
		for q: Vector2 in [Vector2(0, 0.165), Vector2(0.86, 0.15), Vector2(1.02, 0.08), Vector2(1.02, -0.08), Vector2(0.86, -0.15), Vector2(0, -0.165), Vector2(-0.86, -0.15), Vector2(-1.02, -0.08), Vector2(-1.02, 0.08), Vector2(-0.86, 0.15), Vector2(0, 0.165)]:
			pts.append(c + axis * q.x * w + Vector3(0, q.y, 0))
		h.tube("rope", pts, 0.011, -1.0, 5, Color(0.9, 0.8, 0.6), false)
	h.rod("rope", c + Vector3(0, 0.155, 0), c + Vector3(0, 0.23, 0), 0.03, Color(0.9, 0.8, 0.6), 8)
	# červený cár, ať je dar vidět z dálky, a lístek
	h.box("cloth", Transform3D(Basis(Vector3.FORWARD, 0.25), c + Vector3(0.06, 0.34, 0)), Vector3(0.09, 0.24, 0.007), Color(0.75, 0.16, 0.08), 0.0)
	h.box("cloth", Transform3D(bs, c + bs.z * 0.165 + Vector3(0.07, -0.02, 0)), Vector3(0.1, 0.07, 0.006), Color(1.0, 0.96, 0.82), 0.0)
	h.commit(hang)

# ---------------- ošetřovna ----------------

static func _infirmary(b: StavbyMesh, n: Node3D, on: bool) -> void:
	# lehátko: dvě tyče, nožky do kříže, plátno, polštář a deka
	var y := 0.27
	for x: float in [-0.19, 0.19]:
		b.rod("wood", Vector3(x, y, -0.24), Vector3(x, y, 0.7), 0.022, b.tint(0.15), 10, -1.0, "endgrain")
	for z: float in [-0.14, 0.58]:
		b.beam("wood_dark", Vector3(-0.19, 0.0, z), Vector3(0.19, y - 0.02, z), 0.032, 0.032)
		b.beam("wood_dark", Vector3(0.19, 0.0, z + 0.035), Vector3(-0.19, y - 0.02, z + 0.035), 0.032, 0.032)
	b.block("cloth", Vector3(0, y + 0.005, 0.23), Vector3(0.38, 0.022, 0.9), Color(0.66, 0.63, 0.45))
	b.block("cloth", Vector3(0, y + 0.05, -0.13), Vector3(0.28, 0.065, 0.17), Color(0.95, 0.93, 0.86), 0.06, 0.03)
	b.block("cloth", Vector3(0.006, y + 0.035, 0.4), Vector3(0.4, 0.045, 0.52), Color(0.52, 0.17, 0.12), -0.02, 0.018)
	b.block("cloth", Vector3(0, y + 0.062, 0.16), Vector3(0.4, 0.02, 0.09), Color(0.9, 0.86, 0.74), -0.02, 0.008)
	# rám se závěsem po straně
	var x := -0.28
	for z: float in [-0.26, 0.46]:
		b.rod("wood_dark", Vector3(x, 0, z), Vector3(x, 1.52, z), 0.026, b.tint(0.2), 10, 0.022, "endgrain")
		b.beam("wood_dark", Vector3(x - 0.1, 0.02, z), Vector3(x + 0.1, 0.02, z), 0.04, 0.035)
	b.rod("iron", Vector3(x, 1.46, -0.28), Vector3(x, 1.46, 0.48), 0.009, Color.WHITE, 8)
	_curtain(b, x)
	for i in 5:
		_ring(b, "brass", Vector3(x, 1.455, -0.235 + i * 0.065), Vector3.RIGHT, Vector3.UP, 0.017, 0.0035)
	# lékárnička a polička s lahvičkami u zadního sloupku
	var c := Vector3(-0.02, 1.16, -0.27)
	b.beam("wood_dark", Vector3(x, 1.0, -0.26), Vector3(0.22, 1.0, -0.26), 0.05, 0.028)
	b.rod("wood_dark", Vector3(0.22, 0, -0.26), Vector3(0.22, 1.42, -0.26), 0.024, b.tint(0.2), 10, -1.0, "endgrain")
	b.block("paint", c, Vector3(0.28, 0.24, 0.1), Color(0.9, 0.89, 0.82), 0.0, 0.016)
	for side: float in [1.0, -1.0]: # kříž vpředu i vzadu, ať je vidět odkudkoli
		b.block("paint", c + Vector3(0, 0, side * 0.053), Vector3(0.13, 0.042, 0.006), Color(0.72, 0.07, 0.05))
		b.block("paint", c + Vector3(0, 0, side * 0.0545), Vector3(0.042, 0.13, 0.006), Color(0.72, 0.07, 0.05))
	b.rod("iron", c + Vector3(-0.07, 0.125, 0), c + Vector3(0.07, 0.125, 0), 0.007)
	for i in 4:
		var at := Vector3(-0.2 + i * 0.055, 1.015, -0.24)
		var col: Color = [Color(0.35, 0.2, 0.08), Color(0.2, 0.38, 0.26), Color(0.85, 0.83, 0.75)][i % 3]
		b.lathe("paint", at, PackedVector2Array([Vector2(0.021, 0), Vector2(0.021, 0.06), Vector2(0.009, 0.078), Vector2(0.009, 0.095), Vector2(0.0, 0.097)]), 10, col)
	# lucerna na ramínku (svítí, když je koho léčit)
	b.tube("iron", PackedVector3Array([Vector3(x, 1.5, 0.46), Vector3(x + 0.12, 1.57, 0.46), Vector3(x + 0.2, 1.53, 0.46)]), 0.008, -1.0, 6)
	var f := FireView.create("lantern")
	f.position = Vector3(x + 0.2, 1.12, 0.46)
	f.set_power(1.0 if on else 0.0)
	b.rod("iron", Vector3(x + 0.2, 1.45, 0.46), Vector3(x + 0.2, 1.53, 0.46), 0.004)
	n.add_child(f)

## Napůl odhrnutý závěs: souvislá zvlněná látka (obě strany), nahoře nařasená, dole volnější.
static func _curtain(b: StavbyMesh, x: float) -> void:
	var nu := 40
	var nv := 6
	var at := func(u: float, v: float) -> Vector3:
		var wave := sin(u * TAU * 4.0 + v * 0.7) * (0.024 + 0.016 * v) + sin(u * 11.0) * 0.008 * v
		return Vector3(x + wave, 1.43 - v * 0.9 + sin(u * TAU * 4.0) * 0.012 * v, lerpf(-0.25, 0.05 + 0.08 * v, u))
	var normal := func(u: float, v: float) -> Vector3:
		var du: Vector3 = at.call(u + 0.01, v) - at.call(u - 0.01, v)
		var dv: Vector3 = at.call(u, v + 0.02) - at.call(u, v - 0.02)
		var n := du.cross(dv).normalized()
		return n if n.x > 0.0 else -n
	for i in nu:
		for j in nv:
			var q := [Vector2(i, j), Vector2(i + 1, j), Vector2(i + 1, j + 1), Vector2(i, j + 1)]
			var col := Color(0.74, 0.72, 0.56) if j < nv - 1 else Color(0.6, 0.56, 0.42)
			for side: float in [1.0, -1.0]:
				var p := []
				var n := []
				var uv := []
				for c: Vector2 in q:
					var u := c.x / nu
					var v := c.y / nv
					var nn: Vector3 = normal.call(u, v) * side
					p.append(at.call(u, v) + nn * 0.0015)
					n.append(nn)
					uv.append(Vector2(u * 0.9, v * 0.9))
				b.quad("cloth", p, n, uv, col)

# ---------------- světlo v dálce ----------------

static func _far_light(n: Node3D, on: bool) -> void:
	if not on:
		return
	var q := QuadMesh.new()
	q.size = Vector2(7, 7)
	if not _shared.has("far"):
		var m := ShaderMaterial.new()
		m.shader = load("res://scripts/world/shaders/extras_dalka.gdshader")
		_shared["far"] = m
	var mi := _mesh(n, q, _shared["far"])
	mi.name = "Glow"

# ---------------- obchodník ----------------

static func trader() -> Node3D:
	var n := Node3D.new()
	n.position = Trader.POS
	var cart := Node3D.new()
	cart.name = "Cart"
	cart.position = Vector3(1.25, 0, 0.05)
	cart.rotation.y = -0.35
	n.add_child(cart)
	var b := StavbyMesh.new(61)
	_cart(b)
	b.commit(cart)
	var f := FireView.create("lantern")
	f.name = "Lantern"
	f.position = Vector3(-0.72, 1.17, 0.4)
	cart.add_child(f)
	if ResourceLoader.exists(TRADER_SCRIPT):
		var man: Node3D = load(TRADER_SCRIPT).create("obchodnik")
		if man:
			man.name = "Person"
			# čelem k mýtině, odkud za ním chodí
			var to := LesGround.CLEARING - Vector2(Trader.POS.x, Trader.POS.z)
			man.rotation.y = atan2(to.x, to.y)
			n.add_child(man)
			if man.has_method("play"):
				man.play.call_deferred("idle")
	return n

static func _cart(b: StavbyMesh) -> void:
	var deck := 0.5
	# kola: obruč, loukotě, náboj
	for z: float in [-0.46, 0.46]:
		var c := Vector3(0.05, 0.38, z)
		_ring(b, "wood_dark", c, Vector3.RIGHT, Vector3.UP, 0.34, 0.035, b.tint(0.1))
		_ring(b, "iron", c, Vector3.RIGHT, Vector3.UP, 0.374, 0.012)
		for i in 10:
			var a := TAU * i / 10.0
			b.rod("wood", c, c + Vector3(cos(a), sin(a), 0) * 0.33, 0.018, b.tint(0.2), 7, 0.014)
		b.rod("wood_dark", c - Vector3(0, 0, 0.06), c + Vector3(0, 0, 0.06), 0.07, b.tint(0.1), 12, -1.0, "endgrain")
		b.rod("iron", c + Vector3(0, 0, signf(z) * 0.06), c + Vector3(0, 0, signf(z) * 0.085), 0.026, Color.WHITE, 8)
	b.rod("iron", Vector3(0.05, 0.38, -0.46), Vector3(0.05, 0.38, 0.46), 0.022)
	# korba a ojnice
	for i in 7:
		b.block("wood", Vector3(0, deck, -0.33 + i * 0.11), Vector3(1.24, 0.035, 0.102), b.tint(0.35))
	for z: float in [-0.37, 0.37]:
		for k in 2:
			b.block("wood", Vector3(b.rand(-0.02, 0.02), deck + 0.07 + k * 0.105, z), Vector3(1.26, 0.09, 0.028), b.tint(0.35))
		for x: float in [-0.58, 0.0, 0.58]:
			b.block("wood_dark", Vector3(x, deck + 0.09, z * 1.06), Vector3(0.05, 0.3, 0.035), b.tint(0.2))
		b.beam("wood_dark", Vector3(0.5, deck - 0.035, z * 0.8), Vector3(1.28, deck + 0.02, z * 0.75), 0.05, 0.05)
		b.rod("rope", Vector3(1.12, deck + 0.012, z * 0.765), Vector3(1.27, deck + 0.022, z * 0.75), 0.036, Color(0.5, 0.35, 0.2), 8)
	for x: float in [-0.62, 0.62]:
		b.block("wood", Vector3(x, deck + 0.11, 0), Vector3(0.028, 0.19, 0.72), b.tint(0.3))
	b.beam("wood_dark", Vector3(0.52, deck - 0.03, 0.0), Vector3(0.6, 0.0, 0.0), 0.055, 0.055)
	# plachta na obloucích přes zadní polovinu
	var arch := func(x: float, t: float, grow: float) -> Vector3:
		var a := PI * t
		return Vector3(x, deck + 0.18 + sin(a) * (0.46 + grow), -cos(a) * (0.4 + grow))
	for x: float in [-0.6, -0.31, -0.02]:
		var pts := PackedVector3Array()
		for k in 13:
			pts.append(arch.call(x, k / 12.0, 0.0))
		b.tube("wood_dark", pts, 0.016, -1.0, 7, b.tint(0.15))
	var nx := 14
	var nt := 16
	var at := func(i: int, k: int) -> Vector3:
		var u := float(i) / nx
		var sag := -0.028 * absf(sin(u * TAU)) + 0.01 * sin(k * 2.3 + i)
		return arch.call(-0.64 + u * 0.66, 0.02 + 0.96 * k / nt, 0.022 + sag)
	for i in nx:
		for k in nt:
			for side: float in [1.0, -1.0]:
				var p := [at.call(i, k), at.call(i + 1, k), at.call(i + 1, k + 1), at.call(i, k + 1)]
				var norms := []
				var uv := []
				var ids := [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]]
				for j in 4:
					var q: Vector3 = p[j]
					var nn := Vector3(0, q.y - deck - 0.18, q.z).normalized()
					norms.append(nn * side)
					uv.append(Vector2(ids[j][0] * 0.06, ids[j][1] * 0.07))
					p[j] = q - nn * (0.004 if side < 0.0 else 0.0)
				b.quad("cloth", p, norms, uv, Color(0.48, 0.52, 0.36) if i > 1 else Color(0.4, 0.43, 0.3))
	for x: float in [-0.64, 0.02]:
		var pts := PackedVector3Array()
		for k in 13:
			pts.append(arch.call(x, 0.02 + 0.96 * k / 12.0, 0.03))
		b.tube("rope", pts, 0.012, -1.0, 5, Color(0.9, 0.8, 0.6))
	# zboží: prkna, pytle, bedýnka s konzervami, kabel, hrnec
	for i in 5:
		b.block("wood", Vector3(0.12 + b.rand(-0.04, 0.04), deck + 0.04 + (i / 3) * 0.04, -0.25 + (i % 3) * 0.085), Vector3(0.9, 0.035, 0.08), b.tint(0.2), b.rand(-0.03, 0.03))
	ExtrasDefense._sack(b, Vector3(0.3, deck + 0.1, 0.2), 0.4)
	ExtrasDefense._sack(b, Vector3(-0.3, deck + 0.1, -0.08), 1.7)
	for z: float in [0.07, 0.31]:
		b.block("wood_dark", Vector3(-0.06, deck + 0.1, z), Vector3(0.26, 0.15, 0.022), b.tint(0.3))
	for i in 6:
		var p := Vector3(-0.13 + (i % 3) * 0.075, deck + 0.1, 0.14 + (i / 3) * 0.1)
		b.rod("metal", p, p + Vector3(0, 0.11, 0), 0.034, b.tint(0.2), 12)
		b.rod("paint", p + Vector3(0, 0.03, 0), p + Vector3(0, 0.08, 0), 0.035, b.tint(0.2, [Color(0.55, 0.14, 0.08), Color(0.24, 0.36, 0.26), Color(0.76, 0.6, 0.22)][i % 3]), 12)
	for i in 4:
		_ring(b, "paint", Vector3(0.5, deck + 0.05 + i * 0.022, -0.18), Vector3.RIGHT, Vector3.BACK, 0.11 - i * 0.004, 0.012, Color(0.12, 0.11, 0.1))
	var pot := Vector3(0.36, deck + 0.02, 0.44)
	b.lathe("iron", pot, PackedVector2Array([Vector2(0.0, 0.0), Vector2(0.075, 0.01), Vector2(0.095, 0.06), Vector2(0.082, 0.11), Vector2(0.09, 0.12)]), 18)
	_ring(b, "iron", pot + Vector3(0, 0.12, 0), Vector3.RIGHT, Vector3.UP, 0.075, 0.006)
	# tyč s lucernou
	b.rod("wood_dark", Vector3(-0.6, deck, 0.4), Vector3(-0.64, 1.62, 0.4), 0.024, b.tint(0.2), 10, 0.018, "endgrain")
	b.tube("iron", PackedVector3Array([Vector3(-0.64, 1.56, 0.4), Vector3(-0.72, 1.6, 0.4), Vector3(-0.72, 1.5, 0.4)]), 0.008, -1.0, 6)
	# krosna opřená o vozík
	var lean := Basis(Vector3.RIGHT, -0.22)
	var base := Vector3(-0.32, 0.0, 0.72)
	for x: float in [-0.15, 0.15]:
		b.beam("wood", base + lean * Vector3(x, 0.0, 0), base + lean * Vector3(x, 0.72, 0), 0.032, 0.03, b.tint(0.2))
	for yy: float in [0.08, 0.38, 0.68]:
		b.beam("wood_dark", base + lean * Vector3(-0.17, yy, 0), base + lean * Vector3(0.17, yy, 0), 0.03, 0.026)
	b.box("cloth", Transform3D(lean, base + lean * Vector3(0, 0.3, 0.1)), Vector3(0.32, 0.34, 0.18), Color(0.45, 0.36, 0.22), 0.07)
	b.rod("cloth", base + lean * Vector3(-0.17, 0.54, 0.09), base + lean * Vector3(0.17, 0.54, 0.09), 0.075, Color(0.5, 0.2, 0.14), 12)
	for x: float in [-0.09, 0.09]:
		var pts := PackedVector3Array()
		for q: Vector2 in [Vector2(0.64, 0.02), Vector2(0.62, 0.16), Vector2(0.42, 0.22), Vector2(0.14, 0.2), Vector2(0.08, 0.02)]:
			pts.append(base + lean * Vector3(x, q.x, q.y))
		b.tube("rope", pts, 0.013, -1.0, 5, Color(0.6, 0.45, 0.28), false)
