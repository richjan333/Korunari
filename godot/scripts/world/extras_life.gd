class_name ExtrasLife
extends Node3D
## Drobný život: světlušky u potoka a v kapradí, můry kolem lamp a ohňů, sova; ve dne ptáci, motýli a veverka.
## Hejna hýbe shader (MultiMesh), uzly vznikají jen jednou.

const FIREFLIES_CREEK := 170
const FIREFLIES_FERNS := 110
const MOTHS_PER_LIGHT := 5
const BUTTERFLIES := 18
const BIRDS := 14
const MEADOWS: Array[Vector2] = [Vector2(2.4, 3.6), Vector2(-9.5, 10.0), Vector2(6.0, 14.0)]
const OWL_TREES: Array[String] = ["t1", "t3", "t2", "t5"]
const OWL_PERIOD := 40.0     ## s; sova sedí třetinu času, pak přeletí jinam
const SQUIRREL_TREES: Array[String] = ["t1", "t2", "t5", "t3"]

var fireflies: MultiMeshInstance3D
var moths: MultiMeshInstance3D
var butterflies: MultiMeshInstance3D
var birds: MultiMeshInstance3D
var owl: Node3D
var squirrel: Node3D
var _sources := ""
var _t := 0.0

func _ready() -> void:
	fireflies = _fireflies()
	moths = _flyers("Moths", 0, 0.028, 22.0, [Color(0.75, 0.68, 0.52)])
	butterflies = _flyers("Butterflies", 1, 0.075, 9.0, [Color(0.95, 0.5, 0.08), Color(0.98, 0.82, 0.2), Color(0.9, 0.9, 0.82), Color(0.55, 0.16, 0.08)])
	birds = _flyers("Birds", 2, 0.3, 4.5, [Color(0.05, 0.045, 0.04)])
	_seed(butterflies, BUTTERFLIES, func(i: int, rng: RandomNumberGenerator) -> Vector3:
		var m: Vector2 = MEADOWS[i % MEADOWS.size()]
		return Vector3(m.x + rng.randf_range(-2.2, 2.2), rng.randf_range(0.35, 1.1), m.y + rng.randf_range(-2.2, 2.2)))
	_seed(birds, BIRDS, func(i: int, rng: RandomNumberGenerator) -> Vector3:
		var c: Vector3 = [Vector3(-6, 15, -6), Vector3(12, 19, 12), Vector3(-18, 17, 16)][i % 3]
		return c + Vector3(rng.randf_range(-2, 2), rng.randf_range(-1, 1), rng.randf_range(-2, 2)))
	owl = _owl()
	squirrel = _squirrel()

func reset() -> void:
	_sources = ""

func refresh(s: GameState) -> void:
	var dark := FireView.darkness(s)
	var dry := 1.0 - smoothstep(0.1, 0.45, s.rain)
	_amount(fireflies, smoothstep(0.35, 0.8, dark) * dry)
	_amount(moths, smoothstep(0.35, 0.8, dark) * dry)
	var day := (1.0 - smoothstep(0.15, 0.5, dark)) * dry
	_amount(butterflies, day)
	_amount(birds, day)
	_update_moths(s)
	var night := dark > 0.6 and dry > 0.5
	owl.set_meta("allowed", night)
	squirrel.set_meta("allowed", day > 0.5)
	_place_owl(s.time)
	squirrel.visible = day > 0.5

func _amount(m: MultiMeshInstance3D, k: float) -> void:
	m.visible = k > 0.01
	(m.material_override as ShaderMaterial).set_shader_parameter("amount", k)

func _multi(node_name: String, mesh: Mesh, mat: ShaderMaterial) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.use_custom_data = true
	mm.mesh = mesh
	var node := MultiMeshInstance3D.new()
	node.name = node_name
	node.multimesh = mm
	node.material_override = mat
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	node.custom_aabb = AABB(Vector3(-60, -1, -40), Vector3(130, 40, 110))
	add_child(node)
	return node

func _seed(node: MultiMeshInstance3D, count: int, at: Callable, colors: Array = []) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = hash(node.name)
	var mm := node.multimesh
	mm.instance_count = count
	var palette: Array = colors if not colors.is_empty() else node.get_meta("colors", [Color.WHITE])
	for i in count:
		mm.set_instance_transform(i, Transform3D(Basis.IDENTITY, at.call(i, rng)))
		mm.set_instance_color(i, palette[i % palette.size()])
		mm.set_instance_custom_data(i, Color(rng.randf(), rng.randf(), rng.randf(), rng.randf()))

