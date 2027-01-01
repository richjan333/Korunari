extends GutTest

## Dílna s kolem a kusy na zadaných buňkách (přímo do stavu, o umístění tu nejde).
func _state() -> GameState:
	var s := GameState.fresh()
	s.flags["kolo"] = true
	s.add("kabel", 200)
	return s

func _put(s: GameState, type: String, cell: Vector2i) -> String:
	var id := s.new_id("i")
	s.decks[0].items.append({"id": id, "type": type, "cell": cell, "rot": 0, "built": true, "data": Furniture.default_data(type)})
	return id

func _run(s: GameState, seconds: float, dt: float) -> void:
	for i in roundi(seconds / dt):
		s.time += dt
		Energy.tick(s, dt)

func test_stavba_kola() -> void:
	var s := GameState.fresh()
	s.player.pos = Energy.wheel_pos()
	var a := Energy.actions(s)[0]
	assert_false(a.ok())
	assert_eq(a.duration, 2.4)
	s.add("dynamo", 1)
	assert_eq(Energy.goal(s).order, 112)
	s.add("prkna", 4)
	s.add("hrebiky", 3)
	assert_false(Energy.unlocked(s))
	Energy.actions(s)[0].run.call(s)
	assert_true(Energy.unlocked(s))
	assert_eq(s.count("prkna") + s.count("hrebiky") + s.count("dynamo"), 0)
	assert_eq(Energy.actions(s).size(), 0)

func test_kolo_utahne_tri_lampy_se_ctvrtou_75() -> void:
	var s := _state()
	var lamps: Array[String] = []
	var from := "kolo"
	for i in 3:
		lamps.append(_put(s, "lamp", Vector2i(i, 3)))
		assert_eq(Energy.connect_wire(s, from, lamps[i]), "")
		from = lamps[i]
	_run(s, 1.0, 1.0 / 60.0)
	for id in lamps:
		assert_eq(s.flags["lamp:" + id], 1.0)
	lamps.append(_put(s, "lamp", Vector2i(3, 3)))
	assert_eq(Energy.connect_wire(s, from, lamps[3]), "")
	_run(s, 1.0, 1.0 / 60.0)
	for id in lamps:
		assert_almost_eq(float(s.flags["lamp:" + id]), 0.75, 0.0001)
	var isl := Energy.islands(s)
	assert_eq(isl.size(), 1)
	assert_eq([isl[0].supply, isl[0].demand, isl[0].level], [3.0, 4.0, 0.75])

func test_kabely() -> void:
	var s := _state()
	var lamp := _put(s, "lamp", Vector2i(0, 3))
	var solar := _put(s, "solar", Vector2i(2, 3))
	var length := Energy.wire_length(s, "kolo", lamp)
	assert_eq(length, ceili(Energy.anchor(s, "kolo").distance_to(Energy.anchor(s, lamp)) * 1.06 - 0.0001))
	assert_eq(Energy.why_not_wire(s, "kolo", solar), "Dva zdroje nelze spojit přímo.")
	assert_ne(Energy.why_not_wire(s, lamp, lamp), "")
	assert_eq(Energy.connect_wire(s, "kolo", lamp), "")
	assert_eq(s.count("kabel"), 200 - length)
	assert_eq(Energy.why_not_wire(s, lamp, "kolo"), "Už jsou propojené.")
	Energy.disconnect_wire(s, lamp, "kolo")
	assert_eq(s.count("kabel"), 200)
	assert_eq(s.wires.size(), 0)
	s.bag.kabel = 0
	assert_string_contains(Energy.why_not_wire(s, "kolo", lamp), "Chybí")
	s.flags.erase("kolo")
	assert_ne(Energy.why_not_wire(s, solar, lamp), "")

func test_oddelene_ostrovy_solar_a_turbina() -> void:
	var s := _state()
	var a := _put(s, "lamp", Vector2i(0, 3))
	var b := _put(s, "lamp", Vector2i(1, 3))
	var solar := _put(s, "solar", Vector2i(2, 3))
	Energy.connect_wire(s, "kolo", a)
	Energy.connect_wire(s, solar, b)
	assert_eq(Energy.islands(s).size(), 2)
	_run(s, 0.5, 1.0 / 60.0)
	assert_eq([s.flags["lamp:" + a], s.flags["lamp:" + b]], [1.0, 1.0])
	s.phase = "night"
	_run(s, 0.5, 1.0 / 60.0)
	assert_eq([s.flags["lamp:" + a], s.flags["lamp:" + b]], [1.0, 0.0])
	s.phase = "day"
	s.rain = 1.0
	assert_eq(Energy.production(s, {"type": "solar"}), 1.0)
	s.time = 0.0
	assert_eq(Energy.production(s, {"type": "turbine"}), 1.0, "den 2, čas 0: index 6 v řadě")
	s.time = 60.0
	assert_eq(Energy.production(s, {"type": "turbine"}), 2.0)
	s.time = 120.0
	assert_eq(Energy.production(s, {"type": "turbine"}), 0.0, "po deseti půlminutách se řada opakuje")

func test_baterie_nezavisi_na_dt() -> void:
	var out: Array = []
	for dt: float in [1.0 / 30.0, 1.0 / 120.0]:
		var s := _state()
		var bat := _put(s, "battery", Vector2i(0, 3))
		var lamp := _put(s, "lamp", Vector2i(1, 3))
		Energy.connect_wire(s, "kolo", bat)
		Energy.connect_wire(s, bat, lamp)
		var data: Dictionary = s.find_item(bat).item.data
		_run(s, 30.0, dt) # přebytek 2 W, limit 2/s
		assert_almost_eq(float(data.charge), 60.0, 0.01)
		_run(s, 60.0, dt)
		assert_almost_eq(float(data.charge), 120.0, 0.01, "kapacita")
		var solar := _put(s, "solar", Vector2i(2, 3))
		assert_eq(Energy.connect_wire(s, solar, bat), "")
		s.flags.erase("kolo") # zbývá solár, v noci nic: jede baterie
		s.phase = "night"
		_run(s, 100.0, dt)
		assert_almost_eq(float(data.charge), 20.0, 0.01)
		assert_eq(s.flags["lamp:" + lamp], 1.0)
		_run(s, 30.0, dt)
		assert_eq(s.flags["lamp:" + lamp], 0.0)
		out.append(data.charge)
	assert_almost_eq(float(out[0]), float(out[1]), 0.01)

func test_vybijeni_nejvys_dve_za_sekundu() -> void:
	var s := _state()
	s.flags.erase("kolo")
	var bat := _put(s, "battery", Vector2i(0, 3))
	var data: Dictionary = s.find_item(bat).item.data
	data.charge = 100.0
	var lamps: Array[String] = []
	for i in 4:
		lamps.append(_put(s, "lamp", Vector2i(i, 2)))
		s.wires.append({"a": bat, "b": lamps[i], "len": 1})
	_run(s, 10.0, 1.0 / 60.0)
	assert_almost_eq(float(data.charge), 80.0, 0.01)
	assert_almost_eq(float(s.flags["lamp:" + lamps[0]]), 0.5, 0.0001)
