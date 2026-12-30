extends "res://scene_v3.gd"
## V4: test vzhledu v rendereru Forward+ (Vulkan). Stejné assety jako V3, jen pokročilé osvětlení:
## SDFGI, volumetrická mlha, SSAO + SSIL, glow, TAA, obloha, oheň na plošině, světlušky.
## Spouštět s --rendering-method forward_plus. Denní doba: -- --cas den|soumrak|noc.
## Ostatní scény, snímky ani project.godot nemění.

var cas := "den"

func _materials() -> void:
 super._materials()
 # Průsvitné jehličí: světlo prosvítá zezadu, koruny nejsou ploché.
 needles_mat.backlight_enabled = true
 needles_mat.backlight = Color(0.32, 0.38, 0.12)
 needles_mat.alpha_antialiasing_mode = BaseMaterial3D.ALPHA_ANTIALIASING_ALPHA_TO_COVERAGE

func _diagnostic_options() -> void:
 super._diagnostic_options()
 var args := OS.get_cmdline_user_args()
 for a in args:
  if a.begins_with("--cas="): cas = a.trim_prefix("--cas=")
 _forward_environment()
 _perspective_camera(args.has("--detail"))
 _fire_basket(Vector3(-0.35, 2.98, 1.05))
 _lantern(Vector3(0.0, 4.25, 0.62))
 if cas != "den": _fireflies()
 _fix_leaves()
 _outer_trees()
 get_viewport().use_taa = true
 print("V4 Forward+ cas=", cas, " renderer=", RenderingServer.get_current_rendering_method())

func _forward_environment() -> void:
 var world: WorldEnvironment
 for n in get_children():
  if n is WorldEnvironment: world = n
 var env := Environment.new()
 var sky_mat := ProceduralSkyMaterial.new()
 var sky := Sky.new()
 sky.sky_material = sky_mat
 env.background_mode = Environment.BG_SKY
 env.sky = sky
 env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
 env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
 env.tonemap_mode = Environment.TONE_MAPPER_AGX
 # Globální osvětlení: světlo se odráží od země, kmenů a prken.
 env.sdfgi_enabled = true
 env.sdfgi_use_occlusion = true
 env.sdfgi_cascades = 4
 env.sdfgi_min_cell_size = 0.1
 env.sdfgi_energy = 1.0
 env.ssao_enabled = true
 env.ssao_radius = 1.4
 env.ssao_intensity = 2.2
 env.ssil_enabled = true
 env.ssil_intensity = 0.8
 env.glow_enabled = true
 env.glow_hdr_threshold = 1.1
 env.glow_intensity = 0.7
 env.glow_bloom = 0.04
 env.fog_enabled = false
 env.volumetric_fog_enabled = true
 env.volumetric_fog_length = 48.0
 env.volumetric_fog_detail_spread = 1.6
 env.volumetric_fog_temporal_reprojection_enabled = true
 env.adjustment_enabled = true
 var sun := get_node("Podzimni_slunce") as DirectionalLight3D
 sun.shadow_enabled = true
 sun.shadow_blur = 1.2
 sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
 sun.directional_shadow_max_distance = 60.0
 sun.shadow_bias = 0.03
 sun.shadow_normal_bias = 0.6
 match cas:
  "soumrak":
   sun.rotation_degrees = Vector3(-11, -72, 0)
   sun.light_color = Color(1.0, 0.55, 0.28)
   sun.light_energy = 2.2
   sun.light_volumetric_fog_energy = 3.0
   sky_mat.sky_top_color = Color(0.23, 0.28, 0.45)
   sky_mat.sky_horizon_color = Color(0.98, 0.55, 0.30)
   sky_mat.ground_horizon_color = Color(0.45, 0.30, 0.20)
   sky_mat.ground_bottom_color = Color(0.10, 0.08, 0.06)
   env.ambient_light_energy = 0.6
   env.volumetric_fog_density = 0.022
   env.volumetric_fog_albedo = Color(0.95, 0.78, 0.62)
   env.volumetric_fog_anisotropy = 0.7
   env.tonemap_exposure = 1.25
   env.adjustment_saturation = 1.12
  "noc":
   # Měsíc: studené slabé světlo, les čitelný v siluetách; teplo jen u ohně.
   sun.rotation_degrees = Vector3(-38, 140, 0)
   sun.light_color = Color(0.55, 0.66, 1.0)
   sun.light_energy = 0.32
   sun.light_volumetric_fog_energy = 1.6
   sky_mat.sky_top_color = Color(0.015, 0.025, 0.06)
   sky_mat.sky_horizon_color = Color(0.07, 0.10, 0.17)
   sky_mat.ground_horizon_color = Color(0.04, 0.05, 0.07)
   sky_mat.ground_bottom_color = Color(0.01, 0.01, 0.015)
   sky_mat.sun_angle_max = 2.0
   env.ambient_light_energy = 0.35
   env.volumetric_fog_density = 0.03
   env.volumetric_fog_albedo = Color(0.55, 0.62, 0.78)
   env.volumetric_fog_anisotropy = 0.4
   env.tonemap_exposure = 1.6
   env.adjustment_saturation = 1.0
  _:
   sun.rotation_degrees = Vector3(-40, -78, 0)
   sun.light_color = Color(1.0, 0.86, 0.66)
   sun.light_energy = 2.4
   sun.light_volumetric_fog_energy = 2.0
   sky_mat.sky_top_color = Color(0.36, 0.52, 0.72)
   sky_mat.sky_horizon_color = Color(0.82, 0.80, 0.66)
   sky_mat.ground_horizon_color = Color(0.55, 0.50, 0.38)
   sky_mat.ground_bottom_color = Color(0.20, 0.18, 0.12)
   env.ambient_light_energy = 0.8
   env.volumetric_fog_density = 0.007
   env.volumetric_fog_albedo = Color(0.92, 0.88, 0.74)
   env.volumetric_fog_anisotropy = 0.6
   env.tonemap_exposure = 1.0
   env.adjustment_saturation = 1.08
 world.environment = env

