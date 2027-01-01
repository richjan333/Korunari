class_name FireView
extends Node3D
## JEDEN oheň pro celou hru (kap. 9): ohniště, louč, plamínek pod kotlíkem a lucerna.
## Všude stejné plameny i světlo; nic nezávisí na tom, kde stojí hráč. Mihotání ze šumu s fází podle místa.
## create(kind) + set_power(0..1). Počátek: pit/cauldron = paluba, torch = vrch kůlu, lantern = dno lucerny.

## kind → {box: objem plamene, y: výška spodku plamene, light_y, range, night, day: energie, fog, sparks, smoke, intensity, size (stíny)}
const KINDS := {
	"pit": {"box": Vector3(0.62, 0.9, 0.62), "y": 0.34, "light_y": 0.86, "range": 8.0, "night": 4.6, "day": 1.3, "fog": 1.4, "sparks": 22, "smoke": 14, "intensity": 0.95, "color": Color(1.0, 0.50, 0.16)},
	"torch": {"box": Vector3(0.26, 0.5, 0.26), "y": -0.02, "light_y": 0.25, "range": 6.0, "night": 2.8, "day": 0.6, "fog": 1.2, "sparks": 6, "smoke": 6, "intensity": 1.05, "color": Color(1.0, 0.52, 0.18)},
	"cauldron": {"box": Vector3(0.26, 0.2, 0.26), "y": 0.04, "light_y": 0.14, "range": 2.6, "night": 1.0, "day": 0.35, "fog": 0.5, "sparks": 3, "smoke": 0, "intensity": 1.1, "color": Color(1.0, 0.47, 0.15)},
	"lantern": {"box": Vector3(0.09, 0.15, 0.09), "y": 0.07, "light_y": 0.15, "range": 4.5, "night": 1.5, "day": 0.35, "fog": 0.8, "sparks": 0, "smoke": 0, "intensity": 1.5, "color": Color(1.0, 0.62, 0.27)},
}
const LIGHT_ATTENUATION := 1.7
const FLICKER := 0.16

var kind := "pit"
var power := 1.0
var energy_base := 0.0        ## energie bez mihotání (stejná pro všechny ohně téhož druhu a paliva)
var dark_override := -1.0     ## >= 0 vynutí tmu (testy, náhledy); jinak DayLight podle Hra.s
var light: OmniLight3D
var flame: MeshInstance3D
var sparks: GPUParticles3D
var smoke: GPUParticles3D
var embers: Array[MeshInstance3D] = []

var _t := 0.0
var _phase := 0.0
static var _noise: FastNoiseLite
static var _shared := {}

static func create(kind_name: String) -> FireView:
	var f := FireView.new()
	f.kind = kind_name
	f.name = "Fire"
	f._build()
	return f

static func darkness(s: GameState) -> float:
	if s == null:
		return 1.0
	var p := DayLight.phases(s)
	return clampf(maxf(p.night * 1.0, maxf(p.dusk * 0.6, p.dawn * 0.35)) if s.is_day() else 1.0, 0.0, 1.0)

func set_power(k: float) -> void:
	power = clampf(k, 0.0, 1.0)
	_apply()

