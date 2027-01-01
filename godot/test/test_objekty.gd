extends GutTest
## Objekty: příběhové stavby, kabely, obrana a obchodník odpovídají stavu a opakované změny nepřidávají uzly.

const Demo := preload("res://scenes/demo/objekty.gd")
const KINDS: Array[String] = ["stozar", "reflektor", "radio", "antena", "balik", "osetrovna", "svetlo_v_dalce"]

var view: ExtrasView

func after_each() -> void:
	Hra.s = null
	Hra.running = false

func _view(s: GameState) -> ExtrasView:
	Hra.start(s)
	Hra.running = false
	view = ExtrasView.new()
	add_child_autofree(view)
	return view

func _count(n: Node) -> int:
	var sum := 1
	for c in n.get_children():
		sum += _count(c)
	return sum

## Počet vrcholů všech pevných sítí pod uzlem: otisk vzhledu.
func _verts(n: Node) -> int:
	var sum := 0
	if n is MeshInstance3D and (n as MeshInstance3D).mesh is ArrayMesh:
		var m: ArrayMesh = (n as MeshInstance3D).mesh
		for i in m.get_surface_count():
			sum += m.surface_get_array_len(i)
	for c in n.get_children():
		sum += _verts(c)
	return sum

func test_kazdy_druh_prib_stavby_vznikne() -> void:
	var s := Demo.state()
	s.phase = "night"
	var v := _view(s)
	var seen := {}
	for p in Story.props(s):
		seen[p.kind] = true
	assert_eq_deep(seen.keys().filter(func(k: String) -> bool: return KINDS.has(k)).size(), KINDS.size())
	for kind in KINDS:
		var n := v.slot("prop:%s:0" % kind)
		assert_not_null(n, kind)
		if n:
			assert_gt(_count(n), 1, kind + " má nějaký vzhled")
	assert_eq(v.keys("prop:antena").size(), 3)

func test_cizi_svetlo_jen_v_noci() -> void:
	var s := Demo.state()
	var v := _view(s)
	assert_null(v.slot("prop:svetlo_v_dalce:0").get_node_or_null("Glow"), "ve dne nesvítí")
	s.phase = "night"
	v.sync()
	assert_not_null(v.slot("prop:svetlo_v_dalce:0").get_node_or_null("Glow"))

func test_poskozeni_obrany_meni_vzhled() -> void:
	var s := Demo.state()
	var v := _view(s)
	for key: String in Defense.PARTS:
		var looks := {}
		for points in range(int(Defense.PARTS[key].points), -1, -1):
			s.defense[key] = points
			v.sync()
			var n := v.slot("def:" + key)
			assert_eq(int(n.get_meta("points")), points)
			assert_eq(n.position, Defense.spot(s, key))
			var aabb := AABB()
			for c in n.get_children():
				aabb = aabb.merge((c as MeshInstance3D).mesh.get_aabb())
			looks[var_to_str([_verts(n), aabb])] = true
		assert_eq(looks.size(), int(Defense.PARTS[key].points) + 1, key + ": každý stav vypadá jinak")

func test_vytyceni_az_od_dne_5() -> void:
	var s := GameState.fresh()
	s.day = 4
	var v := _view(s)
	assert_eq(v.keys("def:").size(), 0)
	s.day = 5
	v.sync()
	assert_eq(v.keys("def:").size(), 3)
	assert_eq(int(v.slot("def:kuly").get_meta("points")), -1)

func test_obchodnik_jen_kdyz_tu_je() -> void:
	var s := GameState.fresh()
	s.day = Trader.FIRST_DAY
	var v := _view(s)
	assert_not_null(v.slot("trader"))
	s.phase = "night"
	v.sync()
	assert_null(v.slot("trader"))

func test_kabely_odpovidaji_stavu() -> void:
	var s := Demo.state()
	var v := _view(s)
	assert_eq(v.keys("wire:").size(), s.wires.size())
	for w in s.wires:
		var n := v.slot("wire:%s|%s" % [w.a, w.b])
		assert_not_null(n)
		assert_eq(n.get_meta("ends"), [Energy.anchor(s, w.a), Energy.anchor(s, w.b)])
		assert_true(n.get_meta("live"), "kolo dodává proud")
	var gone: Dictionary = s.wires[0]
	Energy.disconnect_wire(s, gone.a, gone.b)
	assert_eq(v.keys("wire:").size(), s.wires.size())
	assert_null(v.slot("wire:%s|%s" % [gone.a, gone.b]))

func test_opakovane_zmeny_nepridavaji_uzly() -> void:
	var s := Demo.state()
	var v := _view(s)
	var before := _count(v)
	var radio := v.slot("prop:radio:0")
	for i in 6:
		s.phase = "night" if i % 2 == 0 else "day"
		s.defense.kuly = i % 4
		v.sync()
		Hra.decks_changed.emit()
	s.phase = "day"
	s.defense.kuly = 3
	v.sync()
	await wait_process_frames(2)
	assert_eq(_count(v), before)
	v.sync()
	assert_eq(v.slot("prop:radio:0"), radio, "nezměněná věc se nepřestavuje")
	Hra.state_loaded.emit()
	await wait_process_frames(2)
	assert_eq(_count(v), before)

func test_mury_jen_kolem_svetel() -> void:
	var s := GameState.fresh()
	s.day = 2
	var v := _view(s)
	assert_eq(v.life.moths.multimesh.instance_count, 0)
	s.decks[0].items.append({"id": "i9", "type": "torch", "cell": Vector2i(5, 5), "rot": 0, "built": true, "data": {"fuel": 1.0}})
	v.sync()
	assert_eq(v.life.moths.multimesh.instance_count, ExtrasLife.MOTHS_PER_LIGHT)
