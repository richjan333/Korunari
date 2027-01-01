extends Node3D
## Hlavní scéna: spojí vzhled, hráče a rozhraní. Každý díl je samostatný uzel, který poslouchá signály Hra.

const PARTS: Array[String] = ["res://scripts/world/sky_view.gd", "res://scripts/world/forest_view.gd", "res://scripts/world/decks_view.gd",
	"res://scripts/world/sites_view.gd", "res://scripts/world/extras_view.gd", "res://scripts/world/escape_view.gd", "res://scripts/world/sound_view.gd",
	"res://scripts/people/people_view.gd", "res://scripts/people/player.gd", "res://scripts/ui/hud.gd"]

var _measure: Variant = null   ## [[gpu ms, cpu ms], …] při --mereni
var _frames := 0
var _t0 := 0
var _script_ms := 0.0

## --mereni: po zahřátí sbírá časy snímků a průběžně vypisuje medián posledních 120.
## cpu = skripty a uzly (od začátku snímku po kreslení) + příprava a odeslání kreslení; gpu = měřený čas viewportu.
func _process(_dt: float) -> void:
	if _measure == null:
		return
	Engine.max_fps = 0
	_frames += 1
	if _frames == 100 and Snimek.arg("mereni") == "dily":
		_dump()
	var rid := get_viewport().get_viewport_rid()
	var draw := RenderingServer.viewport_get_measured_render_time_cpu(rid) + RenderingServer.get_frame_setup_time_cpu()
	if _frames < 90:
		return
	_measure.append([RenderingServer.viewport_get_measured_render_time_gpu(rid), draw + _script_ms, _script_ms, draw])
	if _measure.size() > 120:
		_measure.pop_front()
	if _frames % 60 == 0:
		var med := func(i: int) -> float:
			var a: Array = _measure.map(func(x: Array) -> float: return x[i])
			a.sort()
			return a[a.size() / 2]
		print("MERENI gpu=%.2f cpu=%.2f skripty=%.2f kresleni_cpu=%.2f volani=%d troj=%d objekty=%d okno=%s" % [med.call(0), med.call(1), med.call(2), med.call(3),
			Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME),
			Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME), get_window().size])

## Rozpis sítí a světel po dílech scény.
func _dump() -> void:
	for part in get_children():
		var n := {"mi": 0, "mm": 0, "surf": 0, "ktroj": 0.0, "omni": 0, "omni_stin": 0, "castice": 0}
		for x: Node in part.find_children("*", "", true, false):
			if x is MeshInstance3D and (x as MeshInstance3D).mesh:
				n.mi += 1
				n.surf += x.mesh.get_surface_count()
				n.ktroj += _tris(x.mesh) / 1000.0
			elif x is MultiMeshInstance3D and (x as MultiMeshInstance3D).multimesh.mesh:
				n.mm += 1
				n.ktroj += _tris(x.multimesh.mesh) * x.multimesh.instance_count / 1000.0
			elif x is OmniLight3D and (x as OmniLight3D).is_visible_in_tree():
				n.omni += 1
				n.omni_stin += 1 if x.shadow_enabled else 0
			elif x is GPUParticles3D:
				n.castice += 1
		print("MERENI_DIL ", part.name, " ", n)

static func _tris(mesh: Mesh) -> int:
	var t := 0
	for i in mesh.get_surface_count():
		if mesh is ArrayMesh:
			var idx: int = (mesh as ArrayMesh).surface_get_array_index_len(i)
			t += (idx if idx > 0 else (mesh as ArrayMesh).surface_get_array_len(i)) / 3
		else:
			var arr := mesh.surface_get_arrays(i)
			t += (arr[Mesh.ARRAY_INDEX].size() if arr[Mesh.ARRAY_INDEX] != null else arr[Mesh.ARRAY_VERTEX].size()) / 3
	return t

func _ready() -> void:
	for path in PARTS:
		if ResourceLoader.exists(path):
			var n: Node = load(path).new()
			n.name = path.get_file().get_basename().to_pascal_case()
			add_child(n)
	if Snimek.arg("hra") != "":
		var s := Ukazka.osada() if Snimek.arg("ukazka") != "" else Escape.new_game() if Snimek.arg("utek") != "" else GameState.fresh()
		if Snimek.arg("cas") == "noc":
			s.phase = "night"
		elif Snimek.arg("cas") == "soumrak":
			s.clock = s.day_length() * 0.93
		elif Snimek.arg("cas") == "rano":
			s.clock = s.day_length() * 0.06
		elif Snimek.arg("cas") == "den":
			s.clock = s.day_length() * 0.4
		elif Snimek.arg("cas") == "dest": # déšť přichází jen v noci (viz Day.rainy_night)
			s.day = 10
			s.phase = "night"
			s.rain = 1.0
		if Snimek.arg("utek") == "2": # bez úvodních obrazů
			s.flags.utek.intro = false
		if Snimek.arg("hrac") != "": # plošina, na které hráč začne
			s.player.deck = Snimek.arg("hrac")
			s.player.pos = Nav.mouth_point(s, s.player.deck, s.deck(s.player.deck).link.b)
		if Snimek.arg("scenka") != "": # --scenka=rezani|lezeni|marta|auto
			Ukazka.scenka(s, Snimek.arg("scenka"))
		Hra.start(s)
		if Snimek.arg("robot") != "": # průchod robotem skutečnou scénou (tools/robot_scene.gd)
			add_child(load("res://tools/robot_scene.gd").new())
	if Snimek.arg("kamera") != "": # --kamera=stupně,vzdálenost[,sklon]
		var v := Snimek.arg("kamera").split_floats(",")
		var rig: CameraRig = get_tree().get_first_node_in_group("kamera")
		if rig:
			rig.yaw = deg_to_rad(v[0])
			rig.distance = v[1] if v.size() > 1 else rig.distance
			rig.tilt = v[2] if v.size() > 2 else rig.tilt
			rig.snap()
			if Snimek.arg("misto") != "": # --misto=x,z: pohled na jiné místo než na hráče
				var m := Snimek.arg("misto").split_floats(",")
				rig.set_focus(Vector3(m[0], 0, m[1]))
				Hra.s.player.pos = Vector3(m[0], 0, m[1] + 1.5)
	if Snimek.arg("poloha") == "spi": # snímek spícího hráče
		Hra.s.phase = "sleep"
		Hra.s.flags["spanek"] = 1e9
	if Snimek.arg("kvalita") != "":
		Quality.apply(int(Snimek.arg("kvalita")))
	if Snimek.arg("mereni") != "":
		_measure = []
		get_window().mode = Window.MODE_FULLSCREEN
		get_tree().process_frame.connect(func() -> void: _t0 = Time.get_ticks_usec())
		RenderingServer.frame_pre_draw.connect(func() -> void:
			if _t0 > 0:
				_script_ms = (Time.get_ticks_usec() - _t0) / 1000.0
				_t0 = 0)
		RenderingServer.viewport_set_measure_render_time(get_viewport().get_viewport_rid(), true)
	if Snimek.arg("okno") != "": # snímky oken nad skutečnou hrou
		await get_tree().create_timer(0.5).timeout
		Hra.screen_requested.emit(Snimek.arg("okno"))