func _build() -> void:
	var k: Dictionary = KINDS[kind]
	if _noise == null:
		_noise = FastNoiseLite.new()
		_noise.seed = 99
		_noise.frequency = 1.0
	var b := StavbyMesh.new(11)
	match kind:
		"pit": _basket(b)
		"torch": _torch_head(b)
		"cauldron": _cauldron_wood(b)
		"lantern": _lantern_body(b)
	b.commit(self)

	flame = MeshInstance3D.new()
	flame.name = "Flame"
	var box := BoxMesh.new()
	box.size = k.box
	box.subdivide_width = 0
	var arr := box.get_mesh_arrays()
	var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	for i in verts.size():
		verts[i] += Vector3(0, k.box.y * 0.5, 0)
	arr[Mesh.ARRAY_VERTEX] = verts
	var am := ArrayMesh.new()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	flame.mesh = am
	flame.material_override = _flame_material(kind)
	flame.position.y = k.y
	flame.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	flame.gi_mode = GeometryInstance3D.GI_MODE_DISABLED
	add_child(flame)

	if k.sparks > 0:
		sparks = _sparks(k)
		add_child(sparks)
	if k.smoke > 0:
		smoke = _smoke(k)
		add_child(smoke)

	light = OmniLight3D.new()
	light.name = "Light"
	light.position.y = k.light_y
	light.light_color = k.color
	light.omni_range = k.range
	light.omni_attenuation = LIGHT_ATTENUATION
	light.light_volumetric_fog_energy = k.fog
	light.light_size = 0.06
	light.shadow_enabled = kind != "cauldron"
	light.shadow_bias = 0.03
	light.shadow_normal_bias = 1.0
	light.shadow_blur = 1.5
	light.omni_shadow_mode = OmniLight3D.SHADOW_DUAL_PARABOLOID
	light.light_bake_mode = Light3D.BAKE_DYNAMIC
	Quality.setup_light(light)
	add_child(light)
	_apply()

func _ready() -> void:
	var p := global_position
	_phase = fposmod(p.x * 12.9898 + p.z * 78.233 + p.y * 37.719, 97.0)
	flame.set_instance_shader_parameter("seed", fposmod(_phase * 0.131, 1.0))
	for e in embers:
		e.set_instance_shader_parameter("seed", fposmod(_phase * 0.071, 1.0))
	_apply()

func _process(dt: float) -> void:
	_t += dt
	_apply()

func _apply() -> void:
	if light == null:
		return
	var k: Dictionary = KINDS[kind]
	var dark := dark_override if dark_override >= 0.0 else darkness(Hra.s if is_inside_tree() else null)
	var strength := 0.0 if power <= 0.0 else 0.55 + 0.45 * power
	energy_base = lerpf(k.day, k.night, dark) * strength
	var t := _t + _phase * 3.7
	var n := _noise.get_noise_1d(t * 3.1) * 0.65 + _noise.get_noise_1d(t * 9.7 + 41.0) * 0.35
	light.light_energy = energy_base * (1.0 + n * FLICKER * 2.0)
	light.visible = power > 0.0
	flame.visible = power > 0.0
	flame.set_instance_shader_parameter("power", 0.0 if power <= 0.0 else 0.5 + 0.5 * power)
	for e in embers:
		e.set_instance_shader_parameter("glow", 0.3 if power <= 0.0 else 0.6 + 0.6 * power + n * 0.25)
	if sparks:
		sparks.emitting = power > 0.0
	if smoke:
		# vyhaslé ohniště jen tence doutná; louč po zhasnutí nekouří
		smoke.emitting = power > 0.0 or kind == "pit"
		smoke.amount_ratio = 1.0 if power > 0.0 else 0.45
		var pm := smoke.process_material as ParticleProcessMaterial
		var shade := lerpf(0.42, 0.07, dark)
		var col := Color(shade, shade * 0.97, shade * 0.95).lerp(Color(0.16, 0.085, 0.045), dark * strength)
		pm.color = Color(col.r, col.g, col.b, 0.3) if power > 0.0 else Color(0.5, 0.5, 0.52, 0.75).lerp(Color(0.2, 0.2, 0.24, 0.6), dark)

# ---------------- tvary ----------------

func _ember_mesh(pos: Vector3, size: Vector3, yaw: float, tilt: float) -> void:
	var b := StavbyMesh.new(embers.size() + 3)
	b.box("iron", Transform3D.IDENTITY, size, Color.WHITE, minf(size.x, size.y) * 0.4)
	for mi in b.commit(self, "Ember"):
		mi.position = pos
		mi.rotation = Vector3(tilt, yaw, 0)
		mi.material_override = _ember_material()
		embers.append(mi)

