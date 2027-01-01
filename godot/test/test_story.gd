extends GutTest
## Karty K31–K34: finále, přístav a kapitoly 7–9.

var dialogs: Array[Dictionary] = []
var screens: Array[String] = []

func before_each() -> void:
	dialogs.clear()
	screens.clear()
	Hra.dialog.connect(_on_dialog)
	Hra.screen_requested.connect(_on_screen)

func after_each() -> void:
	Hra.dialog.disconnect(_on_dialog)
	Hra.screen_requested.disconnect(_on_screen)

func _on_dialog(d: Dictionary) -> void:
	dialogs.append(d)

func _on_screen(key: String) -> void:
	assert_true(key.begins_with("obraz:"))
	screens.append(key.trim_prefix("obraz:"))

# ---------------------------------------------------------------- pomůcky

func _person(s: GameState, id: String, role := "") -> Dictionary:
	var p := People.make(id, Vector3(-2, 3.2, -1.5), "p1")
	p.merge({"state": "here", "ate": s.day, "mood": 50.0, "role": role, "joined": 1}, true)
	s.people.append(p)
	return p

func _base() -> GameState:
	var s := GameState.fresh()
	s.day = 6
	s.flags["kolo"] = true
	s.flags["kulna"] = true
	_person(s, "marta")
	return s

func _feed(s: GameState) -> void:
	for p in s.people:
		p.ate = s.day
	s.player.food = 90.0

## Nové ráno jen pro příběh; fed = včera se všichni najedli.
func _morning(s: GameState, fed := true) -> Array[String]:
	if fed:
		_feed(s)
	s.day += 1
	s.clock = 0.0
	s.phase = "day"
	var report: Array[String] = []
	Story.morning(s, report)
	return report

func _at(s: GameState, deck: String, pos: Vector3) -> void:
	s.player.deck = deck
	s.player.pos = pos

func _act(s: GameState, id: String) -> GameAction:
	for a in Story.actions(s):
		if a.id == id:
			return a
	return null

func _do(s: GameState, id: String) -> bool:
	var a := _act(s, id)
	assert_not_null(a, "chybí akce " + id)
	if a == null:
		return false
	assert_eq(a.reason, "", id)
	if not a.ok():
		return false
	a.run.call(s)
	return true

func _pick(label: String) -> void:
	assert_false(dialogs.is_empty(), "není dialog")
	var d: Dictionary = dialogs.back()
	for o: Dictionary in d.options:
		if (o.label as String).begins_with(label):
			assert_eq(o.reason, "", label)
			o.run.call()
			return
	fail_test("volba „%s“ chybí" % label)

func _item(s: GameState, type: String, cell: Vector2i) -> Dictionary:
	var it := {"id": s.new_id("i"), "type": type, "cell": cell, "rot": 0, "built": true, "data": Furniture.default_data(type)}
	s.decks[0].items.append(it)
	return it

## Lampy napojené na kolo a baterie s daným nábojem.
func _power(s: GameState, lamps: int, charge: float) -> void:
	var from := "kolo"
	for i in lamps:
		var l := _item(s, "lamp", Vector2i(i, 4))
		s.wires.append({"a": from, "b": l.id, "len": 1})
		from = l.id
	var b := _item(s, "battery", Vector2i(5, 4))
	b.data.charge = charge
	s.wires.append({"a": from, "b": b.id, "len": 1})
	Energy.tick(s, 0.1)
	b.data.charge = charge

func _reload(s: GameState) -> GameState:
	var copy := GameState.from_dict(bytes_to_var(var_to_bytes(s.to_dict())))
	assert_eq(copy.story, s.story)
	return copy

func _finished() -> GameState:
	var s := _base()
	StoryBeacon.state(s).merge({"stage": 4, "done_day": 6}, true)
	return s

# ---------------------------------------------------------------- finále

func test_zamceno_pred_kulnou() -> void:
	var s := _base()
	s.flags.erase("kulna")
	_at(s, "", Story.ground(WorldMap.SITES.kulna))
	assert_null(_act(s, "story_plan"))
	assert_true(Story.goal(s).is_empty())
	assert_true(Story.forecast(s, 7).is_empty())