func _perspective_camera(detail: bool) -> void:
 var camera := get_node("Kamera") as Camera3D
 camera.projection = Camera3D.PROJECTION_PERSPECTIVE
 camera.fov = 40.0 if detail else 46.0
 camera.near = 0.1
 camera.far = 120.0
 camera.position = Vector3(5.8, 5.6, 7.2) if detail else Vector3(9.4, 9.0, 11.6)
 camera.look_at(Vector3(0.1, 2.4, 0.6) if detail else Vector3(0.0, 1.5, 0.2), Vector3.UP)

func _emissive(color: Color, energy: float) -> StandardMaterial3D:
 var m := StandardMaterial3D.new()
 m.albedo_color = color
 m.emission_enabled = true
 m.emission = color
 m.emission_energy_multiplier = energy
 m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
 return m

## Ohniště v železném koši na plošině: skutečné bodové světlo se stíny a mihotáním, plameny z částic.
func _fire_basket(at: Vector3) -> void:
 var root := Node3D.new()
 root.name = "Ohen_v_kosi"
 root.position = at
 add_child(root)
 var iron := StandardMaterial3D.new()
 iron.albedo_color = Color(0.13, 0.11, 0.10)
 iron.metallic = 0.6
 iron.roughness = 0.55
 var basket := MeshInstance3D.new()
 var cyl := CylinderMesh.new()
 cyl.top_radius = 0.26; cyl.bottom_radius = 0.18; cyl.height = 0.26; cyl.cap_top = false
 basket.mesh = cyl
 basket.material_override = iron
 basket.position.y = 0.2
 root.add_child(basket)
 for i in range(3):
  var leg := MeshInstance3D.new()
  var lm := CylinderMesh.new(); lm.top_radius = 0.018; lm.bottom_radius = 0.018; lm.height = 0.2
  leg.mesh = lm; leg.material_override = iron
  var a := TAU * i / 3.0
  leg.position = Vector3(cos(a) * 0.15, 0.08, sin(a) * 0.15)
  root.add_child(leg)
 var embers := MeshInstance3D.new()
 var em := SphereMesh.new(); em.radius = 0.19; em.height = 0.14
 embers.mesh = em
 embers.material_override = _emissive(Color(1.0, 0.35, 0.08), 1.6)
 embers.position.y = 0.3
 root.add_child(embers)
 # Plameny
 var flames := GPUParticles3D.new()
 flames.amount = 40
 flames.lifetime = 0.7
 flames.preprocess = 2.0
 var pm := ParticleProcessMaterial.new()
 pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE
 pm.emission_sphere_radius = 0.12
 pm.direction = Vector3.UP
 pm.spread = 12.0
 pm.gravity = Vector3(0, 1.2, 0)
 pm.initial_velocity_min = 0.3; pm.initial_velocity_max = 0.7
 pm.scale_min = 0.7; pm.scale_max = 1.3
 var curve := Curve.new(); curve.add_point(Vector2(0, 0.6)); curve.add_point(Vector2(0.3, 1.0)); curve.add_point(Vector2(1, 0.0))
 var ct := CurveTexture.new(); ct.curve = curve
 pm.scale_curve = ct
 var grad := Gradient.new()
 grad.set_color(0, Color(1.0, 0.85, 0.4, 1.0)); grad.set_color(1, Color(0.9, 0.15, 0.02, 0.0))
 var gt := GradientTexture1D.new(); gt.gradient = grad
 pm.color_ramp = gt
 flames.process_material = pm
 var quad := QuadMesh.new(); quad.size = Vector2(0.12, 0.18)
 var fm := StandardMaterial3D.new()
 fm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
 fm.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
 fm.vertex_color_use_as_albedo = true
 fm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
 fm.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
 fm.albedo_color = Color(1.3, 0.8, 0.4)
 quad.material = fm
 flames.draw_pass_1 = quad
 flames.position.y = 0.34
 root.add_child(flames)
 var light := OmniLight3D.new()
 light.name = "Svetlo_ohne"
 light.light_color = Color(1.0, 0.58, 0.26)
 light.light_energy = 3.2 if cas == "noc" else (2.0 if cas == "soumrak" else 1.0)
 light.omni_range = 9.0
 light.omni_attenuation = 1.4
 light.shadow_enabled = true
 light.light_volumetric_fog_energy = 1.2 if cas == "noc" else 0.4
 light.position.y = 0.65
 root.add_child(light)
 var flicker := light.create_tween().set_loops()
 flicker.tween_property(light, "light_energy", light.light_energy * 0.82, 0.11)
 flicker.tween_property(light, "light_energy", light.light_energy * 1.08, 0.17)