func _basket(b: StavbyMesh) -> void:
	# plech pod ohništěm s přehnutým okrajem a nýty
	b.lathe("rust", Vector3.ZERO, PackedVector2Array([Vector2(0.47, 0.0), Vector2(0.47, 0.022), Vector2(0.445, 0.03), Vector2(0.43, 0.016), Vector2(0.0, 0.016)]), 28, Color(0.6, 0.56, 0.54))
	for i in 12:
		var a := TAU * i / 12.0
		b.lathe("iron", Vector3(cos(a) * 0.452, 0.027, sin(a) * 0.452), PackedVector2Array([Vector2(0.012, 0), Vector2(0.008, 0.008), Vector2(0, 0.01)]), 8)
	# koš: dno, žebra a dvě obruče
	b.lathe("iron", Vector3.ZERO, PackedVector2Array([Vector2(0.0, 0.25), Vector2(0.17, 0.25), Vector2(0.2, 0.28), Vector2(0.19, 0.29), Vector2(0.0, 0.29)]), 24)
	for i in 14:
		var a := TAU * i / 14.0
		var d := Vector3(cos(a), 0, sin(a))
		b.tube("iron", PackedVector3Array([d * 0.18 + Vector3(0, 0.27, 0), d * 0.25 + Vector3(0, 0.35, 0), d * 0.292 + Vector3(0, 0.46, 0), d * 0.33 + Vector3(0, 0.55, 0)]), 0.012, -1.0, 6)
		b.rod("iron", d * 0.33 + Vector3(0, 0.55, 0), d * 0.345 + Vector3(0, 0.585, 0), 0.012, Color.WHITE, 6, 0.002)
	for ring: Vector2 in [Vector2(0.262, 0.37), Vector2(0.318, 0.52)]:
		var pts := PackedVector3Array()
		for i in 33:
			var a := TAU * i / 32.0
			pts.append(Vector3(cos(a) * ring.x, ring.y, sin(a) * ring.x))
		b.tube("iron", pts, 0.016, -1.0, 6, Color.WHITE, false)
	for i in 3:
		var a := TAU * i / 3.0 + 0.5
		var d := Vector3(cos(a), 0, sin(a))
		b.tube("iron", PackedVector3Array([d * 0.17 + Vector3(0, 0.28, 0), d * 0.25 + Vector3(0, 0.16, 0), d * 0.31 + Vector3(0, 0.025, 0), d * 0.36 + Vector3(0, 0.025, 0)]), 0.022, -1.0, 8)
	# polínka do hranice, konce zuhelnatělé
	for i in 5:
		var a := TAU * i / 5.0 + 0.3
		var d := Vector3(cos(a), 0, sin(a))
		var from := d * 0.25 + Vector3(0, 0.36 + (i % 2) * 0.015, 0)
		var to := -d * 0.05 + Vector3(0, 0.52 + (i % 3) * 0.02, 0)
		b.tube("bark", PackedVector3Array([from, from.lerp(to, 0.6)]), 0.046, 0.042, 9, Color(0.85, 0.8, 0.75), true, "endgrain")
		b.tube("iron", PackedVector3Array([from.lerp(to, 0.6), to]), 0.04, 0.026, 7, Color(0.25, 0.22, 0.2))
	# žhavé lože a uhlíky
	var rng := RandomNumberGenerator.new()
	rng.seed = 5
	_ember_mesh(Vector3(0, 0.315, 0), Vector3(0.34, 0.07, 0.34), 0.5, 0.0)
	for i in 14:
		var a := rng.randf() * TAU
		var r := sqrt(rng.randf()) * 0.2
		_ember_mesh(Vector3(cos(a) * r, 0.35 + rng.randf() * 0.025, sin(a) * r), Vector3(rng.randf_range(0.05, 0.1), 0.045, rng.randf_range(0.04, 0.07)), rng.randf() * TAU, rng.randf_range(-0.4, 0.4))