func test_oba_epilogy_a_hra_pokracuje() -> void:
	var s := _base()
	assert_eq(Story.goal(s).order, 120)
	_at(s, "", Story.ground(WorldMap.SITES.kulna))
	_do(s, "story_plan")
	_at(s, "p1", StoryBeacon.mast_pos(s))
	assert_ne(_act(s, "story_mast").reason, "")
	for k: String in {"prkna": 8, "klady": 4, "hrebiky": 6, "soucastky": 2, "plachty": 1}:
		s.add(k, {"prkna": 8, "klady": 4, "hrebiky": 6, "soucastky": 2, "plachty": 1}[k])
	_do(s, "story_mast")
	assert_ne(_act(s, "story_reflector").reason, "", "bez lampy to nejde")
	_power(s, 1, 100.0)
	_at(s, "p1", StoryBeacon.mast_pos(s))
	_do(s, "story_reflector")
	_morning(s)
	s = _reload(s)
	_morning(s, false) # hlad řadu přeruší
	assert_eq(int(StoryBeacon.state(s).calm), 0)
	_morning(s)
	_morning(s)
	assert_eq(int(StoryBeacon.state(s).stage), 4)
	_at(s, "p1", StoryBeacon.mast_pos(s))
	_do(s, "story_light")
	assert_almost_eq(StoryBeacon.charge(s), 10.0, 0.01)
	_morning(s, false)
	assert_false(StoryBeacon.done(s), "hladová noc, zkusit znovu")
	StoryBeacon.batteries(s)[0].charge = 95.0
	_do(s, "story_light")
	s = _reload(s)
	var report := _morning(s)
	assert_true(StoryBeacon.done(s))
	assert_has(screens, "svetlo")
	assert_string_contains(" ".join(report), "Je nás pět")
	# přístav
	for id in ["jirka", "vera", "ota"]:
		_person(s, id)
	for i in [1, 2]:
		var l := _item(s, "lamp", Vector2i(i, 5))
		s.wires.append({"a": "kolo", "b": l.id, "len": 1})
	Energy.tick(s, 0.1)
	_morning(s)
	assert_eq(int(StoryBeacon.state(s).haven_calm), 0, "jen 5 lidí")
	_person(s, "tomas")
	_morning(s)
	_morning(s)
	s = _reload(s)
	assert_false(screens.has("pristav"))
	_morning(s)
	assert_has(screens, "pristav")
	_morning(s)
	assert_eq(screens.count("pristav"), 1)
	for key in ["svetlo", "pristav", "libor", "libor_kaja", "cisla", "cisla_lenka", "treti_hlas", "treti_hlas_lenka", "sklad_rekl", "sklad_mlcel"]:
		assert_false(StoryTexts.scene(key).is_empty(), key)

# ---------------------------------------------------------------- kapitola 7

func _chapter7(s: GameState, pact: String) -> GameState:
	_at(s, "p1", StoryRadio.pos(s))
	assert_ne(_act(s, "story_radio").reason, "")
	s.add("soucastky", 3)
	s.add("prkna", 2)
	s.add("kabel", 5)
	_do(s, "story_radio")
	s = _reload(s)
	_do(s, "story_call")
	_at(s, "", StoryRadio.DROP)
	assert_ne(_act(s, "story_parcel").reason, "")
	s.add("brambory", 6)
	s.add("plachty", 1)
	_do(s, "story_parcel")
	s = _reload(s)
	_at(s, "p1", StoryRadio.pos(s))
	assert_null(_act(s, "story_call"), "dohoda až druhý den")
	_morning(s)
	s.add("prkna", 10)
	s.add("brambory", 4)
	_do(s, "story_call")
	_pick(pact)
	return s

func test_obe_dohody_a_dar_se_nehromadi() -> void:
	for pact: Array in [["Nářadí", "soucastky", 2, "hrebiky", 3], ["Jídlo", "konzervy", 2, "osivo", 1]]:
		var s := _chapter7(_finished(), pact[0])
		assert_eq(int(StoryRadio.state(s).stage), 4)
		for i in 9:
			_morning(s)
		assert_true(StoryRadio.state(s).pending)
		s = _reload(s)
		s.bag.clear()
		_at(s, "", StoryRadio.DROP)
		_do(s, "story_gift")
		assert_eq(s.count(pact[1]), pact[2])
		assert_eq(s.count(pact[3]), pact[4])
		assert_null(_act(s, "story_gift"), "nic dalšího nečeká")
		_morning(s)
		_morning(s)
		assert_false(StoryRadio.state(s).pending)
		_morning(s)
		assert_true(StoryRadio.state(s).pending)

# ---------------------------------------------------------------- kapitola 8

