extends GutTest
## Opravy nalezené průchodem robotem.

const Hud := preload("res://scripts/ui/hud.gd")

var hud: CanvasLayer
var _dir := ""

func before_each() -> void:
	_dir = Saves.dir
	Saves.dir = "user://test_robot"
	Settings.path = "user://test_nastaveni.cfg"
	hud = null

func after_each() -> void:
	if hud:
		hud.free()
	Saves.dir = _dir
	Hra._offers.clear()
	Hra.cancel_action()
	Hra.running = false
	Hra.s = null
	DirAccess.remove_absolute(Settings.path)
	Settings.path = "user://nastaveni.cfg"

func _hud(s: GameState) -> void:
	hud = Hud.new()
	hud.auto_menu = false
	add_child(hud)
	Hra.start(s)

func test_u_hrace_kouse_nakazeny_pod_svym_jmenem() -> void:
	var s := Escape.new_game()
	s.threats.assign([{"kind": "rat", "state": "bite", "bite": 0.0}, {"kind": "infected", "state": "bite", "bite": 0.0}])
	var said: Array[String] = []
	var listen := func(_amount: float, why: String) -> void: said.append(why)
	Hra.hurt.connect(listen)
	Escape._bite(s, s.flags.utek)
	Hra.hurt.disconnect(listen)
	assert_eq(said, ["Dostal tě nakažený."] as Array[String])

func test_v_uteku_se_nestavi_ani_neotvira_osada() -> void:
	_hud(Escape.new_game())
	assert_null(hud.open_osada())
	assert_null(hud.open_editor())

func test_pribehova_stavba_si_drzi_bunku() -> void:
	var s := GameState.fresh()
	var cell := Vector2i(5, 0)
	assert_eq(Furniture.why_not(s, "p1", "crate", cell, 0), "")
	var d := s.deck("p1")
	var at: Vector2 = d.rect.position + (Vector2(cell) + Vector2(0.5, 0.5)) * Balance.CELL
	StoryRadio.state(s).stage = 1
	StoryRadio.state(s)["pos"] = Vector3(at.x, d.y, at.y)
	assert_eq(Furniture.why_not(s, "p1", "crate", cell, 0), "Tady stojí stavba z příběhu.")
	assert_false(Nav.free_cells(d, Nav.boxes(s, d)).has(cell))

func test_nabytek_nikoho_nezavre() -> void:
	var s := GameState.fresh()
	var d := s.deck("p1")
	var corner: Vector2 = d.rect.position + Vector2(5.5, 0.5) * Balance.CELL
	s.player.deck = "p1"
	s.player.pos = Vector3(corner.x, d.y, corner.y)
	assert_ne(Furniture.place(s, "p1", "crate", Vector2i(4, 0), 0), "")
	assert_eq(Furniture.why_not(s, "p1", "crate", Vector2i(5, 1), 0), "Někdo by zůstal zavřený.")
	s.player.deck = "zem"
	assert_eq(Furniture.why_not(s, "p1", "crate", Vector2i(5, 1), 0), "")

func test_nova_postel_po_zbourani_zase_patri_hraci() -> void:
	var s := GameState.fresh()
	var id := Furniture.place(s, "p1", "cot", Vector2i(4, 0), 0)
	assert_eq(Day.player_cot(s).item.id, id)
	assert_eq(Furniture.remove(s, id), "")
	Furniture.place(s, "p1", "cot", Vector2i(4, 0), 0)
	assert_false(Day.player_cot(s).is_empty())

func test_dialog_otevreny_z_dialogu_zustane() -> void:
	_hud(GameState.fresh())
	var second := func() -> void: Hra.dialog.emit({"who": "druhý", "text": "b", "options": []})
	Hra.dialog.emit({"who": "první", "text": "a", "options": [{"label": "dál", "run": second, "reason": ""}]})
	hud.top().choose(0)
	await wait_process_frames(2)
	assert_eq(hud.stack.size(), 1)
	assert_eq(hud.top().data.who, "druhý")

func test_obraz_z_ranniho_vypoctu_pocka_za_zpravou() -> void:
	_hud(GameState.fresh())
	Hra.screen_requested.emit("obraz:svetlo")
	Hra.day_started.emit([])
	assert_eq(hud.stack.size(), 1)
	assert_null(hud.top().get("scene_key"))
	hud.top().close()
	await wait_process_frames(3)
	assert_eq(hud.top().get("scene_key"), "svetlo")

func test_ctyri_regaly_jsou_v_jednom_sloupci() -> void:
	var s := GameState.fresh()
	s.deck("p1").items.clear()
	for i in 4:
		s.deck("p1").items.append({"id": "r%d" % i, "type": "shelf", "cell": Vector2i(i, 5), "rot": 0, "built": true, "data": {"goods": {"prkna": 1}}})
	_hud(s)
	var w: Node = hud.open_osada()
	await wait_process_frames(2)
	assert_false(w.shelves_open)
	w.toggle_shelves()
	assert_true(w.shelves_open)
