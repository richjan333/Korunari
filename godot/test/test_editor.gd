extends GutTest
## Editor stavění a okna osady: skutečné klikání do scény, Esc po krocích, čas, obchod a obrazy.

const Hud := preload("res://scripts/ui/hud.gd")
const Demo := preload("res://scenes/demo/editor.gd")

var hud: CanvasLayer
var cam: Camera3D
var _modules: Array[Script]

func before_each() -> void:
	_modules = Hra.modules.duplicate()
	Hra.modules.clear()
	UiKit.overrides = {"survival": null, "gather": null, "saves": null, "story": null, "work": Demo.FakeWork, "roles": Demo.FakeRoles, "story_texts": Demo.FakeStory}
	cam = Camera3D.new()
	add_child(cam)
	cam.current = true
	cam.look_at_from_position(Vector3(-1.0, 22.0, 13.0), Vector3(-1.0, 2.0, -1.0))
	hud = Hud.new()
	hud.auto_menu = false
	add_child(hud)
	var s := GameState.fresh()
	s.bag = {"klady": 10, "prkna": 30, "hrebiky": 12, "srot": 5, "plachty": 2, "kabel": 30, "brambory": 4}
	Hra.start(s)

func after_each() -> void:
	hud.free()
	cam.free()
	Hra.modules.assign(_modules)
	Hra._offers.clear()
	Hra.running = false
	Hra.s = null
	UiKit.overrides = {}

func _open(tool := "nabytek") -> EditorMode:
	return hud.open_editor(tool)

func _key(code: Key) -> void:
	var e := InputEventKey.new()
	e.keycode = code
	e.physical_keycode = code
	e.pressed = true
	if hud.stack.is_empty():
		hud.handle_game_key(e)
	else:
		hud._input(e)

func _button(ed: EditorMode, index: int, pos: Vector2, pressed: bool, shift := false) -> void:
	var e := InputEventMouseButton.new()
	e.button_index = index as MouseButton
	e.position = pos
	e.pressed = pressed
	e.shift_pressed = shift
	if shift:
		ed._input(e)
	else:
		ed._unhandled_input(e)

func _click(ed: EditorMode, world: Vector3) -> void:
	var pos := cam.unproject_position(world)
	_button(ed, MOUSE_BUTTON_LEFT, pos, true)
	_button(ed, MOUSE_BUTTON_LEFT, pos, false)

## Střed půdorysu kusu, jehož levý zadní roh je cell.
func _spot(type: String, cell: Vector2i, rot := 0, deck := "p1") -> Vector3:
	return GameState.item_center(Hra.s.deck(deck), {"type": type, "cell": cell, "rot": rot})

func _items() -> Array:
	return Hra.s.deck("p1").items

func test_b_otevre_a_cas_po_zavreni_bezi() -> void:
	_key(KEY_B)
	assert_true(EditorMode.is_active())
	assert_false(Hra.running)
	_key(KEY_B)
	await wait_process_frames(2)
	assert_false(EditorMode.is_active())
	assert_true(Hra.running)

func test_kus_na_platnou_a_neplatnou_bunku() -> void:
	var ed := _open()
	ed.tool.choose("shelf")
	_click(ed, _spot("shelf", Vector2i(3, 0)))
	assert_eq(_items().size(), 1)
	assert_eq(_items()[0].cell, Vector2i(3, 0))
	assert_false(_items()[0].built)
	assert_eq(Hra.s.orders.size(), 1)
	ed.tool.choose("crate")
	_click(ed, _spot("crate", Vector2i(1, 1)))
	assert_eq(ed.tool.why, "Tady prochází kmen.")
	assert_eq(ed.tool.tip(), ["Tady prochází kmen.", false])
	assert_eq(ed.message.text, "Tady prochází kmen.")
	assert_eq(_items().size(), 1)

func test_otoceni_presun_a_zruseni() -> void:
	var ed := _open()
	ed.tool.choose("shelf")
	_key(KEY_R)
	_click(ed, _spot("shelf", Vector2i(5, 0), 1))
	assert_eq(_items()[0].rot, 1)
	_key(KEY_ESCAPE)
	assert_eq(ed.tool.pick, "")
	_click(ed, _spot("shelf", Vector2i(5, 0), 1))
	assert_eq(ed.tool.selected, _items()[0].id, "klik na kus ho vybere")
	_key(KEY_R)
	assert_eq(_items()[0].rot, 2)
	_key(KEY_F)
	_click(ed, _spot("shelf", Vector2i(0, 5), 2))
	assert_eq(_items()[0].cell, Vector2i(0, 5))
	assert_false(ed.tool.moving)
	_key(KEY_DELETE)
	assert_eq(_items().size(), 0)
	assert_eq(Hra.s.orders.size(), 0)

