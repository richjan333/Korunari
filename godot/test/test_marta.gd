extends GutTest

const BRIDGE := {"tree": "t2", "y": 3.2, "size": Vector2(2.5, 2.5), "from": "p1"}

var s: GameState
var said: Array = []
var asked: Dictionary = {}

func before_each() -> void:
	s = GameState.fresh()
	s.day = 3
	s.player.deck = "p1"
	s.player.pos = Vector3(-1.5, 3.2, -1.0)
	said = []
	asked = {}
	watch_signals(Hra)
	Hra.start(s)
	Hra.running = false
	Hra.bubble.connect(_on_bubble)
	Hra.dialog.connect(_on_dialog)

func after_each() -> void:
	Hra.bubble.disconnect(_on_bubble)
	Hra.dialog.disconnect(_on_dialog)

func _on_bubble(who: String, text: String) -> void:
	said.append([who, text])

func _on_dialog(d: Dictionary) -> void:
	asked = d

func _run(seconds: float, dt := 1.0 / 30.0) -> void:
	for i in roundi(seconds / dt):
		Hra.step(dt)

## Kroky, dokud podmínka neplatí; vrací uplynulý čas, nebo -1.
func _until(cond: Callable, limit := 60.0, dt := 1.0 / 30.0) -> float:
	var t := 0.0
	while t < limit:
		if cond.call():
			return t
		Hra.step(dt)
		t += dt
	return -1.0

func _fire() -> void:
	var id := Furniture.place(s, "p1", "fire", Vector2i(0, 4), 0)
	s.find_item(id).item.data.fuel = 1.0

func _marta_state() -> String:
	return s.person("marta").get("state", "")

func _bring_marta() -> void:
	_fire()
	assert_ne(_until(func() -> bool: return _marta_state() == "waiting"), -1.0, "Marta má dojít k žebříku")
	Marta.let_up(s)

func test_bez_koure_neprijde() -> void:
	_run(5.0)
	assert_true(s.person("marta").is_empty())

func test_prijde_odlozena_se_vrati_dalsi_den() -> void:
	_fire()
	_run(0.5)
	assert_eq(_marta_state(), "coming")
	assert_ne(_until(func() -> bool: return _marta_state() == "waiting"), -1.0)
	assert_eq(said[-1][1], PeopleLines.MARTA_ARRIVE)
	s.player.deck = "p1"
	s.player.pos = s.deck("p1").link.b
	var talk: GameAction = Marta.actions(s)[0]
	assert_eq(talk.id, "marta_talk")
	talk.run.call(s)
	assert_eq(asked.options.size(), 2)
	asked.options[1].run.call()
	assert_eq(_marta_state(), "away")
	assert_ne(_until(func() -> bool: return _marta_state() == "left"), -1.0)
	_run(10.0)
	assert_eq(_marta_state(), "left", "tentýž den se nevrací")
	s.day += 1
	assert_ne(_until(func() -> bool: return _marta_state() == "waiting"), -1.0, "další den přijde")

func test_postavi_kozlik_zdarma_a_reze() -> void:
	_bring_marta()
	assert_ne(_until(func() -> bool: return not Marta.get_saw(s).is_empty()), -1.0)
	var saw := Marta.get_saw(s)
	assert_eq(s.count("klady"), 0)
	s.add("klady", 1)
	s.player.pos = GameState.item_center(saw.deck, saw.item)
	Marta.give_logs(s, Marta.get_saw(s).item.id)
	assert_eq(s.count("klady"), 0)
	assert_eq(int(saw.item.data.logs), 1)
	assert_ne(_until(func() -> bool: return s.person("marta").pose == "saw"), -1.0)
	var t := _until(func() -> bool: return int(saw.item.data.get("planks", 0)) == 2, 10.0)
	assert_almost_eq(t, 3.0, 0.1, "z 1 klády za 3 s 2 prkna")
	assert_eq(int(saw.item.data.logs), 0)
	s.player.pos = GameState.item_center(saw.deck, saw.item)
	for a in Marta.actions(s):
		if a.id == "marta_planks":
			a.run.call(s)
	assert_eq(s.count("prkna"), 2)
	assert_eq(_marta_state(), "here")

