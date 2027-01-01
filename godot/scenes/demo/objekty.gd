extends Node3D
## Ukázka objektů: --pohled=kabely|obrana|obchodnik|majak|radio|osetrovna|noc|antena|balik|zvirata|dalka|celek,
## --cas=den|soumrak|noc, --poskozeni (obrana polámaná), --plan (obrana jen vytyčená), --t=<s> (čas pro sovu).

const Stavby := preload("res://scenes/demo/stavby.gd")

var extras: ExtrasView

static func _deck(id: String, tree: String, y: float, rect: Rect2, link: Dictionary) -> Dictionary:
	return {"id": id, "tree": tree, "trees": [tree], "y": y, "rect": rect, "braces": [], "link": link, "roof": false, "built": true, "items": []}

static func _put(s: GameState, deck: String, type: String, cell: Vector2i, rot := 0, data := {}) -> String:
	var it := {"id": s.new_id("i"), "type": type, "cell": cell, "rot": rot, "built": true, "data": Furniture.default_data(type)}
	it.data.merge(data, true)
	s.deck(deck).items.append(it)
	return it.id

static func state() -> GameState:
	var s := GameState.fresh()
	s.day = 6
	s.decks.append(_deck("p2", "t1", 3.2, Rect2(-7.6, 0.9, 3.5, 3.0), {"kind": "bridge", "from": "p1", "a": Vector3(-3.1, 3.2, -0.32), "b": Vector3(-4.4, 3.2, 0.9)}))
	_put(s, "p1", "fire", Vector2i(3, 2), 0, {"fuel": 1.0})
	var bat := _put(s, "p1", "battery", Vector2i(5, 3), 0, {"charge": 0.7})
	var l1 := _put(s, "p1", "lamp", Vector2i(5, 5), 2)
	var sun := _put(s, "p1", "solar", Vector2i(3, 0))
	var l2 := _put(s, "p2", "lamp", Vector2i(6, 0), 3)
	var wind := _put(s, "p2", "turbine", Vector2i(0, 5))
	_put(s, "p2", "table", Vector2i(2, 2))
	s.flags["kolo"] = true
	for w: Array in [["kolo", bat], [bat, l1], [sun, bat], [bat, l2], [wind, l2]]:
		s.wires.append({"a": w[0], "b": w[1], "len": 1})
	s.flags["lamp:" + l1] = 1.0
	s.flags["lamp:" + l2] = 1.0
	var damage := Snimek.arg("poskozeni") != ""
	if Snimek.arg("plan") == "":
		s.defense = {"kuly": 1 if damage else 3, "poplach": 1 if damage else 2, "zabrana": 1 if damage else 3}
	var beacon := StoryBeacon.state(s)
	beacon["pos"] = Story.spot(s, StoryBeacon.MAST_NEAR)
	beacon.merge({"stage": 5, "lit_day": 5, "done_day": 5}, true)
	var radio := StoryRadio.state(s)
	radio["pos"] = Story.spot(s, StoryRadio.RADIO_NEAR)
	radio.merge({"stage": 4, "pending": true}, true)
	var depot := StoryDepot.state(s)
	depot["pos"] = Story.spot(s, StoryDepot.INFIRMARY_NEAR)
	depot.merge({"stage": 4, "sick": "marta"}, true)
	for m: Array in [["t1", "p2", 3.2], ["t2", "", 0.0], ["t3", "", 0.0]]:
		var t := WorldMap.tree(m[0])
		var p: Vector2 = t.pos + Vector2(0.6, 0.8) * (float(t.r) + 0.4)
		StoryVoice.state(s).antennas.append({"tree": m[0], "deck": m[1], "y": m[2], "pos": Vector3(p.x, m[2], p.y)})
	return s

func _ready() -> void:
	var view := Snimek.arg("pohled", "celek")
	var cas := Snimek.arg("cas", "den")
	var s := state()
	s.time = float(Snimek.arg("t", "5"))
	s.clock = s.day_length() * {"den": 0.35, "soumrak": 0.84, "noc": 0.5}.get(cas, 0.35)
	if cas == "noc":
		s.phase = "night"
		s.clock = s.day_length()
		for d in s.decks:
			for it: Dictionary in d.items:
				if it.type == "fire":
					it.data.fuel = 1.0
	# stavby.gd umí prostředí a kmeny; půjčí se
	var base := Stavby.new()
	base._environment(cas)
	base._world()
	for c in base.get_children():
		base.remove_child(c)
		add_child(c)
	base.free()
	_creek()
	_backdrop()
	var decks := DecksView.new()
	add_child(decks)
	Hra.start(s)
	Hra.running = false
	extras = ExtrasView.new()
	add_child(extras)
	_camera(s, view)

