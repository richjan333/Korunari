class_name EditorMode
extends UiWindow
## Režim stavění (B): čas stojí, kamera zůstává volná. Drží horní pruh, panel nástroje a myš ve scéně.

const TOOLS := {
	"nabytek": ["Nábytek", "res://scripts/ui/editor_furniture.gd"],
	"plosina": ["Plošina", "res://scripts/ui/editor_deck.gd"],
	"strecha": ["Střecha", "res://scripts/ui/editor_roof.gd"],
	"kabely": ["Kabely", "res://scripts/ui/editor_wire.gd"],
	"bourat": ["Bourat", "res://scripts/ui/editor_bulldoze.gd"]}
const PANEL_WIDTH := 440.0
const PAN_SPEED := 7.0
const CHIPS: Array[String] = ["klady", "prkna", "hrebiky", "srot", "soucastky", "plachty", "kabel"]

static var active: EditorMode = null

var start_tool := "nabytek"
var start_item := ""          ## uzel, od kterého se má natáhnout kabel
var tool_id := ""
var tool: EditorTool
var world: EditorScene
var mouse := Vector2(-1, -1)
var tool_buttons := {}
var panel: PanelContainer
var body: VBoxContainer
var strip_panel: PanelContainer
var strip: HBoxContainer
var message: Label
var _chips: HBoxContainer
var _tip: PanelContainer
var _tip_label: Label
var _message_t := 0.0
var _dirty := false
var _cam: Node
var _focus := Vector3.ZERO
var _cam_keys: Array[InputEvent] = []

static func is_active() -> bool:
	return is_instance_valid(active)

func _init() -> void:
	super()
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	hides_hud = true

func _ready() -> void:
	active = self
	world = EditorScene.new()
	add_child(world)
	_build_ui()
	Hra.decks_changed.connect(_on_change)
	Hra.bag_changed.connect(_on_change)
	Hra.toast.connect(say)
	_grab_camera()
	set_tool(start_tool)

func _exit_tree() -> void:
	if active == self:
		active = null
	if is_instance_valid(_cam) and _cam.has_method("clear_focus"):
		_cam.call("clear_focus")
	for e in _cam_keys:
		InputMap.action_add_event("cam_right", e)
	_cam_keys.clear()

## Kamera hráče: posun WASD, když to umí; R patří otáčení kusů, ne pohledu.
func _grab_camera() -> void:
	if InputMap.has_action("cam_right"):
		for e in InputMap.action_get_events("cam_right"):
			var k := e as InputEventKey
			if k and (k.physical_keycode == KEY_R or k.keycode == KEY_R):
				_cam_keys.append(e)
				InputMap.action_erase_event("cam_right", e)
	_cam = get_tree().get_first_node_in_group("kamera")
	if _cam and _cam.has_method("set_focus"):
		_focus = Hra.s.player.pos

func focus_first() -> void:
	pass

# ---------- rozhraní ----------