func test_hotova_prkna_jdou_do_regalu() -> void:
	var shelf := Furniture.place(s, "p1", "shelf", Vector2i(4, 0), 0)
	assert_ne(shelf, "")
	var goods: Dictionary = s.find_item(shelf).item.data.goods
	goods.klady = 2
	_bring_marta()
	assert_ne(_until(func() -> bool: return int(goods.get("prkna", 0)) == 4), -1.0)
	assert_eq(int(goods.klady), 0)

func test_dve_postele_ze_ctyr_prken() -> void:
	s.add("prkna", 5)
	_bring_marta()
	assert_ne(_until(func() -> bool: return s.flags.get("beds_done", false)), -1.0)
	var owners: Array = s.items_of("cot").map(func(f: Dictionary) -> String: return f.item.data.owner)
	owners.sort()
	assert_eq(owners, ["marta", "player"])
	assert_eq(s.count("prkna"), 1)
	_run(20.0)
	assert_eq(s.items_of("cot").size(), 2)

func _scenar(dt: float) -> Array:
	s = GameState.fresh()
	s.day = 3
	s.flags["rat_t"] = 1e9 # krysy sem nepatří
	Hra.start(s)
	Hra.running = false
	s.add("klady", 5)
	_fire()
	_run(25.0, dt)
	Marta.let_up(s)
	_run(15.0, dt)
	Marta.give_logs(s, Marta.get_saw(s).item.id)
	_run(30.0, dt)
	var saw := Marta.get_saw(s)
	return [s.items_of("cot").size(), int(saw.item.data.logs), int(saw.item.data.get("planks", 0)), s.count("prkna")]

func test_vysledek_nezavisi_na_dt() -> void:
	var a := _scenar(1.0 / 30.0)
	var b := _scenar(1.0 / 120.0)
	assert_eq(a, b)
	assert_eq(a, [2, 0, 6, 0])

func test_dojde_na_spojenou_plosinu_a_neteleportuje() -> void:
	var b := Decks.build(s, Decks.propose(s, BRIDGE).deck)
	var high := Decks.propose(s, {"tree": "t2", "y": 5.0, "size": Vector2(2.5, 2.5), "from": b})
	assert_eq(high.reason, "")
	var c := Decks.build(s, high.deck)
	var p := People.make("marta", People.forest_point(), "")
	s.people.append(p)
	var target := Nav.mouth_point(s, c, s.deck(c).link.b) + Vector3(0.4, 0, 0)
	var r := "going"
	var jump := 0.0
	var t := 0.0
	while t < 60.0 and r == "going":
		var before: Vector3 = p.pos
		s.time += 1.0 / 30.0
		r = People.walk_to(s, p, c, target, 1.0 / 30.0)
		jump = maxf(jump, before.distance_to(p.pos))
		t += 1.0 / 30.0
	assert_eq(r, "there")
	assert_eq(p.deck, c)
	assert_almost_eq((p.pos as Vector3).y, 5.0, 0.01)
	assert_lt(jump, 0.1, "žádný skok")

func test_bez_cesty_pocka_a_rekne_to() -> void:
	var d := Decks.propose(s, BRIDGE)
	var b := Decks.build(s, d.deck)
	var p := People.make("marta", People.forest_point(), "")
	s.people.append(p)
	s.deck(b).link = {"kind": "ladder", "from": "nikam", "a": Vector3.ZERO, "b": Vector3.ZERO}
	var at := Vector3((s.deck(b).rect as Rect2).get_center().x, 3.2, (s.deck(b).rect as Rect2).get_center().y)
	var start: Vector3 = p.pos
	for i in 90:
		s.time += 1.0 / 30.0
		assert_eq(People.walk_to(s, p, b, at, 1.0 / 30.0), "no_path")
	assert_eq(p.pos, start)
	assert_eq(said.size(), 1, "řekne to jednou za čas")