func _fireflies() -> MultiMeshInstance3D:
	var q := QuadMesh.new()
	q.size = Vector2(0.15, 0.15)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://scripts/world/shaders/extras_svetluska.gdshader")
	var node := _multi("Fireflies", q, mat)
	_seed(node, FIREFLIES_CREEK + FIREFLIES_FERNS, func(i: int, rng: RandomNumberGenerator) -> Vector3:
		if i < FIREFLIES_CREEK:
			var k := rng.randi_range(1, 5)
			var p := WorldMap.CREEK[k].lerp(WorldMap.CREEK[k + 1], rng.randf())
			var side := (1.0 if rng.randf() > 0.5 else -1.0) * rng.randf_range(0.2, 2.4)
			return Vector3(p.x + side, rng.randf_range(0.12, 1.1), p.y + rng.randf_range(-0.8, 0.8))
		return Vector3(rng.randf_range(-16, 7), rng.randf_range(0.1, 0.85), rng.randf_range(-15, 8)), [Color(0.78, 1.0, 0.32), Color(0.95, 0.92, 0.3)])
	return node

## Okřídlenci: dvě křídla (UV.x = vzdálenost od těla) a tělíčko. mode 0 můra, 1 motýl, 2 pták.
func _flyers(node_name: String, mode: int, size: float, flap: float, colors: Array) -> MultiMeshInstance3D:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var wing: Array = [Vector2(0.06, 0.2), Vector2(0.75, 0.65), Vector2(1.0, 0.25), Vector2(0.55, -0.1), Vector2(0.72, -0.55), Vector2(0.06, -0.3)]
	if mode == 2:
		wing = [Vector2(0.08, 0.22), Vector2(0.55, 0.2), Vector2(1.25, -0.25), Vector2(0.5, -0.08), Vector2(0.08, -0.18), Vector2(0.06, 0.0)]
	for s: float in [-1.0, 1.0]:
		for i in range(1, wing.size() - 1):
			for v: Vector2 in [wing[0], wing[i], wing[i + 1]]:
				st.set_uv(Vector2(v.x, v.y))
				st.set_normal(Vector3.UP)
				st.add_vertex(Vector3(s * v.x, 0, v.y) * size)
	for tri: Array in [[Vector3(0, 0, 0.5), Vector3(0.08, 0, 0), Vector3(-0.08, 0, 0)], [Vector3(-0.08, 0, 0), Vector3(0.08, 0, 0), Vector3(0, 0, -0.55)]]:
		for v: Vector3 in tri:
			st.set_uv(Vector2.ZERO)
			st.set_normal(Vector3.UP)
			st.add_vertex(v * size)
	var mat := ShaderMaterial.new()
	mat.shader = load("res://scripts/world/shaders/extras_hmyz.gdshader")
	mat.set_shader_parameter("mode", mode)
	mat.set_shader_parameter("flap", flap)
	var node := _multi(node_name, st.commit(), mat)
	node.set_meta("colors", colors)
	return node

## Světla, kolem kterých se motají můry.
static func light_sources(s: GameState) -> Array[Vector3]:
	var out: Array[Vector3] = []
	for d in s.decks:
		for it: Dictionary in d.items:
			if not (it.built and d.built):
				continue
			var at := GameState.item_center(d, it)
			if it.type == "lamp" and float(s.flags.get("lamp:" + str(it.id), 0.0)) > 0.05:
				out.append(at + Vector3(0, 1.15, 0) + Vector3(0, 0, 0.1).rotated(Vector3.UP, -int(it.rot) * PI / 2.0))
			elif it.type == "torch" and float(it.data.get("fuel", 0.0)) > 0.0:
				out.append(at + Vector3(0, 1.75, 0))
			elif it.type == "fire" and float(it.data.get("fuel", 0.0)) > 0.0:
				out.append(at + Vector3(0, 1.35, 0))
	if Trader.here(s):
		out.append(Trader.POS + Vector3(0.55, 1.35, 0.2))
	return out

func _update_moths(s: GameState) -> void:
	var src := light_sources(s)
	var sig := var_to_str(src)
	if sig == _sources:
		return
	_sources = sig
	_seed(moths, src.size() * MOTHS_PER_LIGHT, func(i: int, _rng: RandomNumberGenerator) -> Vector3: return src[i / MOTHS_PER_LIGHT])

