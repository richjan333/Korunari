extends Node3D
## Ukázka staveb: --cas=den|soumrak|noc, --pohled=celek|ohen|nabytek|lavka|strecha|ohne_vsechny, --hrac=p1|…|zem,
## --zatez (8 plošin a 12 ohňů), --vypnout (ohně zhasnuté).

const VIEWS := {
	"celek": [Vector3(6.2, 10.2, 9.6), Vector3(-2.4, 3.3, -2.0), 46.0],
	"ohen": [Vector3(1.0, 5.6, 1.2), Vector3(-1.1, 3.7, -1.2), 38.0],
	"ohne_vsechny": [Vector3(3.6, 7.4, 11.0), Vector3(-2.3, 3.7, -1.9), 50.0],
	"nabytek": [Vector3(-1.2, 9.6, 5.8), Vector3(-5.4, 3.2, 0.6), 44.0],
	"nabytek2": [Vector3(5.8, 7.6, -0.8), Vector3(1.4, 3.4, -5.2), 42.0],
	"lavka": [Vector3(0.6, 5.4, 2.4), Vector3(-3.9, 3.1, 0.1), 42.0],
	"strecha": [Vector3(-0.2, 4.4, 6.6), Vector3(-5.0, 4.9, 1.6), 50.0],
	"zdola": [Vector3(0.8, 1.6, 4.6), Vector3(-3.2, 3.6, -1.4), 58.0],
}

var view: DecksView

## Vzorkovnice: všechny kusy v řadách na prkenné podlaze (--pohled=kusy nebo kusy2).
func _showcase(cas: String, second: bool) -> void:
	_environment(cas)
	var floor_b := StavbyMesh.new(3)
	for i in 40:
		floor_b.block("wood", Vector3(0, -0.03, -3.9 + i * 0.2), Vector3(9.0, 0.06, 0.19), floor_b.tint(0.3))
	floor_b.commit(self)
	var types: Array = Balance.FURNITURE.keys()
	var half := types.slice(12) if second else types.slice(0, 12)
	var samples := {"shelf": {"goods": {"klady": 5, "prkna": 7, "konzervy": 5, "brambory": 4, "plachty": 3, "hrebiky": 9, "soucastky": 4, "osivo": 3, "voda": 2}},
		"planter": {"planted": true, "grow": 1.0}, "collector": {"water": 5}, "battery": {"charge": 0.7}, "lamp": {"level": 1.0}, "fire": {"fuel": 1.0}, "cauldron": {"fuel": 1.0}, "cot": {"owner": "player"}}
	for i in half.size():
		var n := FurnitureModels.create(half[i])
		n.position = Vector3(-2.25 + (i % 4) * 1.5, 0, -1.9 + (i / 4) * 1.75)
		n.rotation.y = -0.35 if half[i] != "arcbench" else 0.0
		add_child(n)
		FurnitureModels.refresh(n, {"data": samples.get(half[i], {})})
	var cam := Camera3D.new()
	cam.position = Vector3(0.2, 4.1, 4.9)
	add_child(cam)
	cam.look_at(Vector3(0, 0.2, -0.15))
	cam.fov = 48.0
	cam.current = true

func _ready() -> void:
	var view_name := Snimek.arg("pohled", "celek")
	if view_name.begins_with("kusy"):
		_showcase(Snimek.arg("cas", "den"), view_name == "kusy2")
		return
	var s := _state()
	var cas := Snimek.arg("cas", "den")
	s.clock = s.day_length() * {"den": 0.35, "soumrak": 0.84, "noc": 0.5}.get(cas, 0.35)
	if cas == "noc":
		s.phase = "night"
		s.clock = s.day_length()
	var who := Snimek.arg("hrac", "zem")
	if who != "zem" and not s.deck(who).is_empty():
		var d := s.deck(who)
		var c: Vector2 = (d.rect as Rect2).get_center()
		s.player.deck = who
		s.player.pos = Vector3(c.x, d.y, c.y)
	_environment(cas)
	_world()
	view = DecksView.new()
	add_child(view)
	Hra.start(s)
	Hra.running = false
	var cam := Camera3D.new()
	var v: Array = VIEWS.get(Snimek.arg("pohled", "celek"), VIEWS.celek)
	cam.position = v[0]
	add_child(cam)
	cam.look_at(v[1])
	cam.fov = v[2]
	cam.current = true
	if Snimek.arg("mereni") != "":
		_measure()

