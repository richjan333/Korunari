extends Node3D
## Přehlídka postav: -- --pohled=rada|detail|chuze|cyklus|lezeni|sezeni|prace|ruce|hra [--klip=<jméno>] [--t=<s>] [--kdo=a,b]

const ALL: Array[String] = ["player", "marta", "jirka", "vera", "hruby", "bohous", "ruzena", "ota", "lenka", "tomas", "kaja", "obchodnik"]

var _walkers: Array = []
var _cam: Camera3D

func _ready() -> void:
	_environment()
	_ground()
	_cam = Camera3D.new()
	_cam.fov = 30.0
	add_child(_cam)
	var mode := Snimek.arg("pohled", "rada")
	var clip := Snimek.arg("klip", "")
	var t := float(Snimek.arg("t", "0.4"))
	var who := Snimek.arg("kdo", "")
	match mode:
		"detail": _detail(clip, t, who)
		"chuze": _walk(t)
		"cyklus": _cycle(float(Snimek.arg("rychlost", "1.0")))
		"ruce": _hands()
		"hra": _game()
		"lezeni": _climbing(who)
		"sezeni": _sitting(t)
		"rezani": _sawing_row()
		"prace": _work(t)
		_: _row(clip, t, who)

func _look(from: Vector3, to: Vector3, fov := 30.0) -> void:
	_cam.fov = fov
	_cam.position = from
	_cam.look_at(to)

func _add(who: String, pos: Vector3, yaw: float, clip: String, t: float, item := "") -> CharacterView:
	var v := CharacterView.create(who)
	add_child(v)
	v.place(pos, yaw)
	v.hold(item)
	v.advance(0.0)
	v.play(clip if clip != "" else "idle")
	v.advance(0.01)
	v.advance(0.5)
	v.advance(t)
	return v

func _row(clip: String, t: float, who: String) -> void:
	var list: Array = who.split(",") if who != "" else Array(ALL) + ["infected:1"]
	var back := ceili(list.size() / 2.0)
	for i in list.size():
		var col := i % back
		var row := i / back
		_add(list[i], Vector3((col - (back - 1) / 2.0) * 0.95 + row * 0.45, 0, -row * 1.3), 0.0, clip, t)
	var rat := RatView.new()
	add_child(rat)
	rat.position = Vector3(back * 0.48 + 0.2, 0, 0.4)
	rat.rotation.y = -0.9
	_look(Vector3(0, 2.6, 9.5), Vector3(0, 0.7, -0.5), 34.0)

func _detail(clip: String, t: float, who: String) -> void:
	var list: Array = who.split(",") if who != "" else ["player", "marta", "vera", "infected:1"]
	for i in list.size():
		_add(list[i], Vector3((i - (list.size() - 1) / 2.0) * 0.85, 0, 0), 0.35, clip, t)
	var rat := RatView.new()
	add_child(rat)
	rat.position = Vector3(0.1, 0, 0.75)
	rat.rotation.y = 1.2
	_look(Vector3(0, 1.75, 4.6), Vector3(0, 0.8, 0), 30.0)

func _walk(t: float) -> void:
	var speeds := [0.6, 1.4, 2.3, 3.45, 5.1]
	for i in speeds.size():
		for j in 2:
			var v := _add("player" if j == 0 else "marta", Vector3((i - 2) * 1.25, 0, -j * 1.4), PI / 2, "idle", 0.0)
			v.set_motion(speeds[i], false)
			v.advance(0.4)
			v.advance(t + j * 0.13)
	var z := _add("infected:2", Vector3(3.9, 0, 0.3), PI / 2, "idle", 0.0)
	z.set_motion(1.05, false)
	z.advance(0.5 + t)
	var rat := RatView.new()
	add_child(rat)
	rat.position = Vector3(-3.8, 0, 0.4)
	rat.rotation.y = PI / 2
	rat.speed = 2.7
	_look(Vector3(0, 1.9, 9.0), Vector3(0, 0.7, -0.5), 32.0)

## Jeden krok v šesti fázích, pohled z boku.
func _cycle(sp: float) -> void:
	for i in 6:
		var v := _add("player" if Snimek.arg("kdo") == "" else Snimek.arg("kdo"), Vector3((i - 2.5) * 1.15, 0, 0), PI / 2, "idle", 0.0)
		var klip := Snimek.arg("klip")
		if klip != "":
			v.play(klip)
			v.advance(0.5)
			v.advance(i / 6.0)
			continue
		v.set_motion(sp, false)
		v.advance(0.5)
		var scale: float = v.tree.get("parameters/gait_ts/scale")
		v.advance(i / 6.0 / scale)
	_look(Vector3(0, 1.0, 8.0), Vector3(0, 0.75, 0), 30.0)