# ---------------- sova a veverka ----------------

static func _ball(parent: Node3D, pos: Vector3, size: Vector3, mat: Material) -> MeshInstance3D:
	var m := SphereMesh.new()
	m.radius = 0.5
	m.height = 1.0
	m.radial_segments = 20
	m.rings = 10
	var mi := MeshInstance3D.new()
	mi.mesh = m
	mi.scale = size
	mi.position = pos
	mi.material_override = mat
	parent.add_child(mi)
	return mi

static func _fur(color: Color, scale := 3.0) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.albedo_texture = load("res://assets/tex/ph_bark.webp")
	m.normal_enabled = true
	m.normal_texture = load("res://assets/tex/ph_cloth-n.webp")
	m.uv1_scale = Vector3(scale, scale, scale)
	m.roughness = 0.95
	m.rim_enabled = true
	m.rim = 0.18
	return m

func _owl() -> Node3D:
	var n := Node3D.new()
	n.name = "Owl"
	add_child(n)
	var b := StavbyMesh.new(5)
	b.tube("bark", PackedVector3Array([Vector3(0, -0.28, -0.75), Vector3(0, -0.2, -0.3), Vector3(0.02, -0.19, 0.05), Vector3(0.05, -0.15, 0.35)]), 0.07, 0.025, 10, Color.WHITE, true, "endgrain")
	b.rod("bark", Vector3(0.01, -0.2, -0.15), Vector3(-0.22, -0.02, 0.05), 0.022, Color.WHITE, 6, 0.006)
	for x: float in [-0.04, 0.04]:
		b.rod("brass", Vector3(x, -0.14, 0.02), Vector3(x, -0.17, 0.08), 0.012, Color(0.8, 0.7, 0.5), 6, 0.004)
	b.commit(n)
	var body := _fur(Color(0.66, 0.52, 0.38), 7.0)
	var pale := _fur(Color(1.0, 0.9, 0.72), 7.0)
	var dark := _fur(Color(0.3, 0.23, 0.17), 7.0)
	# rozcuchané tělo a na něm stovka kratičkých pírek, ať není hladké jako hračka
	_shape(n, [Vector3(0, -0.17, -0.02), Vector3(0, -0.08, 0.0), Vector3(0, 0.03, 0.0), Vector3(0, 0.12, 0.0), Vector3(0, 0.19, 0.0)], [0.045, 0.105, 0.12, 0.1, 0.06], body, 0.16)
	_shape(n, [Vector3(0, -0.11, 0.045), Vector3(0, -0.02, 0.065), Vector3(0, 0.08, 0.055), Vector3(0, 0.13, 0.04)], [0.025, 0.062, 0.058, 0.02], pale, 0.16)
	var rng := RandomNumberGenerator.new()
	rng.seed = 31
	for i in 120:
		var a := rng.randf() * TAU
		var y := rng.randf_range(-0.13, 0.15)
		var r := 0.121 * sqrt(maxf(0.15, 1.0 - pow((y - 0.02) / 0.19, 2.0)))
		var at := Vector3(sin(a) * r, y, cos(a) * r)
		var out := Vector3(sin(a), 0, cos(a))
		var mat: Material = pale if out.z > 0.8 and i % 2 == 0 else dark if i % 3 == 0 else body
		_shape(n, [at, at + Vector3(0, -0.022, 0) + out * 0.008, at + Vector3(0, -0.046, 0) + out * 0.006], [0.004, 0.009, 0.0006], mat)
	for x: float in [-0.105, 0.105]:
		_ball(n, Vector3(x, 0.02, -0.01), Vector3(0.07, 0.28, 0.17), dark)
	_ball(n, Vector3(0, -0.16, -0.08), Vector3(0.11, 0.17, 0.06), dark)
	for row in 4:
		for i in 4 - row % 2:
			var x := (i - (1.5 if row % 2 == 0 else 1.0)) * 0.032
			var y := 0.06 - row * 0.04
			var z := 0.055 + 0.055 * sqrt(maxf(0.0, 1.0 - pow(x / 0.085, 2) - pow(y / 0.125, 2)))
			_shape(n, [Vector3(x, y + 0.014, z - 0.002), Vector3(x, y, z + 0.002), Vector3(x, y - 0.014, z - 0.003)], [0.001, 0.005, 0.001], dark)
	for x: float in [-1.0, 1.0]:
		for k in 4:
			var from := Vector3(x * 0.125, 0.07 - k * 0.045, 0.02)
			_shape(n, [from, from + Vector3(x * 0.014, -0.07, -0.03), from + Vector3(x * 0.002, -0.14, -0.07)], [0.012, 0.018, 0.002], dark if k % 2 else body, 0.2)
	var head := Node3D.new()
	head.name = "Head"
	head.position = Vector3(0, 0.22, 0.01)
	n.add_child(head)
	_ball(head, Vector3.ZERO, Vector3(0.23, 0.18, 0.2), body)
	var eye := StandardMaterial3D.new()
	eye.albedo_color = Color(0.9, 0.55, 0.05)
	eye.roughness = 0.1
	eye.emission_enabled = true
	eye.emission = Color(1.0, 0.6, 0.08)
	eye.emission_energy_multiplier = 0.18
	var black := StandardMaterial3D.new()
	black.albedo_color = Color(0.01, 0.01, 0.01)
	black.roughness = 0.05
	for x: float in [-0.048, 0.048]:
		_ball(head, Vector3(x, 0.005, 0.075), Vector3(0.09, 0.088, 0.03), pale)
		_ball(head, Vector3(x, 0.005, 0.095), Vector3(0.038, 0.038, 0.018), eye)
		_ball(head, Vector3(x, 0.005, 0.106), Vector3(0.02, 0.02, 0.008), black)
		var ear := _ball(head, Vector3(x * 1.7, 0.095, 0.0), Vector3(0.035, 0.1, 0.035), dark)
		ear.rotation.z = -signf(x) * 0.5
	_ball(head, Vector3(0, -0.03, 0.103), Vector3(0.022, 0.045, 0.03), dark)
	n.visible = false
	return n

