extends GutTest
## Rozhraní: čas pod okny, Esc, dialogy, akce, opakovaný start, chybějící pravidla.

const Hud := preload("res://scripts/ui/hud.gd")
const Demo := preload("res://scenes/demo/ui.gd")

var hud: CanvasLayer
var _modules: Array[Script]

func before_each() -> void:
	_modules = Hra.modules.duplicate()
	Hra.modules.clear()
	Settings.path = "user://test_nastaveni.cfg"
	UiKit.overrides = {"survival": null, "gather": null, "saves": null, "story": null, "defense": null}
	hud = Hud.new()
	hud.auto_menu = false
	add_child(hud)
	Hra.start(Demo.fake_state())

func after_each() -> void:
	hud.free()
	Hra.modules.assign(_modules)
	Hra._offers.clear()
	Hra.cancel_action()
	Hra.running = false
	Hra.s = null
	UiKit.overrides = {}
	DirAccess.remove_absolute(Settings.path)
	Settings.path = "user://nastaveni.cfg"

func _press(code: Key) -> void:
	var e := InputEventKey.new()
	e.keycode = code
	e.physical_keycode = code
	e.pressed = true
	if hud.stack.is_empty():
		hud.handle_game_key(e)
	else:
		hud._input(e)

func test_cas_stoji_pod_kazdym_oknem() -> void:
	var openers: Array[Callable] = [hud.open_menu.bind("pause"), hud.open_osada, hud.open_shelf.bind("i1"), hud.open_food, hud.open_map,
		hud.open_settings, hud.open_dialog.bind({"who": "marta", "text": "Ahoj", "options": []}), hud.open_morning.bind([]), hud.open_death.bind("zima")]
	for i in openers.size():
		assert_true(Hra.running, "běží před oknem %d" % i)
		var w: UiWindow = openers[i].call()
		assert_false(Hra.running, "stojí pod oknem %d" % i)
		w.close()
		assert_true(Hra.running, "běží po zavření %d" % i)

func test_cas_zustane_stat_kdyz_stal_uz_predtim() -> void:
	Hra.running = false
	hud.open_osada().close()
	assert_false(Hra.running)

func test_esc_zavira_shora() -> void:
	_press(KEY_ESCAPE)
	assert_eq(hud.stack.size(), 1, "Esc ve hře otevře pauzu")
	var pause: UiWindow = hud.top()
	var settings: UiWindow = hud.open_settings()
	_press(KEY_ESCAPE)
	assert_eq(hud.stack, [pause] as Array[UiWindow])
	assert_false(hud.stack.has(settings))
	assert_false(Hra.running)
	_press(KEY_ESCAPE)
	assert_true(hud.stack.is_empty())
	assert_true(Hra.running)

func test_hlavni_nabidka_se_escapem_nezavre() -> void:
	hud.to_main_menu()
	_press(KEY_ESCAPE)
	assert_eq(hud.stack.size(), 1)
	assert_false(hud.game.visible)
	assert_false(Hra.running)

func test_volba_dialogu_spusti_run_prave_jednou() -> void:
	var calls := [0, 0]
	var w: UiWindow = hud.open_dialog({"who": "marta", "text": "?", "options": [
		{"label": "a", "run": func() -> void: calls[0] += 1},
		{"label": "b", "reason": "Chybí prkna", "run": func() -> void: calls[1] += 1}]})
	_press(KEY_2)
	assert_eq(calls, [0, 0], "nedostupná volba")
	assert_eq(hud.stack.size(), 1)
	_press(KEY_1)
	w.choose(0)
	assert_eq(calls, [1, 0])
	assert_true(hud.stack.is_empty())
	assert_true(Hra.running)

func test_dialog_z_volby_zustane_otevreny() -> void:
	var next := {"who": "marta", "text": "Dík.", "options": [{"label": "ok"}]}
	hud.open_dialog({"who": "marta", "text": "?", "options": [{"label": "a", "run": func() -> void: Hra.dialog.emit(next)}]})
	_press(KEY_1)
	assert_eq(hud.stack.size(), 1)
	assert_false(Hra.running)

func test_nedostupna_akce_nejde_spustit() -> void:
	var ran := [0]
	var run := func(_s: GameState) -> void: ran[0] += 1
	var offers: Array[GameAction] = [GameAction.make("a", "Postavit", Vector3.ZERO, run, 0.0, "Chybí 2 prkna")]
	hud.actions.update(offers, false)
	assert_true(hud.actions.buttons[0].disabled)
	_press(KEY_E)
	assert_eq(ran[0], 0)
	offers = [GameAction.make("b", "Sebrat", Vector3.ZERO, run)]
	hud.actions.update(offers, false)
	_press(KEY_E)
	assert_eq(ran[0], 1)