func test_hotovy_kus_jde_uklidit_do_skladu() -> void:
	var id := Furniture.place(Hra.s, "p1", "chair", Vector2i(4, 4), 0)
	var ed := _open()
	_click(ed, _spot("chair", Vector2i(4, 4)))
	assert_eq(ed.tool.selected, id)
	_key(KEY_DELETE)
	assert_eq(int(Hra.s.stock.get("chair", 0)), 1)

func test_plosina_cena_podle_kapitoly_11() -> void:
	var ed := _open("plosina")
	var t: Vector2 = WorldMap.tree("t3").pos
	_click(ed, Vector3(t.x, 1.6, t.y))
	assert_eq(ed.tool.tree, "t3")
	assert_true(ed.tool.pinned)
	assert_true(ed.tool.result.ok, str(ed.tool.result.get("reason", "")))
	assert_eq(ed.tool.result.cost, {"prkna": 7, "klady": 1, "hrebiky": 1})
	_key(KEY_ENTER)
	assert_eq(Hra.s.decks.size(), 2)
	assert_eq(Hra.s.decks[1].link.from, "ground")
	assert_eq(Hra.s.orders[0].kind, "deck")

func test_plosina_tahem_shift_koleckem_a_klavesami() -> void:
	var ed := _open("plosina")
	var t: Vector2 = WorldMap.tree("t3").pos
	var at := cam.unproject_position(Vector3(t.x, 0.5, t.y))
	_button(ed, MOUSE_BUTTON_LEFT, at, true)
	var move := InputEventMouseMotion.new()
	move.position = cam.unproject_position(Vector3(t.x + 2.0, 3.2, t.y + 1.5))
	ed._unhandled_input(move)
	_button(ed, MOUSE_BUTTON_LEFT, move.position, false)
	assert_eq(ed.tool.size, Vector2(4, 3))
	_button(ed, MOUSE_BUTTON_WHEEL_UP, at, true, true)
	assert_eq(ed.tool.level, 1)
	assert_false(ed.tool.result.ok, "ze země se do 5 m nedosáhne a dílna je daleko")
	assert_ne(ed.tool.result.reason, "")
	_key(KEY_ENTER)
	assert_eq(Hra.s.decks.size(), 1)
	_key(KEY_K)
	assert_eq(ed.tool.anchor, "edge")
	_key(KEY_R)
	assert_eq(ed.tool.side, 1)
	_button(ed, MOUSE_BUTTON_RIGHT, at, true)
	assert_eq(ed.tool.tree, "")
	assert_true(EditorMode.is_active(), "pravé tlačítko jen ruší rozpracované")

func test_strecha_a_bourani() -> void:
	var d: Dictionary = Decks.propose(Hra.s, {"tree": "t3", "y": 3.2, "size": Vector2(2.5, 2.5), "from": "ground"}).deck
	var id := Decks.build(Hra.s, d)
	var center: Vector2 = d.rect.get_center() + Vector2(0.7, 0.7)
	var at := Vector3(center.x, 3.2, center.y)
	var ed := _open("strecha")
	_click(ed, at)
	assert_eq(Hra.s.orders.size(), 1)
	assert_eq(Hra.s.orders[0].deck, id)
	_click(ed, at)
	assert_eq(Hra.s.orders.size(), 1, "podruhé se neobjedná")
	ed.set_tool("bourat")
	_click(ed, Vector3(-1.2, 3.2, -1.0))
	assert_eq(hud.stack.size(), 1, "dílnu zbourat nejde")
	assert_eq(ed.message.text, "První plošinu zbourat nejde, drží žebřík do osady.")
	_click(ed, at)
	assert_eq(hud.stack.size(), 2, "ptá se na potvrzení")
	_key(KEY_ESCAPE)
	assert_eq(Hra.s.decks.size(), 2)
	_click(ed, at)
	hud.top().items["yes"].pressed.emit()
	assert_eq(Hra.s.decks.size(), 1)
	assert_false(Hra.running)

func test_kabel_natazeni_a_odpojeni() -> void:
	Hra.s.flags["kolo"] = true
	var lamp := Furniture.place(Hra.s, "p1", "lamp", Vector2i(5, 3), 0)
	assert_ne(lamp, "")
	var ed := _open("kabely")
	_click(ed, Energy.anchor(Hra.s, "kolo"))
	assert_eq(ed.tool.first, "kolo")
	_click(ed, Energy.anchor(Hra.s, lamp))
	var length := Energy.wire_length(Hra.s, "kolo", lamp)
	assert_eq(Hra.s.wires, [{"a": "kolo", "b": lamp, "len": length}] as Array[Dictionary])
	assert_eq(Hra.s.count("kabel"), 30 - length)
	var mid: Vector3 = ed.tool.wire_points(Energy.anchor(Hra.s, "kolo"), Energy.anchor(Hra.s, lamp))[5]
	_click(ed, mid)
	assert_eq(Hra.s.wires.size(), 0)
	assert_eq(Hra.s.count("kabel"), 30)
	ed.tool.node_buttons["kolo"].pressed.emit()
	ed.tool.node_buttons[lamp].pressed.emit()
	assert_eq(Hra.s.wires.size(), 1, "jde to i z panelu")