func _ladder(base: Vector3, H: float, run: float) -> void:
	var m := StandardMaterial3D.new()
	m.albedo_texture = load("res://assets/tex/ph_timber.webp")
	m.uv1_triplanar = true
	var length := Vector2(H, run).length()
	for side in [-0.24, 0.24]:
		var rail := BoxMesh.new()
		rail.size = Vector3(0.05, length + 0.8, 0.07)
		var mi := MeshInstance3D.new()
		mi.mesh = rail
		mi.material_override = m
		var d := Vector3(0, H, run).normalized()
		mi.transform = Transform3D(Basis(Vector3.RIGHT, atan2(run, H)), base + Vector3(side, 0, 0) + d * (length + 0.8) * 0.5)
		add_child(mi)
	var step_ := H / Balance.rungs(H)
	var y := step_
	while y <= H + 0.01:
		var rung := CylinderMesh.new()
		rung.top_radius = 0.022
		rung.bottom_radius = 0.022
		rung.height = 0.48
		var mi := MeshInstance3D.new()
		mi.mesh = rung
		mi.material_override = m
		mi.position = base + Vector3(0, y, run * y / H)
		mi.rotation.z = PI / 2
		add_child(mi)
		y += step_

## --zblizka: z boku vedle sebe, jinak zezadu shora.
func _climbing(who: String) -> void:
	var ks := [0.06, 0.17, 0.3, 0.42, 0.54, 0.66, 0.78, 0.86, 0.94]
	var side := Snimek.arg("zblizka") != ""
	for i in ks.size():
		var base := Vector3(0, 0, (i - 4) * 1.5) if side else Vector3((i - 4) * 1.15, 0, 0)
		_ladder(base, 3.2, 0.6)
		var v := _add(who if who != "" else ("player" if i % 2 == 0 else "marta"), base, 0.0, "idle", 0.1)
		v.climb(0.0, base + Vector3(0.3, 0, -0.6), base, base + Vector3(0, 3.2, 0.6), base + Vector3(0, 3.2, 1.1), 2.7)
		v.climb(ks[i], base + Vector3(0.3, 0, -0.6), base, base + Vector3(0, 3.2, 0.6), base + Vector3(0, 3.2, 1.1), 2.7)
		v.advance(0.5)
	if side:
		_look(Vector3(-13.0, 2.2, 0.3), Vector3(0, 1.9, 0.3), 34.0)
	else:
		_look(Vector3(5.0, 3.6, -8.0), Vector3(0, 1.6, 0), 34.0)

## Řezání na kozlíku v osmi okamžicích: horní řada z boku, dolní zepředu.
func _sawing_row() -> void:
	for i in 8:
		var row := i / 4
		var at := Vector3((i % 4 - 1.5) * 1.6, 0, -row * 2.2)
		var turn := PI / 2 if row == 0 else 0.5
		var horse := FurnitureModels.create("saw")
		add_child(horse)
		horse.position = at
		horse.rotation.y = turn
		horse.get_node("Pila").visible = false
		var v := _add("marta", at + Vector3(0.25, 0, -0.5).rotated(Vector3.UP, turn), turn, "saw", 0.1)
		v.saw_at(0.5, FurnitureModels.SAW_LOG_Y)
		for n in 20:
			v.advance(0.033)
		v.advance((i % 4) * 0.24)
	_look(Vector3(0, 2.1, 7.5), Vector3(0, 0.55, -0.9), 36.0)

func _chair(pos: Vector3) -> void:
	var m := StandardMaterial3D.new()
	m.albedo_texture = load("res://assets/tex/ph_timber.webp")
	m.uv1_triplanar = true
	for d in [[Vector3(0.42, 0.05, 0.42), Vector3(0, 0.38, -0.12)], [Vector3(0.42, 0.4, 0.05), Vector3(0, 0.62, -0.34)], [Vector3(0.05, 0.37, 0.05), Vector3(-0.17, 0.18, -0.3)], [Vector3(0.05, 0.37, 0.05), Vector3(0.17, 0.18, -0.3)], [Vector3(0.05, 0.37, 0.05), Vector3(-0.17, 0.18, 0.06)], [Vector3(0.05, 0.37, 0.05), Vector3(0.17, 0.18, 0.06)]]:
		var box := BoxMesh.new()
		box.size = d[0]
		var mi := MeshInstance3D.new()
		mi.mesh = box
		mi.material_override = m
		mi.position = pos + d[1]
		add_child(mi)

func _sitting(t: float) -> void:
	var who := ["player", "marta", "vera", "kaja", "jirka", "hruby"]
	var clips := ["sit", "sitTalk", "sit", "sit_ground", "sit_ground", "sit_ground"]
	for i in who.size():
		var pos := Vector3((i - 2.5) * 1.05, 0, 0)
		if i < 3:
			_chair(pos)
		_add(who[i], pos, 0.0, clips[i], t)
	var s := _add("lenka", Vector3(0, 0.05, 1.5), PI / 2, "idle", 0.0)
	s.sleep(true)
	s.advance(0.5)
	_look(Vector3(3.5, 3.0, 7.5), Vector3(0, 0.5, 0.2), 32.0)

