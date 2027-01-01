extends GutTest
## Poznatky z prvního ručního hraní: pevná auta, alternátor v dodávce, víc dílen, Marta čelem k hráči.

var s: GameState
var second := ""

func before_each() -> void:
	s = GameState.fresh()
	s.day = 4
	Hra.start(s)
	Hra.running = false
	second = ""

func after_each() -> void:
	Hra._offers.clear()
	Hra.cancel_action()
	Hra.running = false
	Hra.s = null

func _second_deck() -> String:
	var r := Decks.propose(s, {"tree": "t1", "y": 3.2, "size": Vector2(3, 3), "anchor": "center", "side": 0, "from": "p1", "kind": ""})
	assert_true(r.ok, str(r.get("reason", "")))
	return Decks.build(s, r.deck)

func _put(deck: String, type: String) -> String:
	var spot := Furniture.free_spot(s, deck, type)
	assert_false(spot.is_empty(), type)
	return Furniture.place(s, deck, type, spot.cell, spot.rot)

func _stand_by(id: String) -> void:
	var f := s.find_item(id)
	s.player.deck = f.deck.id
	s.player.pos = Furniture.stand_point(s, f.deck.id, id)

func _labels() -> Array:
	return Hra.collect_actions().map(func(a: GameAction) -> String: return a.id)

func test_autem_se_neda_projit_z_zadne_strany() -> void:
	for id: String in WorldMap.SOLIDS:
		var c: Vector2 = WorldMap.SITES[id]
		assert_false(Nav.can_stand(s, "", c), id)
		for i in 24:
			var dir := Vector2.from_angle(TAU * i / 24.0)
			var from := Nav._free_point(s, "", c - dir * 4.5)
			var pos := Vector3(from.x, 0, from.y)
			var aim := (c - from).normalized()
			for n in 260:
				pos = Nav.move(s, "", pos, aim * 0.04).pos
				var p := Vector2(pos.x, pos.z)
				if WorldMap.site_distance(id, p) < 0.1:
					fail_test("%s: hráč vešel dovnitř na %s" % [id, p])
					return
	pass_test("všechny vraky drží")

func test_k_vraku_se_da_dojit_a_sahnout() -> void:
	for id: String in WorldMap.SOLIDS:
		var c: Vector2 = WorldMap.SITES[id]
		var p := Nav._free_point(s, "", c)
		assert_lte(WorldMap.site_distance(id, p), Balance.REACH, id)
		var path := Nav.find_path(s, "", Vector3(0, 0, 3), "", Vector3(p.x, 0, p.y))
		assert_false(path.is_empty(), id)

func test_alternator_je_v_dodavce_a_kolo_az_po_stavbe() -> void:
	assert_false(WorldMap.SITES.has("dynamo"))
	var c: Vector2 = WorldMap.SITES.dodavka
	var p := Nav._free_point(s, "", c)
	s.player.deck = ""
	s.player.pos = Vector3(p.x, 0, p.y)
	s.day = 3
	assert_false(_labels().has("site:dynamo"))
	s.day = 4
	assert_true(_labels().has("site:dynamo"))
	assert_true(Gather.collect(s, "dynamo"))
	assert_eq(s.count("dynamo"), 1)
	assert_eq(Energy.goal(s).at, Energy.wheel_pos())
	assert_false(load("res://scripts/world/sites_view.gd").shown(s, "kolo"))

func test_ohniste_na_jine_plosine() -> void:
	s.flags.erase("ohniste")
	second = _second_deck()
	s.player.deck = second
	s.player.pos = Nav.mouth_point(s, second, s.deck(second).link.b)
	s.add("kameny", 1)
	s.add("klady", 1)
	assert_true(_labels().has("hearth"))
	Fire.build_hearth(s)
	assert_eq(s.items_of("fire")[0].deck.id, second)