## Tři plošiny s různými stromy ve výšce y.
func _decks(s: GameState, y: float) -> void:
	for i in [1, 2, 3]:
		var t := WorldMap.tree("t%d" % i)
		s.decks.append({"id": "p%d" % (i + 1), "tree": t.id, "trees": [t.id], "y": y, "rect": Rect2((t.pos as Vector2) - Vector2(1, 1), Vector2(2, 2)), "braces": [], "link": {"kind": "ladder", "from": "ground", "a": Vector3((t.pos as Vector2).x, 0, (t.pos as Vector2).y + 1.6), "b": Vector3((t.pos as Vector2).x, y, (t.pos as Vector2).y + 1.0)}, "roof": false, "built": true, "items": []})

func _antenna(s: GameState, tree: String, deck: String) -> void:
	for m in StoryVoice.mounts(s):
		if m.tree == tree and m.deck == deck:
			_at(s, deck, m.pos)
			s.add("soucastky", 1)
			s.add("prkna", 2)
			s.add("hrebiky", 2)
			_do(s, "story_antenna")
			return
	fail_test("není kam: " + tree)

func _voice_state() -> GameState:
	var s := _finished()
	StoryRadio.state(s).merge({"stage": 4, "pact": "tools", "pact_day": s.day, "gift_day": s.day}, true)
	_morning(s)
	_morning(s)
	return s

func test_tri_vysoke_anteny_a_volba_zdroje() -> void:
	var s := _voice_state()
	assert_true(StoryVoice.broadcast(s, s.day))
	s.phase = "night"
	for i in 5:
		Story.tick(s, 0.5)
	assert_eq(int(s.flags.cisla_noc), s.day)
	var report := _morning(s)
	assert_string_contains(" ".join(report), "12, 7, 31, 4")
	assert_eq(float(s.people[0].mood), 46.0)
	_morning(s)
	assert_eq(float(s.people[0].mood), 50.0)
	_at(s, "p1", StoryRadio.pos(s))
	StoryRadio.state(s)["pos"] = s.player.pos
	_do(s, "story_numbers")
	assert_has(screens, "cisla")
	_decks(s, 6.8)
	_antenna(s, "t1", "p2")
	s = _reload(s)
	_antenna(s, "t2", "p3")
	_antenna(s, "t3", "p4")
	assert_eq(StoryVoice.clues(s), 3)
	assert_eq(Story.props(s).filter(func(p: Dictionary) -> bool: return p.kind == "antena").size(), 3)
	_at(s, "p1", StoryRadio.pos(s))
	_do(s, "story_focus")
	_pick("Starý vysílač")
	assert_true(Story.forecast(s, 7).is_empty())
	assert_ne(_act(s, "story_focus").reason, "", "další pokus zítra")
	_person(s, "tomas")
	assert_eq(_act(s, "story_focus").reason, "", "s Tomášem hned")
	s.people.pop_back()
	_morning(s)
	_do(s, "story_focus")
	_pick("Výzkumný ústav")
	assert_eq(int(StoryVoice.state(s).stage), 3)
	assert_eq(Story.forecast(s, 10), {"rain": true, "raid": true})
	assert_eq(Story.forecast(s, 11), {"rain": false, "raid": false})
	assert_has(screens, "treti_hlas")

func test_anteny_ze_zeme_a_presun_vys() -> void:
	var s := _voice_state()
	StoryVoice.state(s).stage = 2
	for id in ["t1", "t2", "t3"]:
		_antenna(s, id, "")
	assert_eq(StoryVoice.clues(s), 1)
	_decks(s, 3.2)
	for m in StoryVoice.mounts(s):
		if m.deck == "p2":
			_at(s, "p2", m.pos)
	_do(s, "story_raise")
	assert_eq(StoryVoice.power(s), 4)
	_do(s, "story_unmount")
	assert_eq(StoryVoice.state(s).antennas.size(), 2)
	assert_eq(s.count("soucastky"), 1)

# ---------------------------------------------------------------- kapitola 9

func _depot_state() -> GameState:
	var s := _finished()
	StoryRadio.state(s).merge({"stage": 4, "pact": "food", "pact_day": 1, "gift_day": s.day}, true)
	StoryVoice.state(s).merge({"stage": 3, "start": 2, "done_day": s.day}, true)
	_person(s, "jirka")
	_person(s, "ota", "hlidka")
	_morning(s)
	_morning(s)
	return s