func _measure() -> void:
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	Engine.max_fps = 0
	RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(), true)
	for i in 100:
		await get_tree().process_frame
	var gpu := 0.0
	var t0 := Time.get_ticks_usec()
	for i in 100:
		await get_tree().process_frame
		if not DisplayServer.window_can_draw():
			RenderingServer.force_draw(false)
		gpu += RenderingServer.viewport_get_measured_render_time_gpu(get_viewport().get_viewport_rid())
	print("MERENI snimek_ms=", snappedf((Time.get_ticks_usec() - t0) / 100000.0, 0.01), " gpu_ms=", snappedf(gpu / 100.0, 0.01),
		" vykresleni=", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), " okno=", get_viewport().get_visible_rect().size, " px=", get_window().size)

static func _deck(id: String, tree: String, y: float, rect: Rect2, link: Dictionary, roof := false, braces := []) -> Dictionary:
	return {"id": id, "tree": tree, "trees": [tree], "y": y, "rect": rect, "braces": braces, "link": link, "roof": roof, "built": true, "items": []}

static func _put(s: GameState, deck: String, type: String, cell: Vector2i, rot := 0, data := {}, built := true) -> void:
	var it := {"id": s.new_id("i"), "type": type, "cell": cell, "rot": rot, "built": built, "data": Furniture.default_data(type)}
	it.data.merge(data, true)
	s.deck(deck).items.append(it)