func _torch_head(b: StavbyMesh) -> void:
	# železná obruč s košíčkem a hadry napuštěné smolou
	b.lathe("iron", Vector3.ZERO, PackedVector2Array([Vector2(0.035, -0.19), Vector2(0.046, -0.17), Vector2(0.046, -0.14), Vector2(0.036, -0.12)]), 12)
	b.lathe("rope", Vector3.ZERO, PackedVector2Array([Vector2(0.04, -0.13), Vector2(0.066, -0.09), Vector2(0.06, -0.06), Vector2(0.07, -0.03), Vector2(0.055, 0.015), Vector2(0.0, 0.03)]), 12, Color(0.22, 0.17, 0.12))
	for i in 4:
		var a := TAU * i / 4.0 + 0.4
		var d := Vector3(cos(a), 0, sin(a))
		b.tube("iron", PackedVector3Array([d * 0.04 + Vector3(0, -0.15, 0), d * 0.082 + Vector3(0, -0.06, 0), d * 0.088 + Vector3(0, 0.03, 0)]), 0.007, -1.0, 5)
	var pts := PackedVector3Array()
	for i in 21:
		var a := TAU * i / 20.0
		pts.append(Vector3(cos(a) * 0.087, -0.01, sin(a) * 0.087))
	b.tube("iron", pts, 0.008, -1.0, 5, Color.WHITE, false)
	_ember_mesh(Vector3(0, 0.005, 0), Vector3(0.085, 0.04, 0.085), 0.7, 0.0)

func _cauldron_wood(b: StavbyMesh) -> void:
	for i in 4:
		var a := TAU * i / 4.0 + 0.3
		var d := Vector3(cos(a), 0, sin(a))
		b.rod("bark", d * 0.17 + Vector3(0, 0.025, 0), d * 0.02 + Vector3(0, 0.07, 0), 0.024, Color(0.6, 0.55, 0.5), 7, -1.0, "endgrain")
	for i in 5:
		var a := TAU * i / 5.0
		_ember_mesh(Vector3(cos(a) * 0.06, 0.03, sin(a) * 0.06), Vector3(0.06, 0.035, 0.045), a * 2.0, 0.2)

func _lantern_body(b: StavbyMesh) -> void:
	b.lathe("iron", Vector3.ZERO, PackedVector2Array([Vector2(0.0, 0.0), Vector2(0.085, 0.0), Vector2(0.085, 0.03), Vector2(0.06, 0.05), Vector2(0.0, 0.05)]), 14)
	b.lathe("iron", Vector3.ZERO, PackedVector2Array([Vector2(0.075, 0.24), Vector2(0.09, 0.25), Vector2(0.035, 0.31), Vector2(0.02, 0.33), Vector2(0.0, 0.335)]), 14)
	for i in 4:
		var a := TAU * i / 4.0 + PI / 4.0
		var d := Vector3(cos(a), 0, sin(a))
		b.rod("iron", d * 0.07 + Vector3(0, 0.03, 0), d * 0.07 + Vector3(0, 0.25, 0), 0.007, Color.WHITE, 5)
	var pts := PackedVector3Array()
	for i in 13:
		var a := PI * i / 12.0
		pts.append(Vector3(cos(a) * 0.05, 0.325 + sin(a) * 0.07, 0))
	b.tube("iron", pts, 0.006, -1.0, 5)

# ---------------- materiály a částice ----------------

static func _flame_material(kind_name: String) -> ShaderMaterial:
	var key := "flame_" + kind_name
	if not _shared.has(key):
		var m := ShaderMaterial.new()
		m.shader = load("res://scripts/world/shaders/stavby_plamen.gdshader")
		m.set_shader_parameter("noise_tex", StavbyMat.noise3d())
		m.set_shader_parameter("box_size", KINDS[kind_name].box)
		m.set_shader_parameter("intensity", KINDS[kind_name].intensity)
		m.render_priority = 2
		_shared[key] = m
	return _shared[key]

static func _ember_material() -> ShaderMaterial:
	if not _shared.has("ember"):
		var m := ShaderMaterial.new()
		m.shader = load("res://scripts/world/shaders/stavby_uhliky.gdshader")
		m.set_shader_parameter("noise_tex", StavbyMat.noise3d())
		_shared["ember"] = m
	return _shared["ember"]