func _build_ui() -> void:
	var top := UiKit.panel("BarPanel")
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	top.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(top)
	var bar := UiKit.hbox(10)
	top.add_child(bar)
	bar.add_child(UiKit.label("Stavění", "SubheadLabel"))
	bar.add_child(VSeparator.new())
	var i := 1
	for id: String in TOOLS:
		var b := EditorLib.button("%d  %s" % [i, TOOLS[id][0]], set_tool.bind(id))
		b.custom_minimum_size.x = 120
		tool_buttons[id] = b
		bar.add_child(b)
		i += 1
	var gap := Control.new()
	gap.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	gap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bar.add_child(gap)
	_chips = UiKit.hbox(14)
	bar.add_child(_chips)
	bar.add_child(VSeparator.new())
	bar.add_child(EditorLib.button("Hotovo  ·  B", close))

	panel = UiKit.panel("WindowPanel")
	panel.add_theme_stylebox_override("panel", UiTheme.box(Color(UiTheme.BG, 0.95), UiTheme.EDGE, 1, 12, 18, 16, 14))
	panel.mouse_filter = Control.MOUSE_FILTER_STOP
	panel.anchor_bottom = 1.0
	panel.offset_left = 14
	panel.offset_right = 14 + PANEL_WIDTH
	panel.offset_top = 78
	panel.offset_bottom = -14
	add_child(panel)
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	panel.add_child(scroll)
	body = UiKit.vbox(10)
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(body)

	var bottom := VBoxContainer.new()
	bottom.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bottom.alignment = BoxContainer.ALIGNMENT_END
	bottom.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bottom.offset_left = PANEL_WIDTH + 30
	bottom.offset_right = -16
	bottom.offset_bottom = -16
	add_child(bottom)
	message = UiKit.label("", "StrongLabel")
	message.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	message.add_theme_font_size_override("font_size", 22)
	message.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.9))
	message.add_theme_constant_override("outline_size", 6)
	bottom.add_child(message)
	strip_panel = UiKit.panel("WindowPanel")
	strip_panel.add_theme_stylebox_override("panel", UiTheme.box(Color(UiTheme.BG, 0.95), UiTheme.EDGE, 1, 12, 16, 12, 14))
	strip_panel.mouse_filter = Control.MOUSE_FILTER_STOP
	strip_panel.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	bottom.add_child(strip_panel)
	strip = UiKit.hbox(10)
	strip_panel.add_child(strip)
	var help := UiKit.label("Pravé tlačítko ruší  ·  Esc zpět  ·  kolečko přibližuje  ·  Q nebo prostřední tlačítko otáčí pohled", "MutedLabel")
	var chip := UiKit.panel("ChipPanel", false)
	chip.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	chip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	chip.add_child(help)
	bottom.add_child(chip)

	_tip = UiKit.panel("ChipPanel", false)
	_tip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_tip_label = UiKit.label("", "StrongLabel")
	_tip.add_child(_tip_label)
	_tip.hide()
	add_child(_tip)

func say(text: String) -> void:
	message.text = text
	message.modulate.a = 1.0
	_message_t = 4.0

func set_tool(id: String) -> void:
	if not TOOLS.has(id):
		id = "nabytek"
	tool_id = id
	tool = load(TOOLS[id][1]).new()
	tool.ed = self
	for other: String in tool_buttons:
		(tool_buttons[other] as Button).theme_type_variation = "PrimaryButton" if other == id else &""
	message.text = ""
	if tool.has_method("start"):
		tool.call("start")
	rebuild()

## Postaví znovu panely a zvýraznění po změně stavu.
func rebuild() -> void:
	_dirty = false
	for c in _chips.get_children():
		_chips.remove_child(c)
		c.queue_free()
	for k in CHIPS:
		var h := UiKit.hbox(5)
		h.tooltip_text = UiKit.good_name(k)
		h.mouse_filter = Control.MOUSE_FILTER_PASS
		h.add_child(UiKit.icon(k, 22, UiTheme.AMBER))
		h.add_child(UiKit.label(str(EditorLib.have(Hra.s, k)), "StrongLabel"))
		_chips.add_child(h)
	for box: Container in [body, strip]:
		for c in box.get_children():
			box.remove_child(c)
			c.queue_free()
	body.add_child(UiKit.label(tool.title(), "SubheadLabel"))
	if EditorLib.work() == null and tool_id in ["nabytek", "plosina", "strecha"]:
		body.add_child(UiKit.label("Fronta práce zatím není k dispozici, objednávat nejde.", "DangerLabel", true))
	tool.build_panel(body)
	tool.build_strip(strip)
	strip_panel.visible = strip.get_child_count() > 0
	redraw()

func redraw() -> void:
	world.clear(world.base)
	for d in Hra.s.decks:
		if not d.built:
			world.outline(d.rect, d.y + 0.03, EditorScene.BLUE)
		for it: Dictionary in d.items:
			if not it.built:
				for r in Nav.item_rects(d, it.type, it.cell, it.rot):
					world.outline(r.grow(-0.04), d.y + 0.04, EditorScene.BLUE, 0.03)
	world.clear(world.live)
	tool.draw(world)
	_update_tip()

func _on_change() -> void:
	_dirty = true

# ---------- myš ----------

func _is_top() -> bool:
	return hud == null or hud.call("top") == self

func hover(pos: Vector2) -> void:
	mouse = pos
	tool.hover(pos)
	_update_tip()

func click(pos: Vector2) -> void:
	mouse = pos
	tool.press(pos)
	tool.release(pos)
	_update_tip()