func test_zbourany_kozlik_vrati_drevo_a_postavi_se_jinde() -> void:
	second = _second_deck()
	var id := _put("p1", "saw")
	s.find_item(id).item.data.merge({"logs": 3, "planks": 2})
	assert_eq(Furniture.remove(s, id), "")
	assert_eq([s.count("klady"), s.count("prkna")], [3, 2])
	assert_eq(int(s.stock.saw), 1)
	assert_eq(EditorLib.deck_name(s, "p1"), "dílna")
	_put(second, "saw")
	assert_eq(EditorLib.deck_name(s, second), "dílna")
	assert_eq(EditorLib.deck_name(s, "p1"), "plošina 1")

func test_marta_reze_na_kozliku_kde_jsou_klady() -> void:
	second = _second_deck()
	var a := _put("p1", "saw")
	var b := _put(second, "saw")
	assert_eq(EditorLib.deck_name(s, second), "dílna 2")
	s.flags["saw_built"] = true
	s.flags["beds_done"] = true
	var p := People.make("marta", Nav.mouth_point(s, "p1", s.deck("p1").link.b), "p1")
	p.state = "here"
	s.people.append(p)
	s.add("klady", 2)
	_stand_by(b)
	assert_true(_labels().has("marta_logs"))
	Marta.give_logs(s, b)
	assert_eq(int(s.find_item(b).item.data.logs), 2)
	assert_eq(int(s.find_item(a).item.data.get("logs", 0)), 0)
	var sawed := false
	for i in 1200:
		Hra.step(1.0 / 30.0)
		if p.pose == "saw" and p.deck == second:
			sawed = true
			# dívá se kolmo přes kládu
			var f := s.find_item(b)
			var along := Vector3(1, 0, 0) if int(f.item.rot) % 2 == 0 else Vector3(0, 0, 1)
			assert_almost_eq(Vector3(sin(p.yaw), 0, cos(p.yaw)).dot(along), 0.0, 0.01)
			break
	assert_true(sawed, "Marta došla na druhou dílnu a řeže")

func test_cekajici_marta_se_diva_na_hrace() -> void:
	var p := People.make("marta", People.ladder_foot(s), "")
	p.state = "waiting"
	s.people.append(p)
	for at: Vector3 in [Vector3(2, 0, 3), Vector3(-4, 0, 2)]:
		s.player.deck = ""
		s.player.pos = at
		Marta.tick(s, 0.1)
		var to := (at - (p.pos as Vector3)).normalized()
		assert_gt(Vector3(sin(p.yaw), 0, cos(p.yaw)).dot(to), 0.95)

func test_pribehova_stavba_na_druhe_plosine() -> void:
	second = _second_deck()
	s.player.deck = second
	s.player.pos = Nav.mouth_point(s, second, s.deck(second).link.b)
	s.story["beacon"] = {"stage": 1, "calm": 0, "calm_day": 0, "lit_day": 0, "done_day": 0, "haven_calm": 0, "haven_day": 0, "haven_done": 0}
	for k: String in StoryBeacon.MAST_COST:
		s.add(k, StoryBeacon.MAST_COST[k])
	StoryBeacon.build_mast(s)
	assert_eq(int(s.story.beacon.stage), 2)
	assert_eq(Story.home(s, "beacon"), second)
	assert_eq(Story.boxes(s, second).size(), 1)
	assert_eq(Story.boxes(s, "p1").size(), 0)
	assert_true(Nav.can_stand(s, second, Vector2(s.player.pos.x, s.player.pos.z)), "stavba hráče nezavře")
	s.player.deck = "p1"
	assert_eq(Decks.why_not_remove(s, second), "Stojí na ní stavba z příběhu.")

func test_osadnik_leze_po_zebriku() -> void:
	var p := People.make("jirka", Vector3(0, 0, 3), "")
	p.state = "here"
	s.people.append(p)
	var climbed := false
	for i in 900:
		var r := People.walk_to(s, p, "p1", Day.deck_center(s.deck("p1")), 1.0 / 30.0)
		var c: Dictionary = p.get("climb", {})
		if not c.is_empty():
			climbed = true
			assert_eq(p.pose, "climb")
			assert_eq(c.a, s.deck("p1").link.a)
			assert_eq(c.b, s.deck("p1").link.b)
			break
		if r == "there":
			break
	assert_true(climbed)