func _sparks(k: Dictionary) -> GPUParticles3D:
	var p := GPUParticles3D.new()
	p.name = "Sparks"
	p.amount = k.sparks
	p.lifetime = 1.4
	p.preprocess = 2.0
	p.randomness = 1.0
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.position.y = k.y + k.box.y * 0.3
	p.visibility_aabb = AABB(Vector3(-1, -0.5, -1), Vector3(2, 3, 2))
	var key := "spark_pm_" + kind
	if not _shared.has(key):
		var pm := ParticleProcessMaterial.new()
		pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
		pm.emission_sphere_radius = k.box.x * 0.22
		pm.direction = Vector3.UP
		pm.spread = 24.0
		pm.initial_velocity_min = 0.35
		pm.initial_velocity_max = 1.0
		pm.gravity = Vector3(0, 0.15, 0)
		pm.turbulence_enabled = true
		pm.turbulence_noise_strength = 0.7
		pm.turbulence_noise_scale = 1.6
		pm.turbulence_influence_min = 0.05
		pm.turbulence_influence_max = 0.15
		pm.scale_min = 0.4
		pm.scale_max = 1.2
		var g := Gradient.new()
		g.offsets = PackedFloat32Array([0.0, 0.5, 1.0])
		g.colors = PackedColorArray([Color(1.0, 0.82, 0.4, 1), Color(1.0, 0.38, 0.05, 1), Color(0.5, 0.05, 0.0, 0)])
		var gt := GradientTexture1D.new()
		gt.gradient = g
		pm.color_ramp = gt
		_shared[key] = pm
	p.process_material = _shared[key]
	if not _shared.has("spark_mesh"):
		var q := QuadMesh.new()
		q.size = Vector2(0.014, 0.014)
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
		m.billboard_keep_scale = true
		m.vertex_color_use_as_albedo = true
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		m.albedo_color = Color(6.0, 4.0, 2.5)
		q.material = m
		_shared["spark_mesh"] = q
	p.draw_pass_1 = _shared["spark_mesh"]
	return p

func _smoke(k: Dictionary) -> GPUParticles3D:
	var p := GPUParticles3D.new()
	p.name = "Smoke"
	p.amount = k.smoke
	p.lifetime = 3.6
	p.preprocess = 4.0
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	p.position.y = k.y + k.box.y * 0.62
	p.visibility_aabb = AABB(Vector3(-1.5, -0.5, -1.5), Vector3(3, 4, 3))
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
	pm.emission_sphere_radius = k.box.x * 0.1
	pm.direction = Vector3.UP
	pm.spread = 6.0
	pm.initial_velocity_min = 0.25
	pm.initial_velocity_max = 0.42
	pm.gravity = Vector3(0.05, 0.03, 0.02)
	pm.angle_min = -180.0
	pm.angle_max = 180.0
	pm.scale_min = k.box.x * 0.7
	pm.scale_max = k.box.x * 1.0
	var c := Curve.new()
	c.max_value = 3.0
	c.add_point(Vector2(0, 0.35))
	c.add_point(Vector2(1, 2.4))
	var ct := CurveTexture.new()
	ct.curve = c
	pm.scale_curve = ct
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.2, 1.0])
	g.colors = PackedColorArray([Color(1, 1, 1, 0), Color(1, 1, 1, 0.75), Color(1, 1, 1, 0)])
	var gt := GradientTexture1D.new()
	gt.gradient = g
	pm.color_ramp = gt
	p.process_material = pm
	if not _shared.has("smoke_mesh"):
		var q := QuadMesh.new()
		q.size = Vector2.ONE
		var m := ShaderMaterial.new()
		m.shader = load("res://scripts/world/shaders/stavby_kour.gdshader")
		m.set_shader_parameter("noise_tex", StavbyMat.noise3d())
		m.render_priority = 1
		q.material = m
		_shared["smoke_mesh"] = q
	p.draw_pass_1 = _shared["smoke_mesh"]
	return p