## Jeden krok zpět: rozpracované, jinak nic.
func cancel_step() -> bool:
	if not tool.cancel():
		return false
	rebuild()
	return true

func _input(event: InputEvent) -> void:
	# Shift + kolečko mění výšku; musí předběhnout kameru
	var b := event as InputEventMouseButton
	if b and b.pressed and b.shift_pressed and _is_top() and get_viewport().gui_get_hovered_control() == null:
		var code := KEY_PAGEUP if b.button_index == MOUSE_BUTTON_WHEEL_UP else KEY_PAGEDOWN if b.button_index == MOUSE_BUTTON_WHEEL_DOWN else KEY_NONE
		if code != KEY_NONE and tool.key(code):
			rebuild()
			get_viewport().set_input_as_handled()

func _unhandled_input(event: InputEvent) -> void:
	if not _is_top():
		return
	if event is InputEventMouseMotion:
		hover((event as InputEventMouseMotion).position)
	elif event is InputEventMouseButton:
		var b := event as InputEventMouseButton
		if b.button_index == MOUSE_BUTTON_LEFT:
			mouse = b.position
			if b.pressed:
				tool.hover(b.position)
				tool.press(b.position)
			else:
				tool.release(b.position)
			_update_tip()
		elif b.button_index == MOUSE_BUTTON_RIGHT and b.pressed:
			cancel_step()
		else:
			return
		get_viewport().set_input_as_handled()

# ---------- klávesy ----------

func escape() -> void:
	if not cancel_step():
		close()

func key(event: InputEventKey) -> bool:
	var code := event.physical_keycode
	if code == KEY_B:
		close()
	elif code >= KEY_1 and code < KEY_1 + TOOLS.size():
		set_tool(TOOLS.keys()[code - KEY_1])
	elif tool.key(code):
		rebuild()
	else:
		return false
	return true

# ---------- průběžně ----------

func _process(dt: float) -> void:
	if _dirty:
		rebuild()
	if _message_t > 0.0:
		_message_t -= dt
		message.modulate.a = clampf(_message_t, 0.0, 1.0)
	_pan(dt)
	# text popisku se mění jen s kurzorem a stavem (počítá zásoby); tady jen schovat pod dialogem
	_tip.visible = _tip_label.text != "" and mouse.x >= 0.0 and _is_top()

func _pan(dt: float) -> void:
	if not is_instance_valid(_cam) or not _cam.has_method("set_focus") or not _is_top():
		return
	var v := Vector2.ZERO
	for pair: Array in [[KEY_A, KEY_LEFT, Vector2.LEFT], [KEY_D, KEY_RIGHT, Vector2.RIGHT], [KEY_W, KEY_UP, Vector2.UP], [KEY_S, KEY_DOWN, Vector2.DOWN]]:
		if Input.is_physical_key_pressed(pair[0]) or Input.is_physical_key_pressed(pair[1]):
			v += pair[2]
	var cam := world.camera()
	if v != Vector2.ZERO and cam:
		var right := Vector3(cam.global_basis.x.x, 0, cam.global_basis.x.z).normalized()
		var back := Vector3(cam.global_basis.z.x, 0, cam.global_basis.z.z).normalized()
		_focus += (right * v.x + back * v.y) * PAN_SPEED * dt
		_focus.x = clampf(_focus.x, WorldMap.BOUNDS.position.x, WorldMap.BOUNDS.end.x)
		_focus.z = clampf(_focus.z, WorldMap.BOUNDS.position.y, WorldMap.BOUNDS.end.y)
	_cam.call("set_focus", _focus)

func _update_tip() -> void:
	var t: Array = tool.tip() if tool else ["", true]
	var text: String = t[0]
	_tip.visible = text != "" and mouse.x >= 0.0 and _is_top()
	if not _tip.visible:
		return
	if _tip_label.text != text:
		_tip_label.text = text
		_tip.reset_size()
	_tip_label.add_theme_color_override("font_color", UiTheme.TEXT if t[1] else UiTheme.DANGER)
	var at := mouse + Vector2(22, 18)
	at.x = minf(at.x, size.x - _tip.size.x - 8)
	at.y = minf(at.y, size.y - _tip.size.y - 8)
	_tip.position = at
