extends Node3D
## Vzhled míst na zemi (WorldMap): hromady klád, nálezy, vraky, kůlna, posed, vodní kolo…
## Jen zobrazuje stav: shown(s, místo) říká, jestli je vidět to, co se z místa bere.

## Místa, která se seberou jednou a zmizí.
const ONE_TIME: Array[String] = ["kameny", "plachta", "taboriste", "hlina", "dynamo"]
const BERRY_DAYS := 2
const REFRESH := 0.2

var _mats := {}
var _logs: Array = []            ## pro každou hromadu 6 uzlů klád
var _loot := {}                  ## místo → uzel s tím, co lze sebrat
var _wheel: Node3D
var _wheel_root: Node3D
var _rng := RandomNumberGenerator.new()
var _t := 0.0

static func shown(s: GameState, site: String) -> bool:
	if site == "kolo":
		return s != null and s.flags.has("kolo")
	if s == null:
		return true
	if site == "boruvky":
		return not s.taken.has(site) or s.day - int(s.taken[site]) >= BERRY_DAYS
	if ONE_TIME.has(site):
		return not (s.taken.has(site) or s.flags.has(site))
	return true

func _ready() -> void:
	LesGlobals.ensure()
	_rng.seed = 33
	_build_log_piles()
	_stones()
	_tarp()
	_camp()
	_soil()
	_dynamo()
	_van()
	_shed()
	_fence()
	_cart()
	_leanto()
	_berries()
	_stand()
	_trough()
	_bus()
	_waterwheel()
	_batch()
	Hra.state_loaded.connect(refresh)
	refresh()

## Sleje sítě: samostatně zůstává to, co se schovává (klády, věci k sebrání) nebo točí (kolo).
func _batch() -> void:
	var keep: Array = _loot.values() + [_wheel, _wheel_root]
	for list: Array in _logs:
		for log: Node3D in list:
			Batch.merge(log)
			keep.append(log)
	for n: Node3D in _loot.values():
		Batch.merge(n)
	Batch.merge(_wheel)
	Batch.merge(_wheel_root, [_wheel])
	for n in get_children():
		if n != _wheel_root:
			Batch.merge(n, keep)

func refresh() -> void:
	var s: GameState = Hra.s
	for i in _logs.size():
		var count := 6 if s == null else int(s.piles[i])
		for k in _logs[i].size():
			(_logs[i][k] as Node3D).visible = k < count
	for site: String in _loot:
		(_loot[site] as Node3D).visible = shown(s, site)
	_wheel_root.visible = shown(s, "kolo")

func _process(dt: float) -> void:
	if _wheel_root.visible:
		_wheel.rotation.z += dt * 0.9
	_t -= dt
	if _t <= 0.0:
		_t = REFRESH
		refresh()

# --- materiály a stavební prvky --------------------------------------------------------------

## PBR materiál s trojplošnou projekcí; tint obarví, scale = opakování na metr.
func _mat(tex: String, tint := Color.WHITE, scale := 0.9, metal := 0.0) -> StandardMaterial3D:
	var key := "%s %s %s %s" % [tex, tint, scale, metal]
	if not _mats.has(key):
		var m := StandardMaterial3D.new()
		m.albedo_texture = LesGlobals.tex(tex + ".webp")
		m.albedo_color = tint
		m.normal_enabled = true
		m.normal_texture = LesGlobals.tex(tex + "-n.webp")
		m.normal_scale = 1.2
		var rough := "res://assets/tex/%s-r.webp" % tex
		if ResourceLoader.exists(rough):
			m.roughness_texture = load(rough)
		else:
			m.roughness = 0.9
		m.metallic = metal
		m.uv1_triplanar = true
		m.uv1_scale = Vector3.ONE * scale
		_mats[key] = m
	return _mats[key]

func _wood(tint := Color(0.9, 0.8, 0.68)) -> StandardMaterial3D:
	return _mat("ph_timber", tint, 1.1)

func _rust(tint := Color.WHITE) -> StandardMaterial3D:
	return _mat("ph_rust", tint, 0.7, 0.35)

func _cloth(tint: Color) -> StandardMaterial3D:
	return _mat("ph_cloth", tint, 1.4)

func _dark() -> StandardMaterial3D:
	return _mat("ph_rust", Color(0.13, 0.13, 0.14), 1.0)

func _node(parent: Node3D, pos: Vector3, yaw := 0.0) -> Node3D:
	var n := Node3D.new()
	n.position = pos
	n.rotation.y = yaw
	parent.add_child(n)
	return n