func _place_owl(time: float) -> void:
	var slot := int(time / OWL_PERIOD)
	owl.visible = owl.get_meta("allowed", false) and slot % 3 != 2
	var t := WorldMap.tree(OWL_TREES[(slot / 3) % OWL_TREES.size()])
	var out := Vector2(0.6, 0.8)
	var p: Vector2 = t.pos + out * (float(t.r) + 0.68)
	owl.position = Vector3(p.x, 5.3, p.y)
	owl.rotation.y = atan2(out.x, out.y)

## Hladké těleso po křivce s proměnným poloměrem; ruffle = rozcuchaná srst.
static func _shape(parent: Node3D, pts: Array, radii: Array, mat: Material, ruffle := 0.0) -> MeshInstance3D:
	var line := PackedVector3Array()
	var rad := PackedFloat32Array()
	for i in pts.size() - 1:
		for k in 5:
			var t := k / 5.0
			var before: Vector3 = pts[maxi(i - 1, 0)]
			var after: Vector3 = pts[mini(i + 2, pts.size() - 1)]
			line.append((pts[i] as Vector3).cubic_interpolate(pts[i + 1], before, after, t))
			rad.append(lerpf(radii[i], radii[i + 1], t))
	line.append(pts[-1])
	rad.append(radii[-1])
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var sides := 18
	var side := Vector3.RIGHT
	var rng := RandomNumberGenerator.new()
	rng.seed = 12
	for i in line.size():
		var dir := (line[mini(i + 1, line.size() - 1)] - line[maxi(i - 1, 0)]).normalized()
		side = (side - dir * side.dot(dir)).normalized()
		var other := dir.cross(side)
		for k in sides:
			var a := TAU * k / sides
			var out := side * cos(a) + other * sin(a)
			var r := rad[i] * (1.0 + (rng.randf() - 0.5) * ruffle)
			st.set_uv(Vector2(a * 0.2, i * 0.05))
			st.add_vertex(line[i] + out * r)
	for i in line.size() - 1:
		for k in sides:
			var q := i * sides + k
			var n := i * sides + (k + 1) % sides
			for v: int in [q, q + sides, n, n, q + sides, n + sides]:
				st.add_index(v)
	st.generate_normals()
	st.generate_tangents()
	var mi := MeshInstance3D.new()
	mi.mesh = st.commit()
	mi.material_override = mat
	parent.add_child(mi)
	return mi

