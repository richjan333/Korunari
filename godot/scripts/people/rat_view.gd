class_name RatView
extends Node3D
## Krysa z vlastních tvarů: hladké tělo, hlava s čumákem a ušima, čtyři nohy v klusu a vlnící se ocas. Čelem k +z.

var speed := 0.0
var _phase := 0.0
var _body: Node3D
var _legs: Array[Node3D] = []
var _tail: Array[Node3D] = []
var _head: Node3D
var _t := 0.0

static var _fur: StandardMaterial3D
static var _skin: StandardMaterial3D
static var _hairs: StandardMaterial3D
static var _eye: StandardMaterial3D
static var _meshes := {}

static func _materials() -> void:
	if _fur:
		return
	var noise := FastNoiseLite.new()
	noise.frequency = 0.09
	var tex := NoiseTexture2D.new()
	tex.noise = noise
	tex.seamless = true
	tex.as_normal_map = true
	tex.bump_strength = 7.0
	var tint := NoiseTexture2D.new()
	tint.noise = noise
	tint.seamless = true
	var ramp := Gradient.new()
	ramp.set_color(0, Color(0.16, 0.12, 0.09))
	ramp.set_color(1, Color(0.38, 0.3, 0.23))
	tint.color_ramp = ramp
	_fur = StandardMaterial3D.new()
	_fur.albedo_texture = tint
	_fur.normal_enabled = true
	_fur.normal_texture = tex
	_fur.roughness = 0.92
	_fur.rim_enabled = true
	_fur.rim = 0.35
	_fur.uv1_triplanar = true
	_fur.uv1_scale = Vector3(9, 9, 2.5)
	_hairs = StandardMaterial3D.new()
	_hairs.vertex_color_use_as_albedo = true
	_hairs.vertex_color_is_srgb = true
	_hairs.roughness = 0.7
	_skin = StandardMaterial3D.new()
	_skin.albedo_color = Color(0.62, 0.42, 0.38)
	_skin.roughness = 0.6
	_skin.subsurf_scatter_enabled = true
	_skin.subsurf_scatter_strength = 0.3
	_eye = StandardMaterial3D.new()
	_eye.albedo_color = Color(0.12, 0.02, 0.01)
	_eye.roughness = 0.08
	_eye.emission_enabled = true
	_eye.emission = Color(0.7, 0.1, 0.03)
	_eye.emission_energy_multiplier = 0.6

## Hladké těleso z kruhových řezů podél osy z: [[z, y, poloměr x, poloměr y], …].
static func _loft(key: String, rings: Array, sides := 16) -> ArrayMesh:
	if _meshes.has(key):
		return _meshes[key]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_smooth_group(0)
	for i in rings.size():
		var r: Array = rings[i]
		for j in sides:
			var a := TAU * j / sides
			st.set_uv(Vector2(float(j) / sides, float(i) / rings.size()))
			st.add_vertex(Vector3(cos(a) * r[2], r[1] + sin(a) * r[3], r[0]))
	for i in rings.size() - 1:
		for j in sides:
			var a := i * sides + j
			var b := i * sides + (j + 1) % sides
			for v in [a, a + sides, b, b, a + sides, b + sides]:
				st.add_index(v)
	st.generate_normals()
	_meshes[key] = st.commit()
	return _meshes[key]

## Pesíky: tisíce jemných chlupů po povrchu, ležících dozadu.
func _hair(parent: Node3D, mesh: ArrayMesh, count: int, length: float, seed_v: int) -> void:
	var key := "hair%d" % seed_v
	if not _meshes.has(key):
		var arr := mesh.surface_get_arrays(0)
		var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var normals: PackedVector3Array = arr[Mesh.ARRAY_NORMAL]
		var index: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
		var cone := CylinderMesh.new()
		cone.top_radius = 0.0
		cone.bottom_radius = 0.0022
		cone.height = 1.0
		cone.radial_segments = 3
		cone.rings = 0
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.use_colors = true
		mm.mesh = cone
		mm.instance_count = count
		var rng := RandomNumberGenerator.new()
		rng.seed = seed_v
		for i in count:
			var t := rng.randi_range(0, index.size() / 3 - 1) * 3
			var u := rng.randf()
			var v := rng.randf()
			if u + v > 1.0:
				u = 1.0 - u
				v = 1.0 - v
			var a := index[t]
			var b := index[t + 1]
			var c := index[t + 2]
			var at := verts[a] * (1.0 - u - v) + verts[b] * u + verts[c] * v
			var n := (normals[a] + normals[b] + normals[c]).normalized()
			var back := Vector3(0, 0, -1)
			back = (back - n * back.dot(n)).normalized()
			var y := (back + n * rng.randf_range(0.2, 0.55)).normalized()
			var x := y.cross(n).normalized()
			if x.length() < 0.5:
				x = y.cross(Vector3.RIGHT).normalized()
			var l := length * rng.randf_range(0.6, 1.4)
			mm.set_instance_transform(i, Transform3D(Basis(x, y * l, x.cross(y)), at + y * l * 0.42))
			var shade := rng.randf_range(0.8, 1.2)
			mm.set_instance_color(i, Color(0.27 * shade, 0.2 * shade, 0.15 * shade))
		_meshes[key] = mm
	var mi := MultiMeshInstance3D.new()
	mi.multimesh = _meshes[key]
	mi.material_override = _hairs
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi)