func _camera(s: GameState, view: String) -> void:
	var radio: Vector3 = StoryRadio.pos(s)
	var inf: Vector3 = StoryDepot.infirmary_pos(s)
	# detaily se snímají ze strany plošiny, ať nezavazí zábradlí
	var mid: Vector2 = (s.deck("p1").rect as Rect2).get_center()
	var in_radio := Vector3(mid.x - radio.x, 0, mid.y - radio.z).normalized()
	var views := {
		"celek": [Vector3(8, 11, 13), Vector3(-1.5, 2.5, 0), 48.0],
		"kabely": [Vector3(5.6, 8.4, 9.2), Vector3(-1.4, 2.9, 0.2), 48.0],
		"kabel": [Vector3(1.5, 6.6, 2.0), Vector3(-1.9, 3.5, -1.5), 46.0],
		"obrana": [Vector3(0.7, 3.5, 6.2), Vector3(-0.75, 0.35, 0.8), 46.0],
		"obchodnik": [Vector3(2.6, 2.2, 9.4), Vector3(0.0, 0.7, 5.7), 42.0],
		"majak": [Vector3(4.6, 7.4, 5.0), Vector3(-1.6, 5.2, -2.4), 50.0],
		"radio": [radio + in_radio.rotated(Vector3.UP, 0.35) * 1.15 + Vector3(0, 1.15, 0), radio + Vector3(0, 0.5, 0), 46.0],
		"osetrovna": [inf + Vector3(1.0, 1.75, 1.55).rotated(Vector3.UP, ExtrasProps.free_side(s, "p1", inf) * PI / 2.0), inf + Vector3(0, 0.55, 0), 52.0],
		"noc": [Vector3(10.6, 2.2, 10.6), Vector3(5.6, 1.1, 3.2), 56.0],
		"antena": [Vector3(-1.4, 6.6, 6.2), Vector3(-4.6, 6.0, 2.2), 46.0],
		"balik": [StoryRadio.DROP + Vector3(0.1, 1.8, 3.0), StoryRadio.DROP + Vector3(0, 1.1, 0), 46.0],
		"zvirata": [Vector3(-2.6, 4.6, 5.4), Vector3(-4.7, 3.6, 2.2), 40.0],
		"dalka": [Vector3(9, 10, 16), Vector3(70, 7, 8), 40.0],
	}
	var v: Array = views.get(view, views.celek)
	var cam := Camera3D.new()
	cam.position = v[0]
	add_child(cam)
	cam.look_at(v[1])
	cam.fov = v[2]
	cam.current = true
	if view == "zvirata": # sova a veverka zblízka
		await get_tree().create_timer(0.3).timeout
		var target: Node3D = extras.life.owl if s.phase == "night" else extras.life.squirrel
		var out := target.global_basis.z
		cam.position = target.global_position + out * 0.9 + Vector3(0.25, 0.12, 0.0)
		cam.look_at(target.global_position)

## Koryto potoka a náhradní stojan u kola (kolo samo kreslí jiný díl hry).
func _creek() -> void:
	var water := StandardMaterial3D.new()
	water.albedo_color = Color(0.05, 0.075, 0.07)
	water.roughness = 0.08
	water.metallic = 0.3
	for i in WorldMap.CREEK.size() - 1:
		var a := WorldMap.CREEK[i]
		var c := WorldMap.CREEK[i + 1]
		var q := PlaneMesh.new()
		q.size = Vector2(1.5, a.distance_to(c) + 0.4)
		var mi := MeshInstance3D.new()
		mi.mesh = q
		mi.material_override = water
		var m := (a + c) * 0.5
		mi.position = Vector3(m.x, 0.012 + i * 0.001, m.y)
		mi.rotation.y = atan2(c.x - a.x, c.y - a.y)
		add_child(mi)
	var at := Energy.wheel_pos()
	var b := StavbyMesh.new(8)
	for x: float in [-0.22, 0.22]:
		b.beam("wood_dark", at + Vector3(x, 0, 0), at + Vector3(0, 0.9, 0), 0.07, 0.07, b.tint(0.2))
	b.block("wood", at + Vector3(0, 0.75, 0), Vector3(0.3, 0.2, 0.24), b.tint(0.3))
	b.commit(self)

## Kmeny v pozadí, ať scéna nekončí holou plochou.
func _backdrop() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 4
	var b := StavbyMesh.new(4)
	var n := 0
	while n < 60:
		var p := Vector2(rng.randf_range(-36, 40), rng.randf_range(-40, 12))
		if Rect2(-17, -17, 34, 34).has_point(p):
			continue
		var r := rng.randf_range(0.18, 0.4)
		b.tube("bark", PackedVector3Array([Vector3(p.x, 0, p.y), Vector3(p.x, 0.8, p.y), Vector3(p.x + rng.randf_range(-0.2, 0.2), 14, p.y)]), r * 1.3, r * 0.6, 12, b.tint(0.35), false)
		n += 1
	b.commit(self)