func test_esc_po_krocich_ven() -> void:
	Hra.s.flags["kolo"] = true
	var ed := _open()
	ed.tool.choose("table")
	_key(KEY_ESCAPE)
	assert_eq(ed.tool.pick, "")
	assert_true(EditorMode.is_active())
	_key(KEY_4)
	assert_eq(ed.tool_id, "kabely")
	ed.tool.pick("kolo")
	_key(KEY_ESCAPE)
	assert_eq(ed.tool.first, "")
	assert_eq(hud.stack.size(), 1)
	_key(KEY_ESCAPE)
	await wait_process_frames(2)
	assert_eq(hud.stack.size(), 0)
	assert_true(Hra.running)

func test_kamera_r_se_v_editoru_neotaci_a_pak_vrati() -> void:
	var added := not InputMap.has_action("cam_right")
	if added:
		InputMap.add_action("cam_right")
	var e := InputEventKey.new()
	e.physical_keycode = KEY_R
	InputMap.action_add_event("cam_right", e)
	var before := InputMap.action_get_events("cam_right").size()
	var ed := _open()
	assert_eq(InputMap.action_get_events("cam_right").size(), before - 1)
	ed.close()
	await wait_process_frames(2)
	assert_eq(InputMap.action_get_events("cam_right").size(), before)
	InputMap.action_erase_event("cam_right", e)
	if added:
		InputMap.erase_action("cam_right")

func test_bez_fronty_prace_jsou_tlacitka_seda() -> void:
	UiKit.overrides = {"work": null, "roles": null}
	var ed := _open()
	ed.tool.choose("shelf")
	_click(ed, _spot("shelf", Vector2i(3, 0)))
	assert_eq(_items().size(), 0)
	ed.set_tool("strecha")
	for b: Button in ed.body.find_children("*", "Button", true, false):
		assert_true(b.disabled)

func test_obchod() -> void:
	Hra.s.day = 6
	Hra.screen_requested.emit("obchod")
	var w: UiWindow = hud.top()
	assert_not_null(w)
	assert_false(Hra.running)
	w.buttons["A"].pressed.emit()
	assert_eq(Hra.s.count("prkna"), 27)
	assert_eq(Hra.s.count("hrebiky"), 16)
	assert_true(w.buttons["D"].disabled == false)
	assert_true(w.buttons["F"].disabled == false)
	_key(KEY_ESCAPE)
	assert_true(Hra.running)

func test_obraz_listuje_a_cas_stoji() -> void:
	Hra.screen_requested.emit("obraz:svetlo")
	assert_eq(hud.stack.size(), 1)
	assert_false(Hra.running)
	var w: UiWindow = hud.top()
	_key(KEY_SPACE)
	assert_eq(w.page, 1)
	var click := InputEventMouseButton.new()
	click.button_index = MOUSE_BUTTON_LEFT
	click.pressed = true
	w._gui_input(click)
	await wait_process_frames(2)
	assert_eq(hud.stack.size(), 0)
	assert_true(Hra.running)

func test_zalozky_prace_lide_a_stavet() -> void:
	Hra.s.people = [{"id": "jirka", "pos": Vector3.ZERO, "state": "here", "role": "drevo", "mood": 50.0, "hungry": 0}, {"id": "kaja", "pos": Vector3.ZERO, "state": "here", "role": "volno", "mood": 50.0, "hungry": 0}]
	Demo.FakeWork.order_item(Hra.s, "shelf", "p1", Vector2i(3, 0), 0)
	Demo.FakeWork.order_item(Hra.s, "chair", "p1", Vector2i(3, 3), 0)
	var w: UiWindow = hud.open_osada()
	var work: Control = w.tabs.get_node("Práce")
	var second: String = Hra.s.orders[1].id
	work.up_buttons[second].pressed.emit()
	assert_eq(Hra.s.orders[0].id, second)
	await wait_process_frames(2)
	work.cancel_buttons[second].pressed.emit()
	assert_eq(Hra.s.orders.size(), 1)
	var people: Control = w.tabs.get_node("Lidé")
	people.pickers["jirka"].item_selected.emit(2)
	assert_eq(Hra.s.person("jirka").role, "kuchyne")
	assert_true(people.pickers["kaja"].is_item_disabled(1))
	w.tabs.get_node("Stavět").buttons["strecha"].pressed.emit()
	await wait_process_frames(2)
	assert_true(EditorMode.is_active())
	assert_eq(EditorMode.active.tool_id, "strecha")
	assert_eq(hud.stack.size(), 1)
	EditorMode.active.close()
	assert_true(Hra.running)