func _mesh(parent: Node3D, mesh: Mesh, pos: Vector3, mat: Material, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.position = pos
	mi.rotation = rot
	if mat:
		mi.material_override = mat
	parent.add_child(mi)
	return mi

func _box(parent: Node3D, size: Vector3, pos: Vector3, mat: Material, rot := Vector3.ZERO) -> MeshInstance3D:
	var m := BoxMesh.new()
	m.size = size
	return _mesh(parent, m, pos, mat, rot)

func _cyl(parent: Node3D, top: float, bottom: float, h: float, pos: Vector3, mat: Material, rot := Vector3.ZERO, sides := 16) -> MeshInstance3D:
	var m := CylinderMesh.new()
	m.top_radius = top
	m.bottom_radius = bottom
	m.height = h
	m.radial_segments = sides
	m.rings = 1
	return _mesh(parent, m, pos, mat, rot)

## Tyč mezi dvěma body.
func _rod(parent: Node3D, a: Vector3, b: Vector3, r: float, mat: Material) -> MeshInstance3D:
	var mi := _cyl(parent, r, r, a.distance_to(b), (a + b) * 0.5, mat, Vector3.ZERO, 8)
	var dir := (b - a).normalized()
	if absf(dir.y) < 0.999:
		mi.basis = Basis(Vector3.UP.cross(dir).normalized(), Vector3.UP.angle_to(dir))
	return mi

func _rock(parent: Node3D, pos: Vector3, sc: float, yaw: float) -> MeshInstance3D:
	var scene: Node = (load("res://assets/props/les_props.glb") as PackedScene).instantiate()
	var src: MeshInstance3D = scene.find_child("rock_moss_set_02_rock%02d" % [8, 9, 10, 12][_rng.randi() % 4], true, false)
	var mi := _mesh(parent, src.mesh, pos, null, Vector3(0, yaw, 0))
	scene.free()
	mi.scale = Vector3.ONE * sc
	return mi

func _site(id: String, yaw := 0.0) -> Node3D:
	var p: Vector2 = WorldMap.SITES[id]
	var n := _node(self, Vector3(p.x, 0, p.y), yaw)
	n.name = id
	return n

## Natočení velkého objektu, při kterém nejméně zasahuje do kmenů.
func _best_yaw(id: String, half: Vector2) -> float:
	var c: Vector2 = WorldMap.SITES[id]
	var best := 0.0
	var best_cost := 1e9
	for i in 16:
		var yaw := PI * i / 16.0
		var cost := 0.0
		for x in [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0]:
			for z in [-1.0, 0.0, 1.0]:
				var q := c + Vector2(x * half.x, z * half.y).rotated(-yaw)
				for t in WorldMap.trees():
					cost += maxf(0.0, t.r + 0.3 - q.distance_to(t.pos))
		if cost < best_cost:
			best_cost = cost
			best = yaw
	return best

# --- jednotlivá místa ------------------------------------------------------------------------

func _build_log_piles() -> void:
	var bark := _mat("ph_bark", Color(1.5, 1.3, 1.1), 2.2)
	var cut := _mat("ph_timber", Color(2.4, 1.9, 1.25), 2.5)
	var places := [Vector3(-0.28, 0.13, 0), Vector3(0, 0.13, 0), Vector3(0.28, 0.13, 0), Vector3(-0.14, 0.36, 0), Vector3(0.14, 0.36, 0), Vector3(0, 0.59, 0)]
	for i in WorldMap.LOG_PILES.size():
		var p := WorldMap.LOG_PILES[i]
		var pile := _node(self, Vector3(p.x, 0, p.y), 0.5 + i * 1.3)
		pile.name = "hromada%d" % i
		# kolíky po stranách a udusaná tříska zůstávají i po vybrání
		for side in [-0.46, 0.46]:
			_cyl(pile, 0.035, 0.045, 0.6, Vector3(side, 0.24, 0.3), bark, Vector3(0, 0, -side * 0.25), 8)
			_cyl(pile, 0.035, 0.045, 0.6, Vector3(side, 0.24, -0.3), bark, Vector3(0, 0, -side * 0.25), 8)
		var list: Array[Node3D] = []
		for k in 6:
			var log := _node(pile, places[k] + Vector3(0, 0, _rng.randf_range(-0.06, 0.06)), _rng.randf_range(-0.03, 0.03))
			var r := _rng.randf_range(0.115, 0.138)
			_cyl(log, r, r * 1.04, 1.05, Vector3.ZERO, bark, Vector3(PI / 2, 0, 0), 14)
			for end in [-1.0, 1.0]:
				_cyl(log, r * 0.86, r * 0.86, 0.012, Vector3(0, 0, end * 0.528), cut, Vector3(PI / 2, 0, 0), 14)
				_cyl(log, r * 0.2, r * 0.2, 0.014, Vector3(0.008, 0.006, end * 0.53), _wood(Color(0.55, 0.38, 0.22)), Vector3(PI / 2, 0, 0), 8)
			list.append(log)
		_logs.append(list)

func _stones() -> void:
	var loot := _node(_site("kameny"), Vector3.ZERO)
	for i in 7:
		var a := i * 0.9
		var d := 0.0 if i == 6 else 0.27
		_rock(loot, Vector3(cos(a) * d, 0.02 + (0.11 if i == 6 else 0.0), sin(a) * d), _rng.randf_range(0.17, 0.24), a)
	_loot["kameny"] = loot

func _tarp() -> void:
	var loot := _node(_site("plachta", 0.5), Vector3.ZERO)
	var blue := _cloth(Color(0.25, 0.42, 0.48))
	_box(loot, Vector3(0.85, 0.07, 0.6), Vector3(0, 0.05, 0), blue, Vector3(0.03, 0, -0.04))
	_box(loot, Vector3(0.8, 0.07, 0.55), Vector3(0.03, 0.12, 0.01), blue, Vector3(-0.04, 0.12, 0.03))
	_box(loot, Vector3(0.72, 0.06, 0.5), Vector3(-0.02, 0.18, -0.01), blue, Vector3(0.05, -0.08, -0.02))
	for z in [-0.18, 0.18]:
		_box(loot, Vector3(0.05, 0.25, 0.02), Vector3(z, 0.11, 0.3), _cloth(Color(0.5, 0.4, 0.25)))
		_box(loot, Vector3(0.05, 0.02, 0.62), Vector3(z, 0.22, 0), _cloth(Color(0.5, 0.4, 0.25)))
	_loot["plachta"] = loot

func _camp() -> void:
	var camp := _site("taboriste", 0.7)
	for i in 10:
		var a := TAU * i / 10.0
		_rock(camp, Vector3(cos(a) * 0.5, 0.02, sin(a) * 0.5), _rng.randf_range(0.11, 0.16), a)
	var charred := _mat("ph_bark", Color(0.16, 0.14, 0.13), 2.0)
	for i in 4:
		var a := i * 0.8
		_rod(camp, Vector3(cos(a) * 0.34, 0.05, sin(a) * 0.34), Vector3(-cos(a) * 0.3, 0.1, -sin(a) * 0.3), 0.045, charred)
	# zhroucený stan
	var tent := _node(camp, Vector3(-1.35, 0, 0.1))
	var b := StavbyMesh.new(73)
	var ochre := Color(0.6, 0.45, 0.2)
	var front := Vector3(-0.06, 0.74, 0.8)
	var back := Vector3(0.16, 0.44, -0.75)
	_canvas(b, front, back, Vector3(-0.72, 0.03, -0.86), Vector3(-0.8, 0.03, 0.9), ochre, 0.1)
	_canvas(b, front, back, Vector3(0.7, 0.03, -0.7), Vector3(0.74, 0.03, 0.72), ochre * 0.86, 0.22)
	b.rod("wood", Vector3(0, 0, 0.82), front + Vector3(0, 0.08, 0), 0.025)
	b.rod("wood", Vector3(0, 0, -0.82), back + Vector3(0, 0.08, 0), 0.025)
	b.tube("rope", PackedVector3Array([front, back]), 0.014)
	for p: Vector3 in [Vector3(-1.1, 0, 1.15), Vector3(1.05, 0, 1.0), Vector3(-1.05, 0, -1.1)]:
		b.rod("rope", front if p.z > 0.0 else back, p + Vector3(0, 0.06, 0), 0.006)
		b.rod("wood_dark", p, p + Vector3(0, 0.11, 0), 0.018)
	b.block("cloth", Vector3(-0.15, 0.09, 1.05), Vector3(0.55, 0.16, 0.3), Color(0.2, 0.28, 0.32), 0.4, 0.075)
	b.commit(tent)
	var cans := _node(camp, Vector3(0.85, 0, -0.35))
	for i in 3:
		var p := Vector3(i * 0.17 - 0.17, 0.09, (i % 2) * 0.13)
		_cyl(cans, 0.07, 0.07, 0.17, p, _mat("ph_rust", Color(1.6, 1.6, 1.65), 2.0, 0.8))
		_cyl(cans, 0.072, 0.072, 0.09, p, _cloth(Color(0.75, 0.22, 0.14)))
	_loot["taboriste"] = cans

func _soil() -> void:
	var site := _site("hlina")
	var soil := _mat("ph_soil", Color(1.25, 0.95, 0.7), 1.3)
	_cyl(site, 0.5, 0.62, 0.035, Vector3(0, 0.005, 0), soil, Vector3.ZERO, 20)
	var loot := _node(site, Vector3.ZERO)
	for i in 4:
		var m := SphereMesh.new()
		m.radius = 0.34 - i * 0.05
		m.height = m.radius
		_mesh(loot, m, Vector3(_rng.randf_range(-0.18, 0.18), 0.0, _rng.randf_range(-0.18, 0.18)), soil)
	_rod(loot, Vector3(0.22, 0.12, 0.1), Vector3(0.52, 0.86, 0.2), 0.022, _wood())
	_box(loot, Vector3(0.18, 0.24, 0.03), Vector3(0.2, 0.08, 0.095), _rust(), Vector3(0, 0.2, -0.38))
	_loot["hlina"] = loot

func _dynamo() -> void:
	var site := _site("dynamo", -0.4)
	var wood := _wood()
	for i in 3:
		_box(site, Vector3(0.9, 0.05, 0.16), Vector3(0, 0.1, (i - 1) * 0.18), wood)
	for x in [-0.36, 0.36]:
		_box(site, Vector3(0.1, 0.08, 0.6), Vector3(x, 0.04, 0), wood)
	var loot := _node(site, Vector3.ZERO)
	_cyl(loot, 0.2, 0.2, 0.36, Vector3(0, 0.34, 0), _rust(Color(0.75, 0.85, 0.8)), Vector3(0, 0, PI / 2))
	for x in [-0.2, 0.2]:
		_cyl(loot, 0.22, 0.22, 0.05, Vector3(x, 0.34, 0), _dark(), Vector3(0, 0, PI / 2))
	_cyl(loot, 0.03, 0.03, 0.24, Vector3(0.3, 0.34, 0), _mat("ph_rust", Color(1.4, 1.4, 1.4), 2.0, 0.8), Vector3(0, 0, PI / 2))
	_cyl(loot, 0.11, 0.11, 0.06, Vector3(0.4, 0.34, 0), _dark(), Vector3(0, 0, PI / 2))
	# smotaný kabel
	for i in 3:
		var t := TorusMesh.new()
		t.inner_radius = 0.13 + i * 0.012
		t.outer_radius = 0.16 + i * 0.012
		_mesh(loot, t, Vector3(-0.6, 0.03 + i * 0.028, 0.15), _cloth(Color(0.65, 0.1, 0.06)), Vector3(0, i, 0))
	_loot["dynamo"] = loot

## Kolo vraku: pneumatika a rezavý disk, osa podél z.
func _tyre(parent: Node3D, pos: Vector3, r: float, rot := Vector3(PI / 2, 0, 0)) -> void:
	var t := TorusMesh.new()
	t.inner_radius = r * 0.55
	t.outer_radius = r
	var axle := _node(parent, pos)
	axle.rotation = rot
	_mesh(axle, t, Vector3.ZERO, _mat("ph_cloth", Color(0.09, 0.09, 0.095), 3.0))
	_cyl(axle, r * 0.55, r * 0.55, r * 0.3, Vector3.ZERO, _rust(Color(0.8, 0.75, 0.7)))

## Kolo se zaoblenou pneumatikou, ráfkem a poklicí; osa podél z, side = strana vozu.
func _wheel_at(b: StavbyMesh, c: Vector3, r: float, side: float) -> void:
	var ring := PackedVector3Array()
	for i in 25:
		var a := TAU * i / 24.0
		ring.append(c + Vector3(cos(a), sin(a), 0) * (r - 0.09))
	b.tube("rubber", ring, 0.095, -1.0, 10, Color.WHITE, false)
	b.rod("rust", c - Vector3(0, 0, 0.07), c + Vector3(0, 0, 0.07), r - 0.15, Color(0.75, 0.72, 0.7), 20)
	b.rod("metal", c + Vector3(0, 0, side * 0.07), c + Vector3(0, 0, side * 0.1), r * 0.24, Color(0.75, 0.75, 0.75), 16, r * 0.17)
	for i in 5:
		var a := TAU * i / 5.0
		b.rod("iron", c + Vector3(cos(a), sin(a), 0) * r * 0.36 + Vector3(0, 0, side * 0.06), c + Vector3(cos(a), sin(a), 0) * r * 0.36 + Vector3(0, 0, side * 0.085), 0.022, Color.WHITE, 8)
	# tmavý lem blatníku
	var arch := PackedVector3Array()
	for i in 13:
		var a := PI * i / 12.0
		arch.append(c + Vector3(cos(a) * (r + 0.07), sin(a) * (r + 0.07), side * -0.02))
	b.tube("iron", arch, 0.035, -1.0, 7)

## Polštáře mechu (ploché nepravidelné kopečky) a spadané listí na střeše.
func _mossy(b: StavbyMesh, center: Vector3, half: Vector2, count: int) -> void:
	for i in count:
		var p := center + Vector3(_rng.randf_range(-half.x, half.x), -0.012, _rng.randf_range(-half.y, half.y))
		for k in 4:
			var r := _rng.randf_range(0.05, 0.15)
			var q := p + Vector3(_rng.randf_range(-0.14, 0.14), k * 0.002, _rng.randf_range(-0.1, 0.1))
			b.lathe("moss", q, PackedVector2Array([Vector2(r, 0.0), Vector2(r * 0.75, r * 0.22), Vector2(r * 0.35, r * 0.34), Vector2(0.0, r * 0.36)]), 9, b.tint(0.35), Vector2(1.0, _rng.randf_range(0.5, 1.0)))
	for i in count * 3:
		var p := center + Vector3(_rng.randf_range(-half.x, half.x), 0.012, _rng.randf_range(-half.y, half.y))
		var col := [Color(0.9, 0.55, 0.12), Color(0.75, 0.3, 0.06), Color(0.95, 0.72, 0.2)][_rng.randi() % 3] as Color
		b.block("paint", p, Vector3(0.07, 0.006, 0.045), col, _rng.randf() * TAU, 0.002)

## Zatečené rezavé pruhy na bocích: nahoře širší, dolů se ztrácejí.
func _streaks(b: StavbyMesh, x0: float, x1: float, y: float, z: float, count: int) -> void:
	for i in count:
		var top := Vector3(_rng.randf_range(x0, x1), y + _rng.randf_range(-0.05, 0.2), z - signf(z) * 0.006)
		var low := top - Vector3(_rng.randf_range(-0.012, 0.012), _rng.randf_range(0.07, 0.3), 0)
		b.rod("rust", top, low, _rng.randf_range(0.008, 0.017), b.tint(0.3, Color(0.7, 0.45, 0.3)), 6, 0.001)

func _van() -> void:
	var van := _site("dodavka", _best_yaw("dodavka", Vector2(2.1, 1.0)))
	van.rotation.z = 0.035
	var b := StavbyMesh.new(71)
	var cream := Color(0.74, 0.68, 0.52)
	var red := Color(0.5, 0.2, 0.12)
	# skříň a kabina se zaoblenými hranami
	b.block("paint", Vector3(-0.55, 1.2, 0), Vector3(2.55, 1.3, 1.68), cream, 0.0, 0.3)
	b.block("paint", Vector3(-0.55, 0.68, 0), Vector3(2.58, 0.44, 1.7), red, 0.0, 0.14)
	b.block("paint", Vector3(1.12, 0.86, 0), Vector3(1.18, 0.74, 1.66), red, 0.0, 0.27)
	b.block("paint", Vector3(0.92, 1.44, 0), Vector3(0.74, 0.72, 1.58), cream, 0.0, 0.24)
	# skla: čelní šikmé, boční a zadní okénka
	b.box("glass", Transform3D(Basis(Vector3.BACK, 0.4), Vector3(1.3, 1.48, 0)), Vector3(0.07, 0.56, 1.34), Color.WHITE, 0.03)
	for z: float in [-1.0, 1.0]:
		b.block("glass", Vector3(0.94, 1.53, z * 0.79), Vector3(0.5, 0.38, 0.035), Color.WHITE, 0.0, 0.015)
		b.block("glass", Vector3(-1.2, 1.46, z * 0.84), Vector3(0.6, 0.34, 0.035), Color.WHITE, 0.0, 0.015)
		# spáry dveří, klika, zrcátko
		b.rod("iron", Vector3(0.52, 0.6, z * 0.848), Vector3(0.52, 1.72, z * 0.848), 0.008)
		b.rod("iron", Vector3(-0.28, 0.6, z * 0.852), Vector3(-0.28, 1.76, z * 0.852), 0.008)
		b.block("metal", Vector3(0.62, 1.15, z * 0.862), Vector3(0.14, 0.035, 0.03), Color.WHITE, 0.0, 0.012)
		b.rod("iron", Vector3(1.3, 1.22, z * 0.82), Vector3(1.4, 1.34, z * 1.02), 0.014)
		b.block("iron", Vector3(1.4, 1.36, z * 1.04), Vector3(0.08, 0.2, 0.12), Color.WHITE, 0.0, 0.035)
		b.rod("brass", Vector3(1.68, 0.92, z * 0.55), Vector3(1.73, 0.92, z * 0.55), 0.11, Color.WHITE, 18, 0.085)
		b.block("paint", Vector3(-1.84, 0.95, z * 0.66), Vector3(0.05, 0.26, 0.14), Color(0.55, 0.06, 0.04), 0.0, 0.02)
		_wheel_at(b, Vector3(-1.22, 0.38, z * 0.86), 0.39, z)
		_wheel_at(b, Vector3(1.12, 0.38, z * 0.86), 0.39, z)
		_streaks(b, -1.65, 0.45, 0.92, z * 0.856, 16)
	# nárazníky, maska a nosič s bednou
	for x: float in [-1.88, 1.74]:
		b.block("iron", Vector3(x, 0.52, 0), Vector3(0.15, 0.18, 1.76), Color.WHITE, 0.0, 0.07)
	for i in 5:
		b.rod("iron", Vector3(1.72, 0.66 + i * 0.055, -0.34), Vector3(1.72, 0.66 + i * 0.055, 0.34), 0.014)
	for z: float in [-0.62, 0.62]:
		b.rod("iron", Vector3(-1.6, 1.94, z), Vector3(0.35, 1.94, z), 0.022)
		for x: float in [-1.5, -0.6, 0.25]:
			b.rod("iron", Vector3(x, 1.84, z), Vector3(x, 1.94, z), 0.02)
	b.block("wood_dark", Vector3(-1.05, 2.07, 0.05), Vector3(0.75, 0.24, 0.6), Color.WHITE, 0.25, 0.03)
	_mossy(b, Vector3(-0.35, 1.855, 0), Vector2(0.9, 0.62), 11)
	b.commit(van)

## Vlnitý plech: řada zaoblených žeber.
func _sheet(parent: Node3D, size: Vector2, pos: Vector3, rot: Vector3, tint := Color.WHITE) -> void:
	var n := _node(parent, pos)
	n.rotation = rot
	var mat := _rust(tint)
	_box(n, Vector3(size.x, 0.012, size.y), Vector3.ZERO, mat)
	var count := int(size.x / 0.13)
	for i in count:
		_cyl(n, 0.028, 0.028, size.y, Vector3(-size.x * 0.5 + (i + 0.5) * size.x / count, 0.004, 0), mat, Vector3(PI / 2, 0, 0), 8)

func _shed() -> void:
	var shed := _site("kulna", _best_yaw("kulna", Vector2(1.7, 1.4)))
	# stěny z jednotlivých prken, vpředu dveře dokořán
	for side in 4:
		var wall := _node(shed, Vector3.ZERO, side * PI / 2.0)
		var half := 1.5 if side % 2 == 0 else 1.2
		var depth := 1.2 if side % 2 == 0 else 1.5
		var x := -half + 0.1
		while x < half:
			var door := side == 0 and absf(x) < 0.45
			var h := 1.95 + _rng.randf_range(-0.05, 0.05)
			if not door:
				var tint := Color(0.8, 0.68, 0.55) * _rng.randf_range(0.75, 1.15)
				tint.a = 1.0
				_box(wall, Vector3(0.185, h, 0.05), Vector3(x, h * 0.5, depth), _wood(tint.clamp()), Vector3(0, 0, _rng.randf_range(-0.015, 0.015)))
			x += 0.2
		_box(wall, Vector3(half * 2.0, 0.09, 0.07), Vector3(0, 1.75, depth + 0.02), _wood(Color(0.5, 0.4, 0.3)))
	_box(shed, Vector3(0.8, 1.7, 0.05), Vector3(-0.75, 0.87, 1.55), _wood(Color(0.62, 0.5, 0.38)), Vector3(0, -0.9, 0))
	_box(shed, Vector3(2.8, 0.06, 2.3), Vector3(0, 0.03, 0), _wood(Color(0.35, 0.28, 0.22)))
	for s in [-1.0, 1.0]:
		_sheet(shed, Vector2(3.5, 1.65), Vector3(0, 2.3, s * 0.7), Vector3(s * 0.42, 0, 0), Color(0.9, 0.82, 0.75))
		for i in 7:
			var y := 1.97 + i * 0.085
			_box(shed, Vector3(0.05, 0.09, (7 - i) * 0.36), Vector3(s * 1.49, y, 0), _wood(Color(0.62, 0.5, 0.4)))
	_rod(shed, Vector3(-1.75, 2.66, 0), Vector3(1.75, 2.66, 0), 0.05, _rust(Color(0.6, 0.55, 0.5)))

func _fence() -> void:
	var fence := _site("plot", 0.15)
	for i in 5:
		var x := -1.8 + i * 0.9
		_box(fence, Vector3(0.11, 1.25, 0.11), Vector3(x, 0.55, 0), _wood(Color(0.55, 0.45, 0.35)), Vector3(_rng.randf_range(-0.2, 0.2), 0, _rng.randf_range(-0.14, 0.14)))
	for i in 3:
		_sheet(fence, Vector2(0.85, 0.9), Vector3(-1.35 + i * 0.93, 0.58, 0.08), Vector3(PI / 2 + _rng.randf_range(-0.12, 0.18), 0, _rng.randf_range(-0.08, 0.08)), Color(1.0, 0.9, 0.85))
	_sheet(fence, Vector2(0.9, 0.9), Vector3(1.35, 0.06, 0.55), Vector3(0.05, 0.6, 0.06))
	_rod(fence, Vector3(-1.85, 0.95, -0.03), Vector3(1.85, 0.8, -0.03), 0.028, _rust())

func _cart() -> void:
	var cart := _site("vozik", 0.9)
	var tray := _node(cart, Vector3(0, 0.46, 0))
	tray.rotation.z = -0.2
	var wood := _wood(Color(0.72, 0.6, 0.46))
	for i in 4:
		_box(tray, Vector3(1.4, 0.045, 0.19), Vector3(0, 0, -0.3 + i * 0.2), wood)
	for z in [-0.42, 0.42]:
		_box(tray, Vector3(1.4, 0.24, 0.04), Vector3(0, 0.13, z), wood)
		_rod(tray, Vector3(0.65, 0.02, z * 0.7), Vector3(1.35, 0.05, z * 0.6), 0.025, _rust())
	_box(tray, Vector3(0.04, 0.24, 0.84), Vector3(-0.7, 0.13, 0), wood)
	_tyre(cart, Vector3(-0.2, 0.3, 0.53), 0.31)
	_tyre(cart, Vector3(0.5, 0.06, -0.85), 0.31, Vector3(0.08, 0, 0.05))
	_rod(cart, Vector3(-0.2, 0.3, -0.5), Vector3(-0.2, 0.3, 0.55), 0.028, _rust())

func _leanto() -> void:
	var hut := _site("pristresek", _best_yaw("pristresek", Vector2(1.3, 1.0)))
	var wood := _mat("ph_bark", Color(0.8, 0.72, 0.62), 2.0)
	_rod(hut, Vector3(-1.2, 0, -0.7), Vector3(-1.2, 1.55, -0.7), 0.07, wood)
	_rod(hut, Vector3(1.2, 0, -0.7), Vector3(1.05, 0.7, -0.6), 0.07, wood)
	_rod(hut, Vector3(-1.35, 1.48, -0.7), Vector3(1.5, 0.42, -0.55), 0.055, wood)
	_sheet(hut, Vector2(1.4, 1.7), Vector3(-0.5, 0.75, 0.05), Vector3(0.62, 0, -0.34), Color(0.85, 0.8, 0.72))
	_sheet(hut, Vector2(1.0, 1.4), Vector3(0.75, 0.2, 0.2), Vector3(0.2, 0.4, -0.1))
	for i in 5:
		_box(hut, Vector3(1.3, 0.05, 0.17), Vector3(_rng.randf_range(-0.7, 0.7), 0.04 + i * 0.012, _rng.randf_range(-0.2, 0.9)), _wood(Color(0.62, 0.52, 0.4)), Vector3(0, _rng.randf_range(-1.2, 1.2), _rng.randf_range(-0.08, 0.08)))

func _berries() -> void:
	var site := _site("boruvky")
	var leaf := LesGlobals.shader("les_plant")
	leaf.set_shader_parameter("tex", LesGlobals.tex("les_boruvci.png"))
	leaf.set_shader_parameter("sway", 0.04)
	var shrub := LesMesh.shrub(leaf, 140)
	var berry := SphereMesh.new()
	berry.radius = 0.024
	berry.height = 0.048
	berry.radial_segments = 8
	berry.rings = 4
	var bm := StandardMaterial3D.new()
	bm.albedo_color = Color(0.10, 0.12, 0.42)
	bm.roughness = 0.28
	bm.rim_enabled = true
	bm.rim = 0.7
	berry.material = bm
	var loot := _node(site, Vector3.ZERO)
	for i in 7:
		var a := i * 2.4
		var p := Vector3(cos(a), 0, sin(a)) * (0.16 * i)
		var n := _mesh(site, shrub, p, null, Vector3(0, a, 0))
		n.scale = Vector3.ONE * 1.35
		for k in 16:
			var d := Vector3(_rng.randfn(), absf(_rng.randfn()), _rng.randfn()).normalized()
			_mesh(loot, berry, p + d * Vector3(0.4, 0.34, 0.4) + Vector3(0, 0.05, 0), null)
	_loot["boruvky"] = loot

func _stand() -> void:
	var stand := _site("posed", -0.9)
	var wood := _mat("ph_bark", Color(0.85, 0.76, 0.64), 2.0)
	var plank := _wood(Color(0.7, 0.58, 0.45))
	for x in [-1.0, 1.0]:
		for z in [-1.0, 1.0]:
			_rod(stand, Vector3(x * 0.95, 0, z * 0.95), Vector3(x * 0.6, 2.6, z * 0.6), 0.07, wood)
			_rod(stand, Vector3(x * 0.6, 2.6, z * 0.6), Vector3(x * 0.6, 3.75, z * 0.6), 0.045, wood)
		_rod(stand, Vector3(x * 0.9, 0.3, -0.9), Vector3(x * 0.68, 1.9, 0.68), 0.04, wood)
		_rod(stand, Vector3(-0.9, 0.3, x * 0.9), Vector3(0.68, 1.9, x * 0.68), 0.04, wood)
	for i in 7:
		_box(stand, Vector3(0.18, 0.05, 1.4), Vector3(-0.57 + i * 0.19, 2.6, 0), plank)
	for y in [2.95, 3.15]:
		_box(stand, Vector3(1.3, 0.13, 0.04), Vector3(0, y, -0.62), plank)
		for x in [-0.62, 0.62]:
			_box(stand, Vector3(0.04, 0.13, 1.3), Vector3(x, y, 0), plank)
	_sheet(stand, Vector2(1.6, 1.6), Vector3(0, 3.82, 0), Vector3(0.14, 0, 0), Color(0.85, 0.8, 0.75))
	for x in [-0.24, 0.24]:
		_rod(stand, Vector3(x, 0, 1.4), Vector3(x, 2.65, 0.72), 0.035, wood)
	for i in 8:
		var t := (i + 0.5) / 8.0
		_rod(stand, Vector3(-0.24, 2.6 * t, 1.4 - 0.68 * t), Vector3(0.24, 2.6 * t, 1.4 - 0.68 * t), 0.025, wood)

func _trough() -> void:
	var site := _site("koryto", 0.6)
	var wood := _wood(Color(0.66, 0.54, 0.4))
	_box(site, Vector3(1.7, 0.06, 0.5), Vector3(0, 0.34, 0), wood)
	for z in [-0.27, 0.27]:
		_box(site, Vector3(1.75, 0.26, 0.05), Vector3(0, 0.47, z), wood, Vector3(z * 0.9, 0, 0))
	for x in [-0.85, 0.85]:
		_box(site, Vector3(0.06, 0.28, 0.55), Vector3(x, 0.47, 0), wood)
	for x in [-0.65, 0.65]:
		for z in [-0.2, 0.2]:
			_rod(site, Vector3(x * 1.12, 0, z * 1.6), Vector3(x, 0.36, z), 0.045, wood)
	var hay := _cloth(Color(1.25, 0.95, 0.35))
	for i in 70:
		var p := Vector3(_rng.randf_range(-0.75, 0.75), _rng.randf_range(0.42, 0.55), _rng.randf_range(-0.2, 0.2))
		var d := Vector3(_rng.randfn(), _rng.randfn() * 0.35, _rng.randfn()).normalized() * 0.16
		_rod(site, p - d, p + d, 0.008, hay)

func _bus() -> void:
	var bus := _site("autobus", _best_yaw("autobus", Vector2(2.6, 1.15)))
	bus.rotation.z = -0.03
	bus.scale = Vector3(0.76, 0.92, 0.95)   # krátký vesnický autobus, ať se vejde mezi kmeny
	var b := StavbyMesh.new(72)
	var yellow := Color(0.68, 0.55, 0.22)
	var white := Color(0.78, 0.76, 0.68)
	b.block("paint", Vector3(0, 0.98, 0), Vector3(6.45, 1.02, 2.22), yellow, 0.0, 0.3)
	b.block("paint", Vector3(0, 1.12, 0), Vector3(6.48, 0.12, 2.25), white, 0.0, 0.05)
	b.block("glass", Vector3(0, 1.86, 0), Vector3(6.26, 0.86, 2.08), Color.WHITE, 0.0, 0.22)
	for i in 9:
		var x := -3.06 + i * 0.765
		for z: float in [-1.05, 1.05]:
			b.block("paint", Vector3(x, 1.86, z), Vector3(0.13, 0.9, 0.09), white, 0.0, 0.04)
	# vypouklá střecha
	b.block("paint", Vector3(0, 2.4, 0), Vector3(6.46, 0.34, 2.2), white, 0.0, 0.16)
	b.block("rust", Vector3(0, 2.57, 0), Vector3(5.8, 0.12, 1.7), Color(0.8, 0.78, 0.66), 0.0, 0.06)
	# otevřené dveře, schod, zrcátka a světla
	b.block("iron", Vector3(2.35, 1.35, 1.09), Vector3(0.86, 1.72, 0.08), Color.WHITE, 0.0, 0.03)
	b.block("glass", Vector3(2.9, 1.5, 1.28), Vector3(0.06, 1.3, 0.42), Color.WHITE, 0.0, 0.02)
	b.block("iron", Vector3(2.35, 0.36, 1.18), Vector3(0.8, 0.08, 0.3), Color.WHITE, 0.0, 0.03)
	for z: float in [-1.0, 1.0]:
		for x: float in [-2.2, 1.55]:
			_wheel_at(b, Vector3(x, 0.46, z * 1.1), 0.48, z)
		b.rod("brass", Vector3(3.2, 0.95, z * 0.7), Vector3(3.27, 0.95, z * 0.7), 0.13, Color.WHITE, 18, 0.1)
		b.block("paint", Vector3(-3.24, 1.0, z * 0.78), Vector3(0.05, 0.34, 0.18), Color(0.55, 0.06, 0.04), 0.0, 0.02)
		b.rod("iron", Vector3(3.1, 1.6, z * 1.0), Vector3(3.4, 1.85, z * 1.2), 0.018)
		b.block("iron", Vector3(3.4, 1.78, z * 1.22), Vector3(0.08, 0.26, 0.15), Color.WHITE, 0.0, 0.04)
		_streaks(b, -2.9, 1.0, 0.85, z * 1.115, 34)
	for x: float in [-3.28, 3.28]:
		b.block("iron", Vector3(x, 0.58, 0), Vector3(0.18, 0.22, 2.28), Color.WHITE, 0.0, 0.08)
	_mossy(b, Vector3(0, 2.64, 0), Vector2(2.6, 0.7), 26)
	b.commit(bus)

## Zborcená plachta mezi čtyřmi rohy (a-b hřeben, d-c u země), prověšená a zmačkaná.
func _canvas(b: StavbyMesh, a: Vector3, bb: Vector3, c: Vector3, d: Vector3, col: Color, sag: float) -> void:
	const N := 10
	var pt := func(u: float, v: float) -> Vector3:
		var p := a.lerp(bb, u).lerp(d.lerp(c, u), v)
		p.y -= sag * sin(PI * u) * sin(PI * v)
		p.y += sin(u * 19.0 + v * 7.0) * sin(v * 13.0) * 0.025
		return p
	var normal := func(u: float, v: float) -> Vector3:
		var du: Vector3 = pt.call(u + 0.02, v) - pt.call(u - 0.02, v)
		var dv: Vector3 = pt.call(u, v + 0.02) - pt.call(u, v - 0.02)
		var n := dv.cross(du).normalized()
		return n if n.y >= 0.0 else -n
	for i in N:
		for j in N:
			var uv := [Vector2(i, j) / N, Vector2(i + 1, j) / N, Vector2(i + 1, j + 1) / N, Vector2(i, j + 1) / N]
			var p := []
			var n := []
			var under := []
			var back := []
			for q: Vector2 in uv:
				p.append(pt.call(q.x, q.y))
				n.append(normal.call(q.x, q.y))
				under.append(pt.call(q.x, q.y) + Vector3(0, -0.012, 0))
				back.append(-normal.call(q.x, q.y))
			b.quad("cloth", p, n, uv, col)
			b.quad("cloth", under, back, uv, col * 0.7)

func _waterwheel() -> void:
	var p: Vector2 = WorldMap.SITES["kolo"]
	_wheel_root = _node(self, Vector3(p.x, 0, p.y))
	_wheel_root.name = "kolo"
	var wood := _wood(Color(0.68, 0.53, 0.38))
	var iron := _rust(Color(0.7, 0.66, 0.62))
	var hub := Vector3(1.05, 0.68, 0)
	_wheel = _node(_wheel_root, hub)
	for z in [-0.23, 0.23]:
		for i in 16:
			var a := TAU * i / 16.0
			var b := TAU * (i + 1) / 16.0
			_rod(_wheel, Vector3(cos(a), sin(a), 0) * 0.78 + Vector3(0, 0, z), Vector3(cos(b), sin(b), 0) * 0.78 + Vector3(0, 0, z), 0.035, wood)
			if i % 2 == 0:
				_rod(_wheel, Vector3(0, 0, z), Vector3(cos(a) * 0.78, sin(a) * 0.78, z), 0.028, wood)
	for i in 12:
		var a := TAU * i / 12.0
		_box(_wheel, Vector3(0.24, 0.035, 0.52), Vector3(cos(a), sin(a), 0) * 0.82, wood, Vector3(0, 0, a))
	_cyl(_wheel, 0.09, 0.09, 0.62, Vector3.ZERO, iron, Vector3(PI / 2, 0, 0))
	for z in [-0.4, 0.4]:
		for x in [-0.4, 0.4]:
			_rod(_wheel_root, hub + Vector3(x, -0.8, z), hub + Vector3(0, 0, z), 0.055, wood)
	_rod(_wheel_root, hub + Vector3(0, 0, -0.55), hub + Vector3(0, 0, 0.55), 0.04, iron)
	# dynamo na břehu s řemenem
	_box(_wheel_root, Vector3(0.4, 0.3, 0.3), Vector3(0.1, 0.15, 0.55), wood)
	_cyl(_wheel_root, 0.13, 0.13, 0.26, Vector3(0.1, 0.43, 0.55), _rust(Color(0.75, 0.85, 0.8)), Vector3(PI / 2, 0, 0))
	_rod(_wheel_root, Vector3(0.1, 0.56, 0.4), hub + Vector3(0, 0.09, 0.4), 0.014, _dark())
	_rod(_wheel_root, Vector3(0.1, 0.3, 0.4), hub + Vector3(0, -0.09, 0.4), 0.014, _dark())
