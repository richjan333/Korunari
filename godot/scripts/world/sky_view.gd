extends Node3D
## Obloha, slunce, měsíc, mlha, déšť a celkový obraz podle DayLight.phases(Hra.s).

const NIGHT_PLAYER_LIGHT := 0.75
const RAIN_DROPS := 14000
const RAIN_SPLASHES := 3400
const HAZE_BEGIN := 32.0          ## m; blíž není žádný opar
const HAZE_END := 100.0
const FOLLOW := 0.9              ## rychlost dobíhání za cílovou náladou (1/s)
const JUMP := 0.03               ## skok času, od kterého se nedobíhá

const DAY := {
	"sun": Color(1.0, 0.87, 0.68), "sun_e": 4.4, "elev": 40.0, "az": -82.0, "sun_fog": 1.9,
	"top": Color(0.30, 0.48, 0.74), "hor": Color(0.86, 0.80, 0.64), "ground": Color(0.24, 0.19, 0.11), "disc": Color(1.0, 0.86, 0.6),
	"fill": Color(0.64, 0.76, 0.95), "fill_e": 0.72, "fog_d": 0.0028, "fog": Color(0.92, 0.88, 0.74), "fog_em": Color(0.001, 0.0015, 0.0018),
	"haze": Color(0.55, 0.60, 0.56), "haze_d": 0.34,
	"water": Color(0.34, 0.49, 0.60), "exp": 1.15, "sat": 1.12, "con": 1.11, "stars": 0.0, "clouds": 0.35, "moon_e": 0.0}
const DAWN := {
	"sun": Color(1.0, 0.82, 0.60), "sun_e": 4.2, "elev": 27.0, "az": -115.0, "sun_fog": 1.6,
	"top": Color(0.30, 0.50, 0.80), "hor": Color(0.94, 0.80, 0.66), "ground": Color(0.20, 0.19, 0.15), "disc": Color(1.0, 0.82, 0.58),
	"fill": Color(0.60, 0.76, 1.0), "fill_e": 0.75, "fog_d": 0.0022, "fog": Color(0.96, 0.90, 0.78), "fog_em": Color(0.0015, 0.0022, 0.0035),
	"haze": Color(0.52, 0.62, 0.68), "haze_d": 0.34,
	"water": Color(0.44, 0.60, 0.74), "exp": 1.14, "sat": 1.14, "con": 1.12, "stars": 0.0, "clouds": 0.3, "moon_e": 0.0}
const DUSK := {
	"sun": Color(1.0, 0.74, 0.48), "sun_e": 4.2, "elev": 24.0, "az": -62.0, "sun_fog": 2.4,
	"top": Color(0.22, 0.22, 0.48), "hor": Color(0.96, 0.52, 0.34), "ground": Color(0.18, 0.11, 0.13), "disc": Color(1.0, 0.55, 0.25),
	"fill": Color(0.56, 0.68, 1.0), "fill_e": 1.15, "fog_d": 0.0055, "fog": Color(0.86, 0.76, 0.80), "fog_em": Color(0.003, 0.003, 0.008),
	"haze": Color(0.50, 0.34, 0.36), "haze_d": 0.45,
	"water": Color(0.56, 0.42, 0.55), "exp": 1.22, "sat": 1.04, "con": 1.08, "stars": 0.1, "clouds": 0.55, "moon_e": 0.0}
const NIGHT := {
	"sun": Color(1.0, 0.4, 0.2), "sun_e": 0.0, "elev": 6.0, "az": -50.0, "sun_fog": 0.0,
	"top": Color(0.010, 0.018, 0.050), "hor": Color(0.040, 0.070, 0.135), "ground": Color(0.008, 0.011, 0.020), "disc": Color(0.55, 0.66, 0.9),
	"fill": Color(0.30, 0.46, 0.82), "fill_e": 0.4, "fog_d": 0.0055, "fog": Color(0.42, 0.52, 0.78), "fog_em": Color(0.0006, 0.0014, 0.0045),
	"haze": Color(0.012, 0.022, 0.050), "haze_d": 0.7,
	"water": Color(0.10, 0.18, 0.34), "exp": 1.5, "sat": 1.04, "con": 1.08, "stars": 1.0, "clouds": 0.25, "moon_e": 0.62}