## Celá kapitola s danými volbami; špatné dveře jako první pokus.
func _run_depot(gear: String, gate: String, first_door: String, secret: String) -> void:
	var tag := "%s/%s/%s/%s" % [gear, gate, first_door, secret]
	var s := _depot_state()
	var ill := StoryDepot.patient(s)
	assert_eq(ill, "jirka", tag)
	assert_eq(float(s.person(ill).mood), 40.0, tag)
	s.add("klady", 2)
	s.add("konzervy", 2)
	s.player.food = 90.0
	var labels := {"food": "Jídlo", "light": "Světlo", "bag": "Prázdný batoh", "key": "Boční", "around": "Po rampě", "squeeze": "Protáhnout"}
	for attempt in 2:
		_at(s, "", StoryDepot.ROAD)
		_do(s, "story_road")
		_pick(labels[gear])
		s = _reload(s)
		_do(s, "story_road")
		_pick(labels[gate])
		var door: String = first_door if attempt == 0 else "cellar"
		_pick(StoryDepot.DOORS[door])
		if door == "cellar":
			break
		if gear == "light":
			_pick(StoryDepot.DOORS["cellar"])
			break
		assert_true(StoryDepot.state(s).trip.is_empty(), tag)
		assert_ne(_act(s, "story_road").reason, "", tag)
		_morning(s)
		s.add("konzervy", 1)
	_pick("Říct" if secret == "told" else "Mlčet")
	assert_eq(int(StoryDepot.state(s).stage), 2, tag)
	assert_eq(s.count("leky"), 3 if gear == "bag" else 1, tag)
	assert_gt(float(s.player.health), 0.0, tag)
	assert_lte(s.clock, s.day_length(), tag)
	assert_eq(Story.defense_bonus(s), 1 if secret == "silent" else 0, tag)
	_at(s, "p1", s.person(ill).pos)
	_do(s, "story_treat")
	assert_eq(Story.sick(s).size(), 0, tag)
	s.add("prkna", 6)
	s.add("hrebiky", 4)
	s.add("plachty", 1)
	_at(s, "p1", StoryDepot.infirmary_pos(s))
	_do(s, "story_infirmary")
	assert_true(s.flags.get("osetrovna", false), tag)
	assert_eq(s.people.size(), 3, tag)

func test_vsechny_volby_ve_skladu() -> void:
	for gear in ["food", "light", "bag"]:
		for gate in ["key", "around", "squeeze"]:
			for door in ["office", "cellar", "loft"]:
				for secret in ["told", "silent"]:
					_run_depot(gear, gate, door, secret)
					dialogs.clear()

func test_pravda_a_nachlazeni() -> void:
	for secret in ["told", "silent"]:
		var s := _depot_state()
		var q := StoryDepot.state(s)
		q.merge({"stage": 2, "truth": secret, "truth_day": s.day}, true)
		s.add("leky", 1)
		StoryDepot.treat(s)
		for i in 6:
			_morning(s)
		assert_eq(float(s.person("marta").mood), 62.0 if secret == "told" else 40.0, secret)
		for i in 2:
			_morning(s)
		assert_eq(Story.sick(s).size(), 1, "po 8 dnech rýma")
		var id := Story.sick(s)[0]
		s = _reload(s)
		assert_eq(StoryDepot.cold_days(s), 3)
		for i in 2:
			_morning(s)
		assert_eq(Story.sick(s), [id] as Array[String])
		_morning(s)
		assert_eq(Story.sick(s).size(), 0)
		StoryDepot.state(s).stage = 4
		assert_eq(StoryDepot.cold_days(s), 1)
		_person(s, "hruby")
		StoryDepot.state(s).stage = 3
		assert_eq(StoryDepot.cold_days(s), 2)

func test_pozde_a_hlad() -> void:
	var s := _depot_state()
	_at(s, "", StoryDepot.ROAD)
	s.clock = s.day_length() * 0.5
	assert_ne(_act(s, "story_road").reason, "")
	s.clock = 0.0
	s.player.food = 20.0
	assert_ne(_act(s, "story_road").reason, "")

func test_rano_pres_den() -> void:
	var s := _base()
	s.phase = "sleep"
	StoryBeacon.state(s).stage = 3
	_feed(s)
	Day.sleep_done(s)
	assert_eq(int(StoryBeacon.state(s).calm), 1, "Hra volá příběh v rámci rána")