func _state() -> GameState:
	var s := GameState.fresh()
	var fuel := 0.0 if Snimek.arg("vypnout") != "" else 1.0
	s.decks.append(_deck("p2", "t1", 3.2, Rect2(-7.6, 0.9, 3.5, 3.0),
		{"kind": "bridge", "from": "p1", "a": Vector3(-3.1, 3.2, -0.32), "b": Vector3(-4.4, 3.2, 0.9)}, true, [Vector2(-7.6, 3.9)]))
	s.decks.append(_deck("p3", "t2", 3.2, Rect2(0.3, -6.5, 3.0, 2.5),
		{"kind": "bridge", "from": "p1", "a": Vector3(-0.48, 3.2, -2.82), "b": Vector3(0.75, 3.2, -4.0)}, false, [Vector2(3.3, -4.0)]))
	s.decks.append(_deck("p4", "t0", 5.0, Rect2(-4.48, -3.82, 2.5, 2.5),
		{"kind": "ladder", "from": "p1", "a": Vector3(-2.75, 3.2, -0.82), "b": Vector3(-2.75, 5.0, -1.32)}, true))
	# dílna
	_put(s, "p1", "fire", Vector2i(4, 2), 0, {"fuel": fuel})
	_put(s, "p1", "torch", Vector2i(5, 5), 0, {"fuel": fuel})
	_put(s, "p1", "saw", Vector2i(0, 5))
	_put(s, "p1", "shelf", Vector2i(0, 0), 0, {"goods": {"klady": 5, "prkna": 7, "konzervy": 5, "brambory": 4, "plachty": 2, "hrebiky": 9, "srot": 3, "voda": 2, "osivo": 3}})
	_put(s, "p1", "cot", Vector2i(0, 2), 0, {"owner": "player"})
	# p2: obytná, pod plachtou
	_put(s, "p2", "fire", Vector2i(4, 4), 0, {"fuel": fuel})
	_put(s, "p2", "torch", Vector2i(6, 5), 0, {"fuel": fuel})
	_put(s, "p2", "table", Vector2i(0, 3))
	_put(s, "p2", "chair", Vector2i(2, 3), 1)
	_put(s, "p2", "chair", Vector2i(0, 5), 2)
	_put(s, "p2", "cot", Vector2i(0, 0), 0, {"owner": "marta"})
	_put(s, "p2", "bunk", Vector2i(6, 0))
	_put(s, "p2", "cauldron", Vector2i(3, 5), 0, {"fuel": fuel})
	_put(s, "p2", "rack", Vector2i(5, 0))
	_put(s, "p2", "chest", Vector2i(1, 0))
	_put(s, "p2", "frame", Vector2i(3, 0))
	_put(s, "p2", "footrest", Vector2i(2, 5))
	# p3: technika a zahrada
	_put(s, "p3", "fire", Vector2i(4, 3), 0, {"fuel": fuel})
	_put(s, "p3", "torch", Vector2i(3, 4), 0, {"fuel": fuel})
	_put(s, "p3", "planter", Vector2i(0, 4), 0, {"planted": true, "grow": 1.0, "watered": true})
	_put(s, "p3", "planter", Vector2i(0, 3), 0, {"planted": true, "grow": 0.4})
	_put(s, "p3", "collector", Vector2i(5, 0), 0, {"water": 5})
	_put(s, "p3", "solar", Vector2i(2, 0))
	_put(s, "p3", "turbine", Vector2i(4, 0))
	_put(s, "p3", "battery", Vector2i(0, 0), 0, {"charge": 0.7})
	_put(s, "p3", "lamp", Vector2i(0, 2), 1)
	_put(s, "p3", "crate", Vector2i(5, 2))
	_put(s, "p3", "stool", Vector2i(3, 2))
	_put(s, "p3", "birdbox", Vector2i(1, 0))
	_put(s, "p3", "arcbench", Vector2i(3, 1), 0, {}, false)
	# patro
	_put(s, "p4", "fire", Vector2i(3, 3), 0, {"fuel": fuel})
	_put(s, "p4", "torch", Vector2i(0, 4), 0, {"fuel": fuel})
	_put(s, "p4", "arcbench", Vector2i(2, 2))
	s.deck("p4").items[-1].cell = Vector2i(0, 0)
	s.deck("p4").items[-1].rot = 2
	for it: Dictionary in s.decks[2].items:
		if it.type == "lamp":
			s.flags["lamp:" + str(it.id)] = 1.0
	if Snimek.arg("zatez") != "":
		for i in 4:
			var t: Vector2 = WorldMap.BUILD_TREES[[3, 5, 7, 4][i]]
			var id := "z%d" % i
			s.decks.append(_deck(id, "t%d" % [3, 5, 7, 4][i], 3.2, Rect2(t - Vector2(1.25, 1.25), Vector2(2.5, 2.5)),
				{"kind": "ladder", "from": "ground", "a": Vector3(t.x, 0, t.y + 1.9), "b": Vector3(t.x, 3.2, t.y + 1.25)}, true))
			_put(s, id, "fire", Vector2i(3, 3), 0, {"fuel": fuel})
	return s