var env := Environment.new()
var sun := DirectionalLight3D.new()
var moon := DirectionalLight3D.new()
var fill := DirectionalLight3D.new()     ## světlo oblohy do stínů, bez stínů
var _near := OmniLight3D.new()           ## v noci slabý chladný přísvit, ať je postava vidět i ve stínu
var _sky: ShaderMaterial
var _now := {}
var _rain_k := 0.0
var _last_part := -1.0
var _snap := true
var _drops: GPUParticles3D
var _splashes: GPUParticles3D

func _ready() -> void:
	LesGlobals.ensure()
	_sky = LesGlobals.shader("les_sky")
	_sky.set_shader_parameter("noise", LesGlobals.noise())
	var sky := Sky.new()
	sky.sky_material = _sky
	sky.radiance_size = Sky.RADIANCE_SIZE_128
	sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	fill.rotation_degrees = Vector3(-68, 55, 0)
	fill.light_specular = 0.1
	fill.light_volumetric_fog_energy = 0.0
	fill.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
	add_child(fill)
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_white = 6.0
	env.sdfgi_enabled = true
	env.sdfgi_use_occlusion = true
	env.sdfgi_cascades = 4
	env.sdfgi_min_cell_size = 0.2
	env.sdfgi_bounce_feedback = 0.4
	env.ssao_enabled = true
	env.ssao_radius = 1.1
	env.ssao_intensity = 2.4
	env.ssil_enabled = true
	env.ssil_radius = 4.0
	env.ssil_intensity = 0.9
	env.glow_enabled = true
	env.glow_hdr_threshold = 1.25
	env.glow_intensity = 0.65
	env.glow_bloom = 0.02
	env.volumetric_fog_enabled = true
	env.volumetric_fog_length = 70.0
	env.volumetric_fog_detail_spread = 1.6
	env.volumetric_fog_gi_inject = 0.7
	env.volumetric_fog_ambient_inject = 0.0
	env.volumetric_fog_anisotropy = 0.62
	env.volumetric_fog_sky_affect = 0.25
	env.adjustment_enabled = true
	# jemný opar jen v dálce (blízké okolí zůstává čisté a syté)
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_DEPTH
	env.fog_depth_begin = HAZE_BEGIN
	env.fog_depth_end = HAZE_END
	env.fog_sky_affect = 0.0
	env.fog_sun_scatter = 0.15
	var world := WorldEnvironment.new()
	world.environment = env
	add_child(world)
	for light: DirectionalLight3D in [sun, moon]:
		light.shadow_enabled = true
		light.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
		light.directional_shadow_blend_splits = true
		light.shadow_bias = 0.04
		light.shadow_normal_bias = 1.2
		light.shadow_blur = 1.1
		light.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY
		add_child(light)
	moon.light_color = Color(0.56, 0.70, 0.98)
	moon.rotation_degrees = Vector3(-48, 42, 0)
	moon.light_volumetric_fog_energy = 1.4
	_near.light_color = Color(0.55, 0.68, 1.0)
	_near.omni_range = 6.0
	_near.light_specular = 0.2
	_near.light_volumetric_fog_energy = 0.0
	add_child(_near)
	_build_rain()
	add_to_group(Quality.GROUP)
	on_quality()
	Hra.state_loaded.connect(func() -> void: _snap = true)
	_process(0.0)