func test_pod_oknem_klavesa_e_nic_nespusti() -> void:
	var ran := [0]
	var offers: Array[GameAction] = [GameAction.make("b", "Sebrat", Vector3.ZERO, func(_s: GameState) -> void: ran[0] += 1)]
	hud.actions.update(offers, false)
	hud.open_osada()
	_press(KEY_E)
	assert_eq(ran[0], 0)

func test_opakovany_start_nic_nezdvoji() -> void:
	await wait_process_frames(2)
	var nodes := _count(hud)
	var connections := Hra.state_loaded.get_connections().size()
	hud.open_osada()
	hud.open_menu("pause")
	Hra.bubble.emit("marta", "Ahoj")
	Hra.toast.emit("Něco")
	for i in 3:
		Hra.start(Demo.fake_state())
	await wait_process_frames(3)
	assert_true(hud.stack.is_empty(), "nová hra zavře okna")
	assert_true(Hra.running)
	assert_eq(Hra.state_loaded.get_connections().size(), connections)
	assert_eq(_count(hud), nodes)

func _count(n: Node) -> int:
	var c := 1
	for child in n.get_children():
		c += _count(child)
	return c

func test_ranni_zprava_prezije_nacteni_a_cas_stoji() -> void:
	Hra.day_started.emit(["Přibyla prkna."])
	Hra.start(Demo.fake_state())
	assert_eq(hud.stack.size(), 1)
	assert_false(Hra.running)
	hud.top().close()
	assert_true(Hra.running)

func test_bez_pravidel_nic_nespadne() -> void:
	var before := Hra.s.to_dict()
	hud.open_food()._eat("konzervy")
	var shelf: UiWindow = hud.open_shelf("i1")
	shelf.move("klady", true, true)
	hud.open_menu("pause")
	assert_true((hud.top().items["save"] as Button).disabled)
	hud.save_game()
	hud.load_game("rucni")
	hud.open_menu("load")
	hud.close_all()
	hud.to_main_menu()
	assert_true((hud.top().items["continue"] as Button).disabled)
	assert_eq(Hra.s.to_dict(), before)

func test_regal_a_jidlo_volaji_pravidla() -> void:
	UiKit.overrides = {"survival": Demo.FakeSurvival, "saves": null}
	var shelf: UiWindow = hud.open_shelf("i1")
	shelf.move("klady", true, false)
	assert_eq(Hra.s.count("klady"), 2)
	shelf.move("klady", false, true)
	assert_eq(Hra.s.count("klady"), 10)
	shelf.close()
	hud.open_food()._eat("konzervy")
	assert_eq(Hra.s.count("konzervy"), 1)

func test_nova_hra_z_nabidky() -> void:
	hud.to_main_menu()
	(hud.top().items["skip"] as CheckButton).button_pressed = true
	hud.top().items["new"].pressed.emit()
	assert_true(hud.stack.is_empty())
	assert_true(hud.in_game)
	assert_true(Hra.running)
	assert_eq(Hra.s.day, 2)

func test_nad_ulozenou_hrou_se_nova_pta() -> void:
	UiKit.overrides = {"saves": Demo.FakeSaves}
	hud.to_main_menu()
	hud.top().items["new"].pressed.emit()
	assert_eq(hud.stack.size(), 2)
	_press(KEY_ESCAPE)
	assert_eq(hud.stack.size(), 1)
	hud.top().items["new"].pressed.emit()
	hud.top().items["yes"].pressed.emit()
	assert_true(hud.stack.is_empty())

func test_nastaveni_se_ulozi_a_nacte() -> void:
	var d := Settings.load()
	assert_eq(d.quality, 0)
	d.max_fps = 120
	d.fast = true
	d.ui_scale = 2.0
	assert_true(Settings.save(d))
	var back := Settings.load()
	assert_eq(back.max_fps, 120)
	assert_eq(back.ui_scale, 1.3)
	back.ui_scale = 1.0
	Settings.apply(back, get_tree())
	assert_true(Hra.s.fast)
	assert_gt(AudioServer.get_bus_index("Hudba"), 0)
	Engine.max_fps = 60

func test_bubliny_se_neprekryvaji_a_drzi_v_obraze() -> void:
	var overlay: Control = hud.overlay
	var shown: Array[Dictionary] = []
	for i in 4:
		var node := Control.new()
		node.size = Vector2(260, 60)
		overlay.add_child(node)
		shown.append({"node": node, "anchor": Vector2(overlay.size.x - 20, 400)})
	overlay.place_bubbles(shown)
	for i in shown.size():
		var r: Rect2 = shown[i].node.get_rect()
		assert_true(Rect2(Vector2.ZERO, overlay.size).encloses(r), "v obraze %d" % i)
		for j in i:
			assert_false(r.intersects(shown[j].node.get_rect()), "překryv %d/%d" % [i, j])
	for e in shown:
		e.node.free()