## Opadané listí z V3: bez lesklého odlesku oblohy (ve stínu svítilo bíle).
func _fix_leaves() -> void:
 var leaves := get_node_or_null("Podzimni_listi") as MultiMeshInstance3D
 if leaves == null: return
 var m := leaves.multimesh.mesh.surface_get_material(0) as StandardMaterial3D
 m.metallic_specular = 0.0
 m.vertex_color_is_srgb = true
 m.albedo_color = Color(0.8, 0.8, 0.8)

## Vnější prstenec smrků: skryje okraj terénu, les působí nekonečně.
func _outer_trees() -> void:
 var r := RandomNumberGenerator.new()
 r.seed = 4242
 for i in range(34):
  var a := TAU * i / 34.0 + r.randf_range(-0.06, 0.06)
  var d := r.randf_range(18.0, 25.0)
  var x := cos(a) * d
  var z := sin(a) * d
  _tree(SPRUCE if i % 2 == 0 else SPRUCE_B, Vector3(x, _ground_height(x, z), z), r.randf_range(0.9, 1.2), r.randf_range(0, TAU))

## Lucerna zavěšená na kmeni nad plošinou.
func _lantern(at: Vector3) -> void:
 var glass := MeshInstance3D.new()
 var cm := CylinderMesh.new(); cm.top_radius = 0.06; cm.bottom_radius = 0.07; cm.height = 0.17
 glass.mesh = cm
 glass.material_override = _emissive(Color(1.0, 0.72, 0.38), 2.4 if cas == "noc" else 1.0)
 glass.position = at
 add_child(glass)
 var light := OmniLight3D.new()
 light.light_color = Color(1.0, 0.70, 0.40)
 light.light_energy = 1.4 if cas == "noc" else 0.4
 light.omni_range = 5.0
 light.shadow_enabled = true
 light.position = at + Vector3(0, -0.05, 0.08)
 add_child(light)

## Světlušky v podrostu (soumrak a noc).
func _fireflies() -> void:
 var p := GPUParticles3D.new()
 p.name = "Svetlusky"
 p.amount = 90
 p.lifetime = 7.0
 p.preprocess = 7.0
 p.visibility_aabb = AABB(Vector3(-14, -1, -14), Vector3(28, 6, 28))
 var pm := ParticleProcessMaterial.new()
 pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
 pm.emission_box_extents = Vector3(11, 1.2, 10)
 pm.gravity = Vector3.ZERO
 pm.initial_velocity_min = 0.05; pm.initial_velocity_max = 0.25
 pm.spread = 180.0
 pm.turbulence_enabled = true
 pm.turbulence_noise_strength = 0.6
 pm.turbulence_noise_scale = 2.0
 p.process_material = pm
 var s := SphereMesh.new(); s.radius = 0.025; s.height = 0.05; s.radial_segments = 6; s.rings = 3
 s.material = _emissive(Color(0.85, 1.0, 0.45), 6.0)
 p.draw_pass_1 = s
 p.position = Vector3(0, 1.4, 0)
 add_child(p)

## SDFGI, volumetrika a TAA potřebují desítky snímků na ustálení; proto čekáme déle než V2.
func _capture(path: String) -> void:
 if DisplayServer.get_name() == "headless":
  push_error("Snímek vyžaduje skutečný grafický renderer, ne --headless.")
  get_tree().quit(2)
  return
 var t0 := Time.get_ticks_msec()
 for i in range(240):
  await get_tree().process_frame
 var ms := float(Time.get_ticks_msec() - t0) / 240.0
 await RenderingServer.frame_post_draw
 var image := get_viewport().get_texture().get_image()
 var err := image.save_png(path)
 print("SCREENSHOT ", path, " ", image.get_size(), " status=", err, " prumer_ms_na_snimek=", snappedf(ms, 0.01), " fps=", snappedf(Engine.get_frames_per_second(), 1))
 get_tree().quit(0 if err == OK else 3)