func on_quality() -> void:
	var c := Quality.cfg()
	env.sdfgi_enabled = c.sdfgi
	env.sdfgi_cascades = c.cascades
	env.ssao_enabled = c.ssao
	env.ssil_enabled = c.ssil
	env.volumetric_fog_enabled = c.fog
	sun.directional_shadow_max_distance = c.sun_dist
	moon.directional_shadow_max_distance = c.moon_dist
	for light: DirectionalLight3D in [sun, moon]:
		light.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS if c.splits == 4 else DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	_near.omni_range = 6.0
	_drops.amount = int(RAIN_DROPS * c.particles)
	_splashes.amount = int(RAIN_SPLASHES * c.particles)

## Cílová nálada: den → ráno → soumrak → noc, potom déšť.
static func mood(s: GameState) -> Dictionary:
	var ph := {"night": 0.0, "dusk": 0.5, "dawn": 0.0} if s == null else DayLight.phases(s)
	var m: Dictionary = DAY.duplicate()
	_mix(m, DAWN, ph.dawn)
	_mix(m, DUSK, ph.dusk)
	_mix(m, NIGHT, ph.night)
	return m

static func _mix(m: Dictionary, to: Dictionary, k: float) -> void:
	if k <= 0.0:
		return
	for key: String in m:
		m[key] = lerp(m[key], to[key], k)

func _process(dt: float) -> void:
	var s: GameState = Hra.s
	var target := mood(s)
	var rain := 0.0 if s == null else clampf(s.rain, 0.0, 1.0)
	var part := 0.0 if s == null else s.day_part()
	if _snap or _now.is_empty() or absf(part - _last_part) > JUMP:
		_now = target
		_rain_k = rain
		_snap = false
	else:
		var k := 1.0 - exp(-dt * FOLLOW)
		_mix(_now, target, k)
		_rain_k = lerpf(_rain_k, rain, k)
	_last_part = part
	_apply(Vector3(0.6, 0, 2.2) if s == null else s.player.pos)

func _apply(focus: Vector3) -> void:
	var m := _now
	var r := _rain_k
	var night := clampf(m.moon_e / float(NIGHT.moon_e), 0.0, 1.0)
	var grey := Color(0.46, 0.50, 0.55).lerp(Color(0.03, 0.045, 0.08), night)
	sun.rotation_degrees = Vector3(-m.elev, m.az, 0)
	sun.light_color = (m.sun as Color).lerp(Color(0.75, 0.8, 0.86), r * 0.8)
	sun.light_energy = m.sun_e * (1.0 - r * 0.72)
	sun.light_volumetric_fog_energy = m.sun_fog * (1.0 - r * 0.8)
	sun.visible = sun.light_energy > 0.02
	moon.light_energy = m.moon_e * (1.0 - r * 0.55)
	moon.visible = moon.light_energy > 0.02
	_near.light_energy = NIGHT_PLAYER_LIGHT * night
	_near.visible = night > 0.01
	_near.position = focus + Vector3(0.6, 2.8, 0.8)
	var main := sun if sun.visible and night < 0.5 else moon
	_sky.set_shader_parameter("top", (m.top as Color).lerp(grey * 0.8, r))
	_sky.set_shader_parameter("horizon", (m.hor as Color).lerp(grey, r))
	_sky.set_shader_parameter("ground", m.ground)
	_sky.set_shader_parameter("disc_color", (m.disc as Color) * (1.0 - r))
	_sky.set_shader_parameter("disc_dir", main.basis.z)
	_sky.set_shader_parameter("stars", m.stars * (1.0 - r))
	_sky.set_shader_parameter("clouds", lerpf(m.clouds, 1.0, r))
	fill.light_color = (m.fill as Color).lerp(Color(0.72, 0.78, 0.86).lerp(m.fill, night), r)
	fill.light_energy = m.fill_e * (1.0 + r * lerpf(0.35, 0.9, night))
	env.ambient_light_color = fill.light_color
	env.ambient_light_energy = fill.light_energy
	var water := (m.water as Color).lerp(grey * 0.9, r).srgb_to_linear()
	RenderingServer.global_shader_parameter_set("les_sky", Vector3(water.r, water.g, water.b))
	env.volumetric_fog_density = m.fog_d + r * 0.013
	env.volumetric_fog_albedo = (m.fog as Color).lerp(Color(0.72, 0.77, 0.84), r * (1.0 - night))
	env.volumetric_fog_emission = (m.fog_em as Color).lerp(grey * 0.05, r)
	env.tonemap_exposure = m.exp
	env.fog_light_color = (m.haze as Color).lerp(grey * 0.75, r)
	env.fog_density = clampf(m.haze_d + r * 0.3, 0.0, 1.0)
	env.adjustment_saturation = m.sat - r * 0.15
	env.adjustment_contrast = m.con
	RenderingServer.global_shader_parameter_set("les_wet", r)
	_drops.emitting = r > 0.02
	_splashes.emitting = r > 0.02
	_drops.amount_ratio = r
	_splashes.amount_ratio = r
	_drops.position = focus + Vector3(0, 11, 0)
	_splashes.position = focus + Vector3(0, 0.04, 0)