func _part(parent: Node3D, mesh: Mesh, mat: Material, pos := Vector3.ZERO) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = mat
	m.position = pos
	parent.add_child(m)
	return m

func _ball(parent: Node3D, r: float, mat: Material, pos: Vector3, scl := Vector3.ONE) -> MeshInstance3D:
	var s := SphereMesh.new()
	s.radius = r
	s.height = r * 2.0
	s.radial_segments = 14
	s.rings = 7
	var m := _part(parent, s, mat, pos)
	m.scale = scl
	return m

func _init() -> void:
	_materials()
	_body = Node3D.new()
	add_child(_body)
	# tělo: úzký zadek, vyklenutý hřbet, užší plece
	var body := _part(_body, _loft("body", [[-0.21, 0.11, 0.002, 0.002], [-0.19, 0.11, 0.06, 0.055], [-0.13, 0.125, 0.098, 0.095], [-0.05, 0.135, 0.102, 0.1], [0.04, 0.125, 0.082, 0.082], [0.11, 0.12, 0.062, 0.064], [0.16, 0.12, 0.04, 0.042]]), _fur)
	_hair(_body, body.mesh, 3200, 0.018, 7)
	_head = Node3D.new()
	_head.position = Vector3(0, 0.125, 0.14)
	_body.add_child(_head)
	var skull := _part(_head, _loft("head", [[-0.04, 0.0, 0.03, 0.03], [0.0, 0.005, 0.06, 0.056], [0.05, 0.0, 0.048, 0.043], [0.1, -0.012, 0.025, 0.022], [0.135, -0.018, 0.012, 0.012], [0.14, -0.018, 0.001, 0.001]]), _fur)
	_hair(_head, skull.mesh, 700, 0.009, 11)
	_ball(_head, 0.012, _skin, Vector3(0, -0.018, 0.14))
	for x in [-1.0, 1.0]:
		var ear := _ball(_head, 0.034, _skin, Vector3(x * 0.046, 0.058, 0.01), Vector3(1.0, 1.1, 0.22))
		ear.rotation = Vector3(-0.25, x * 0.45, -x * 0.25)
		_ball(_head, 0.0115, _eye, Vector3(x * 0.04, 0.018, 0.062))
		for i in 3:
			var w := CylinderMesh.new()
			w.top_radius = 0.0004
			w.bottom_radius = 0.0012
			w.height = 0.09
			w.radial_segments = 4
			var wh := _part(_head, w, _skin, Vector3(x * 0.055, -0.015 + i * 0.006, 0.105))
			wh.rotation = Vector3(0, x * 0.25, PI / 2 + x * (i - 1) * 0.22)
	for z in [0.08, -0.12]:
		for x in [-1.0, 1.0]:
			var hip := Node3D.new()
			hip.position = Vector3(x * 0.064, 0.105, z)
			_body.add_child(hip)
			var thigh := 1.5 if z < 0.0 else 1.0
			_ball(hip, 0.032 * thigh, _fur, Vector3(0, -0.012, 0), Vector3(0.75, 1.15, 1.0))
			var shin := _part(hip, _loft("leg", [[-0.002, 0, 0.022, 0.022], [0.075, 0, 0.01, 0.01]], 8), _fur)
			shin.rotation.x = PI / 2
			shin.position.y = -0.02
			_ball(hip, 0.016, _skin, Vector3(0, -0.096, 0.018), Vector3(1.0, 0.5, 1.7))
			_legs.append(hip)
	var parent: Node3D = _body
	var at := Vector3(0, 0.1, -0.19)
	for i in 9:
		var seg := Node3D.new()
		seg.position = at
		parent.add_child(seg)
		var r0 := 0.018 * (1.0 - i / 11.0)
		var r1 := 0.018 * (1.0 - (i + 1) / 11.0)
		_part(seg, _loft("tail%d" % i, [[0.004, 0, r0, r0], [-0.042, 0, r1, r1]], 8), _skin)
		_tail.append(seg)
		parent = seg
		at = Vector3(0, 0, -0.04)
	scale = Vector3.ONE * 1.15

func _process(dt: float) -> void:
	animate(dt)

func animate(dt: float) -> void:
	_t += dt
	_phase += speed * dt / 0.34
	var move := clampf(speed / 1.0, 0.0, 1.0)
	for i in _legs.size():
		var offset := 0.0 if i == 0 or i == 3 else 0.5
		var a := (_phase + offset) * TAU
		_legs[i].rotation.x = sin(a) * 0.75 * move
		_legs[i].position.y = 0.105 + maxf(0.0, cos(a)) * 0.025 * move
	_body.position.y = absf(sin(_phase * TAU)) * 0.018 * move
	_body.rotation.x = sin(_phase * TAU * 2.0) * 0.05 * move
	_head.rotation = Vector3(sin(_t * 9.0) * 0.06 * (1.0 - move), sin(_t * 1.7) * 0.3 * (1.0 - move), 0)
	for i in _tail.size():
		_tail[i].rotation = Vector3(-0.09 if i < 4 else 0.09 if i < 7 else 0.0, sin(_t * (3.0 + 6.0 * move) - i * 0.7) * 0.17, 0)