func _squirrel() -> Node3D:
	var n := Node3D.new()
	n.name = "Squirrel"
	add_child(n)
	# místní osy: +y po kmeni nahoru (hlavou napřed), +z ven z kůry
	var fur := _fur(Color(0.72, 0.38, 0.2), 9.0)
	var belly := _fur(Color(1.05, 0.92, 0.74), 9.0)
	_shape(n, [Vector3(0, -0.11, 0.045), Vector3(0, -0.07, 0.065), Vector3(0, 0.0, 0.062), Vector3(0, 0.06, 0.05), Vector3(0, 0.1, 0.064), Vector3(0, 0.135, 0.075), Vector3(0, 0.165, 0.068), Vector3(0, 0.188, 0.058)],
		[0.012, 0.05, 0.048, 0.031, 0.034, 0.033, 0.018, 0.005], fur, 0.28)
	_shape(n, [Vector3(0, -0.06, 0.04), Vector3(0, 0.0, 0.035), Vector3(0, 0.07, 0.035), Vector3(0, 0.14, 0.055)], [0.01, 0.036, 0.022, 0.008], belly, 0.05)
	var black := StandardMaterial3D.new()
	black.albedo_color = Color(0.01, 0.008, 0.005)
	black.roughness = 0.08
	for x: float in [-1.0, 1.0]:
		_ball(n, Vector3(x * 0.027, 0.15, 0.087), Vector3(0.012, 0.012, 0.012), black)
		_shape(n, [Vector3(x * 0.02, 0.125, 0.092), Vector3(x * 0.027, 0.112, 0.115), Vector3(x * 0.032, 0.095, 0.132)], [0.012, 0.008, 0.002], fur, 0.3)
		# tlapky do stran, drápky v kůře
		_shape(n, [Vector3(x * 0.022, 0.065, 0.05), Vector3(x * 0.062, 0.062, 0.036), Vector3(x * 0.07, 0.1, 0.008)], [0.017, 0.011, 0.007], fur, 0.1)
		_shape(n, [Vector3(x * 0.028, -0.05, 0.06), Vector3(x * 0.075, -0.035, 0.044), Vector3(x * 0.07, -0.09, 0.022), Vector3(x * 0.085, -0.07, 0.008)], [0.03, 0.022, 0.009, 0.006], fur, 0.1)
	_ball(n, Vector3(0, 0.188, 0.058), Vector3(0.011, 0.011, 0.011), black)
	var tail := Node3D.new()
	tail.name = "Tail"
	tail.position = Vector3(0, -0.09, 0.05)
	n.add_child(tail)
	_shape(tail, [Vector3(0, 0.0, 0.0), Vector3(0, -0.06, 0.012), Vector3(0, -0.12, 0.05), Vector3(0, -0.14, 0.11), Vector3(0, -0.105, 0.165), Vector3(0, -0.05, 0.18), Vector3(0, -0.015, 0.165)],
		[0.012, 0.027, 0.046, 0.055, 0.05, 0.032, 0.004], fur, 0.75)
	n.visible = false
	return n

func _process(dt: float) -> void:
	_t += dt
	if owl.visible:
		(owl.get_node("Head") as Node3D).rotation.y = sin(_t * 0.35) * 0.9 * smoothstep(-0.2, 0.6, sin(_t * 0.17))
	if squirrel.visible:
		var t := WorldMap.tree(SQUIRREL_TREES[int(_t / 60.0) % SQUIRREL_TREES.size()])
		# poskakuje po kmeni: krátký úprk a dlouhé koukání
		var step := floorf(_t / 2.6) + smoothstep(0.0, 0.25, fposmod(_t / 2.6, 1.0))
		var y := 1.7 + 0.75 * sin(step * 1.9) + 0.35 * sin(step * 0.7)
		var a := 0.9 + sin(step * 1.3) * 0.5
		var out := Vector3(cos(a), 0, sin(a))
		squirrel.position = Vector3(t.pos.x, y, t.pos.y) + out * (float(t.r) * (1.4 - 0.4 * clampf(y / 2.0, 0.0, 1.0)))
		var up := Vector3.UP if cos(step * 1.9) > 0.0 else Vector3.DOWN
		squirrel.basis = Basis(up.cross(out), up, out)
		(squirrel.get_node("Tail") as Node3D).rotation.x = sin(_t * 7.0) * 0.12