func _environment(cas: String) -> void:
	var env := Environment.new()
	var sky_mat := ProceduralSkyMaterial.new()
	var sky := Sky.new()
	sky.sky_material = sky_mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.sdfgi_enabled = true
	env.sdfgi_use_occlusion = true
	env.sdfgi_cascades = 4
	env.sdfgi_min_cell_size = 0.12
	env.ssao_enabled = true
	env.ssao_radius = 0.6
	env.ssao_intensity = 2.0
	env.ssil_enabled = true
	env.glow_enabled = true
	env.glow_hdr_threshold = 1.1
	env.glow_intensity = 0.8
	env.glow_bloom = 0.03
	env.volumetric_fog_enabled = true
	env.volumetric_fog_length = 40.0
	env.adjustment_enabled = true
	var sun := DirectionalLight3D.new()
	sun.shadow_enabled = true
	sun.shadow_blur = 1.2
	sun.directional_shadow_max_distance = 45.0
	sun.shadow_bias = 0.03
	match cas:
		"noc":
			sun.rotation_degrees = Vector3(-48, -140, 0)
			sun.light_color = Color(0.5, 0.64, 1.0)
			sun.light_energy = 0.28
			sky_mat.sky_top_color = Color(0.012, 0.022, 0.06)
			sky_mat.sky_horizon_color = Color(0.06, 0.09, 0.17)
			sky_mat.ground_horizon_color = Color(0.03, 0.04, 0.07)
			sky_mat.ground_bottom_color = Color(0.008, 0.01, 0.018)
			env.ambient_light_energy = 0.7
			env.volumetric_fog_density = 0.018
			env.volumetric_fog_albedo = Color(0.6, 0.66, 0.8)
			env.tonemap_exposure = 1.3
		"soumrak":
			sun.rotation_degrees = Vector3(-14, 62, 0)
			sun.light_color = Color(1.0, 0.6, 0.36)
			sun.light_energy = 1.3
			sky_mat.sky_top_color = Color(0.2, 0.25, 0.44)
			sky_mat.sky_horizon_color = Color(0.9, 0.5, 0.3)
			sky_mat.ground_horizon_color = Color(0.4, 0.27, 0.2)
			sky_mat.ground_bottom_color = Color(0.09, 0.07, 0.06)
			env.ambient_light_energy = 0.8
			env.volumetric_fog_density = 0.009
			env.volumetric_fog_albedo = Color(0.8, 0.72, 0.72)
			env.tonemap_exposure = 1.0
		_:
			sun.rotation_degrees = Vector3(-34, 48, 0)
			sun.light_color = Color(1.0, 0.91, 0.78)
			sun.light_energy = 2.3
			sky_mat.sky_top_color = Color(0.36, 0.52, 0.72)
			sky_mat.sky_horizon_color = Color(0.85, 0.78, 0.6)
			sky_mat.ground_horizon_color = Color(0.5, 0.44, 0.3)
			sky_mat.ground_bottom_color = Color(0.2, 0.17, 0.11)
			env.ambient_light_energy = 0.75
			env.volumetric_fog_density = 0.007
			env.volumetric_fog_albedo = Color(0.86, 0.88, 0.86)
			env.tonemap_exposure = 1.0
	var w := WorldEnvironment.new()
	w.environment = env
	add_child(w)
	add_child(sun)

func _world() -> void:
	var ground := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(90, 90)
	ground.mesh = pm
	var gm := StandardMaterial3D.new()
	gm.albedo_texture = load("res://assets/tex/ph_litter.webp")
	gm.normal_enabled = true
	gm.normal_texture = load("res://assets/tex/ph_litter-n.webp")
	gm.uv1_scale = Vector3(35, 35, 35)
	gm.albedo_color = Color(0.85, 0.82, 0.75)
	gm.roughness = 0.95
	ground.material_override = gm
	add_child(ground)
	var b := StavbyMesh.new(2)
	for i in WorldMap.BUILD_TREES.size():
		var p: Vector2 = WorldMap.BUILD_TREES[i]
		var r := WorldMap.build_radius(i)
		var pts := PackedVector3Array()
		for y: float in [0.0, 0.25, 0.7, 2.0, 7.5, 12.0]:
			pts.append(Vector3(p.x, y, p.y))
		# kmen s kořenovými náběhy; v místě paluby má přesný poloměr
		b.tube("bark", PackedVector3Array([pts[0], pts[1], pts[2], pts[3]]), r * 1.4, r, 28, Color.WHITE, false)
		b.tube("bark", PackedVector3Array([pts[3], pts[4], pts[5]]), r, r * 0.9, 28, Color.WHITE, false)
	b.commit(self)