func _work(t: float) -> void:
	var items := ["log", "planks", "sack", "axe", "stick", "lantern", "bucket"]
	var who := ["jirka", "bohous", "marta", "ota", "player", "lenka", "ruzena"]
	for i in items.size():
		_add(who[i], Vector3((i - 3) * 1.05, 0, 0), 0.45, "idle", t, items[i])
	var clips := ["hammer", "chop", "eat", "water", "harvest", "plant", "interact"]
	var who2 := ["player", "jirka", "vera", "ruzena", "marta", "tomas", "hruby"]
	for i in clips.size():
		_add(who2[i], Vector3((i - 3) * 1.05 + 0.4, 0, -1.8), 0.45, clips[i], t + 0.4)
	_look(Vector3(1.0, 3.4, 9.0), Vector3(0, 0.6, -0.8), 34.0)

## Předměty zblízka.
func _hands() -> void:
	var items := ["axe", "stick", "bucket", "sack", "planks"]
	var who := ["ota", "player", "ruzena", "marta", "bohous"]
	for i in items.size():
		_add(who[i], Vector3((i - 2) * 0.85, 0, 0), 0.6, "idle", 0.3, items[i])
	_add("player", Vector3(-1.3, 0, 1.0), 0.9, "chop", 0.5)
	_add("jirka", Vector3(1.3, 0, 1.0), -0.9, "hammer", 0.5)
	_look(Vector3(0, 1.9, 5.6), Vector3(0, 0.7, 0), 32.0)

## Skutečný hráč, obyvatelé a kamera ze hry (kmen a žebřík jen jako kulisy).
func _game() -> void:
	var s := GameState.fresh()
	Hra.start(s)
	var trunk := CylinderMesh.new()
	trunk.top_radius = 0.5
	trunk.bottom_radius = 0.6
	trunk.height = 5.0
	var bark := StandardMaterial3D.new()
	bark.albedo_texture = load("res://assets/tex/ph_bark.webp")
	bark.uv1_scale = Vector3(4, 4, 1)
	var mi := MeshInstance3D.new()
	mi.mesh = trunk
	mi.material_override = bark
	mi.position = Vector3(WorldMap.MAIN_TREE.x, 2.5, WorldMap.MAIN_TREE.y)
	add_child(mi)
	s.people.append({"id": "jirka", "pos": Vector3(2.2, 0, 1.2), "yaw": -0.7, "pose": "", "carry": "log", "state": "here", "deck": ""})
	s.people.append({"id": "marta", "pos": Vector3(-1.2, 0, 2.4), "yaw": 2.2, "pose": "talk", "carry": "", "state": "here", "deck": ""})
	s.threats.append({"id": "r", "kind": "rat", "pos": Vector3(2.0, 0, 3.6), "yaw": -2.0, "state": "chase"})
	s.threats.append({"id": "z", "kind": "infected", "pos": Vector3(-3.2, 0, 1.0), "yaw": 1.2, "state": "roam"})
	add_child(load("res://scripts/people/people_view.gd").new())
	var p: Node3D = load("res://scripts/people/player.gd").new()
	add_child(p)
	p.rig.distance = float(Snimek.arg("dalka", "9"))
	p.rig.snap()
	p._swing()

func _environment() -> void:
	var env := Environment.new()
	var sky := Sky.new()
	var sm := ProceduralSkyMaterial.new()
	sm.sky_top_color = Color(0.36, 0.5, 0.68)
	sm.sky_horizon_color = Color(0.86, 0.7, 0.5)
	sm.ground_horizon_color = Color(0.6, 0.48, 0.34)
	sm.ground_bottom_color = Color(0.2, 0.17, 0.12)
	sky.sky_material = sm
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.9
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.tonemap_exposure = 1.15
	env.sdfgi_enabled = true
	env.ssao_enabled = true
	env.ssil_enabled = true
	env.glow_enabled = true
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-34, 38, 0)
	sun.light_color = Color(1.0, 0.86, 0.64)
	sun.light_energy = 2.2
	sun.light_angular_distance = 0.6
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 30.0
	add_child(sun)

func _ground() -> void:
	var m := StandardMaterial3D.new()
	m.albedo_texture = load("res://assets/tex/ph_soil.webp")
	m.normal_enabled = true
	m.normal_texture = load("res://assets/tex/ph_soil-n.webp")
	m.roughness_texture = load("res://assets/tex/ph_soil-r.webp")
	m.uv1_scale = Vector3(14, 14, 1)
	var plane := PlaneMesh.new()
	plane.size = Vector2(30, 30)
	var mi := MeshInstance3D.new()
	mi.mesh = plane
	mi.material_override = m
	add_child(mi)