func _rain_particles(amount: int, life: float, box: Vector3, mesh: Mesh) -> GPUParticles3D:
	var p := GPUParticles3D.new()
	p.amount = amount
	p.lifetime = life
	p.preprocess = life
	p.local_coords = false
	p.emitting = false
	p.visibility_aabb = AABB(Vector3(-25, -16, -25), Vector3(50, 24, 50))
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = box
	pm.gravity = Vector3.ZERO
	p.process_material = pm
	p.draw_pass_1 = mesh
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(p)
	return p

func _build_rain() -> void:
	var mat := StandardMaterial3D.new()
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y
	mat.albedo_color = Color(0.74, 0.83, 0.97, 0.3)
	mat.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_PIXEL_ALPHA
	mat.distance_fade_min_distance = 2.5
	mat.distance_fade_max_distance = 9.0
	var quad := QuadMesh.new()
	quad.size = Vector2(0.008, 0.46)
	quad.material = mat
	_drops = _rain_particles(RAIN_DROPS, 0.75, Vector3(18, 1.5, 18), quad)
	var pm: ParticleProcessMaterial = _drops.process_material
	pm.direction = Vector3(0.08, -1, 0.03)
	pm.spread = 1.5
	pm.initial_velocity_min = 14.0
	pm.initial_velocity_max = 18.0
	# dopady: rozšiřující se kroužky na zemi
	var ring := GradientTexture2D.new()
	ring.fill = GradientTexture2D.FILL_RADIAL
	ring.fill_from = Vector2(0.5, 0.5)
	ring.fill_to = Vector2(0.5, 0.0)
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.6, 0.8, 1.0])
	g.colors = PackedColorArray([Color(1, 1, 1, 0), Color(1, 1, 1, 0), Color.WHITE, Color(1, 1, 1, 0)])
	ring.gradient = g
	var sm := StandardMaterial3D.new()
	sm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	sm.vertex_color_use_as_albedo = true
	sm.albedo_color = Color(0.82, 0.9, 1.0, 0.6)
	sm.albedo_texture = ring
	var flat := PlaneMesh.new()
	flat.size = Vector2(0.2, 0.2)
	flat.material = sm
	_splashes = _rain_particles(RAIN_SPLASHES, 0.35, Vector3(13, 0.01, 13), flat)
	var sp: ParticleProcessMaterial = _splashes.process_material
	var grow := Curve.new()
	grow.add_point(Vector2(0, 0.2))
	grow.add_point(Vector2(1, 1.0))
	var gt := CurveTexture.new()
	gt.curve = grow
	sp.scale_curve = gt
	var fade := Gradient.new()
	fade.set_color(0, Color.WHITE)
	fade.set_color(1, Color(1, 1, 1, 0))
	var ft := GradientTexture1D.new()
	ft.gradient = fade
	sp.color_ramp = ft
