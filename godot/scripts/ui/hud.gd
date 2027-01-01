extends CanvasLayer
## Herní rozhraní: jediný díl z scripts/ui, který vkládá main.gd. Drží zásobník oken (dokud je otevřené, čas stojí) a klávesy.

const Menu := preload("res://scripts/ui/menu.gd")
const StatusBar := preload("res://scripts/ui/status_bar.gd")
const GoalCard := preload("res://scripts/ui/goal_card.gd")
const Overlay := preload("res://scripts/ui/world_overlay.gd")
const MiniMap := preload("res://scripts/ui/minimap.gd")
const ActionBar := preload("res://scripts/ui/action_bar.gd")
const Toasts := preload("res://scripts/ui/toasts.gd")
const GOAL_EVERY := 0.25
const MAP_SIZE := 240.0

var auto_menu := true        ## demo a testy vypínají: neotevře se hlavní nabídka a nenačte nastavení
var in_game := false         ## false = jsme v hlavní nabídce
var stack: Array[UiWindow] = []

var game: Control
var status: StatusBar
var goal_card: GoalCard
var overlay: Overlay
var minimap: MiniMap
var actions: ActionBar
var toasts: Toasts
var _windows: Control
var _vignette: ColorRect
var _hurt_text: Label
var _hurt := 0.0
var _hint: Label
var _resume := true
var _backdrop := false
var _goal_t := 0.0
var _warned_day := -1
var _stories: Array[String] = []     ## obrazy čekající, až nebude otevřené jiné okno

func _ready() -> void:
	layer = 10
	process_mode = Node.PROCESS_MODE_ALWAYS
	game = _root()
	overlay = Overlay.new()
	game.add_child(overlay)
	status = StatusBar.new()
	game.add_child(status)
	goal_card = GoalCard.new()
	game.add_child(goal_card)
	minimap = MiniMap.new()
	minimap.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	minimap.offset_left = -MAP_SIZE - 16
	minimap.offset_right = -16
	minimap.offset_top = StatusBar.BAR_HEIGHT + 12
	minimap.offset_bottom = StatusBar.BAR_HEIGHT + 12 + MAP_SIZE
	game.add_child(minimap)
	actions = ActionBar.new()
	actions.food_requested.connect(open_food)
	game.add_child(actions)
	_hint = UiKit.label("B  Stavění\nO  Osada\nM  Mapa\nEsc  Nabídka", "MutedLabel")
	_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_hint.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	_hint.add_theme_constant_override("outline_size", 4)
	_hint.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_RIGHT)
	_hint.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_hint.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_hint.offset_right = -18
	_hint.offset_bottom = -14
	game.add_child(_hint)

	var fx := _root()
	_vignette = ColorRect.new()
	_vignette.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_vignette.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var mat := ShaderMaterial.new()
	mat.shader = load("res://scripts/ui/shaders/vignette.gdshader")
	_vignette.material = mat
	_vignette.hide()
	fx.add_child(_vignette)
	_hurt_text = UiKit.label("", "DangerLabel")
	_hurt_text.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	_hurt_text.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_hurt_text.offset_bottom = -230
	_hurt_text.offset_top = -270
	_hurt_text.add_theme_font_size_override("font_size", 28)
	_hurt_text.add_theme_color_override("font_outline_color", Color(0.1, 0, 0, 0.95))
	_hurt_text.add_theme_constant_override("outline_size", 8)
	fx.add_child(_hurt_text)

	_windows = _root()
	toasts = Toasts.new()
	_root().add_child(toasts)
	overlay.keep_clear = toasts

	Hra.state_loaded.connect(_on_state_loaded)
	Hra.bag_changed.connect(_refresh)
	Hra.toast.connect(func(text: String) -> void: toasts.push(text))
	Hra.bubble.connect(overlay.say)
	Hra.dialog.connect(open_dialog)
	Hra.hurt.connect(_on_hurt)
	Hra.died.connect(open_death)
	Hra.day_started.connect(open_morning)
	Hra.screen_requested.connect(_on_screen)

	if auto_menu:
		Settings.apply(Settings.load(), get_tree())
	if Hra.s:
		_on_state_loaded()
	game.visible = in_game
	if auto_menu and Snimek.arg("hra").is_empty():
		_boot_menu.call_deferred()

func _root() -> Control:
	var c := Control.new()
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.theme = UiTheme.get_theme()
	add_child(c)
	return c

## Po spuštění: za nabídkou běží (zastavená) scéna poslední uložené nebo nové hry.
func _boot_menu() -> void:
	if Hra.s == null:
		var state: GameState = null
		var last := Menu.latest_save()
		var m := UiKit.rules_with(["saves"], "load_slot")
		if m and not last.is_empty():
			state = m.call("load_slot", last.slot)
		_backdrop = true
		Hra.start(state if state else GameState.fresh())
		_backdrop = false
	to_main_menu()

# ---------- okna ----------

func top() -> UiWindow:
	return stack.back() if not stack.is_empty() else null

func open(w: UiWindow) -> UiWindow:
	if stack.is_empty():
		_resume = Hra.running
	w.hud = self
	w.closed.connect(_on_closed)
	stack.append(w)
	_windows.add_child(w)
	Hra.running = false
	_update_visibility()
	return w

func _on_closed(w: UiWindow) -> void:
	stack.erase(w)
	w.hide()
	if stack.is_empty():
		if in_game and Hra.s:
			Hra.running = _resume
		if not _stories.is_empty():
			_next_story.call_deferred()
	else:
		top().focus_first.call_deferred()
	_update_visibility()

func close_all(keep_surviving := false) -> void:
	var list := stack.duplicate()
	list.reverse()
	for w: UiWindow in list:
		if not (keep_surviving and w.survives_reload):
			w.close()

func _update_visibility() -> void:
	var covered := false
	var dialog := false
	for w in stack:
		covered = covered or w.hides_hud
		dialog = dialog or w.get_script().resource_path.ends_with("dialog_view.gd")
	game.visible = in_game and not covered
	actions.visible = stack.is_empty()
	_hint.visible = stack.is_empty()
	toasts.visible = not covered or not in_game
	overlay.visible = stack.is_empty() or dialog

func _window(script: String) -> UiWindow:
	return load("res://scripts/ui/" + script + ".gd").new()

func open_menu(kind: String) -> UiWindow:
	var m: UiWindow = Menu.new()
	m.set("kind", kind)
	return open(m)

func confirm(question: String, yes_text: String, on_yes: Callable) -> UiWindow:
	var m: UiWindow = Menu.new()
	m.set("kind", "confirm")
	m.set("question", question)
	m.set("yes_text", yes_text)
	m.set("on_yes", on_yes)
	return open(m)

func open_settings() -> UiWindow:
	return open(_window("settings_view"))

func open_dialog(data: Dictionary) -> UiWindow:
	var w := _window("dialog_view")
	w.set("data", data)
	return open(w)

func open_morning(report: Array) -> UiWindow:
	# obraz vyslaný během ranního výpočtu se ukáže až po zprávě, nepřekryje ji ani se pod ní neztratí
	for other: UiWindow in stack.duplicate():
		if other.get("scene_key") != null:
			_stories.append(str(other.get("scene_key")))
			other.close()
	var w := _window("morning_view")
	w.set("day", Hra.s.day if Hra.s else 2)
	w.set("report", report)
	return open(w)

func open_death(why: String) -> UiWindow:
	var w := _window("death_view")
	w.set("why", why)
	return open(w)

## První den se ještě nestaví a osada není: panely O a B jsou zavřené (mapa zůstává).
func _escaping() -> bool:
	return Hra.s != null and Escape.active(Hra.s)

func open_osada() -> UiWindow:
	if _escaping():
		return null
	return open(_window("osada_view"))

## Režim stavění; tool = "nabytek" | "plosina" | "strecha" | "kabely" | "bourat".
func open_editor(tool := "nabytek") -> UiWindow:
	if _escaping():
		return null
	if EditorMode.is_active():
		return EditorMode.active
	var w := EditorMode.new()
	w.start_tool = tool
	return open(w)

func open_trade() -> UiWindow:
	return open(_window("trade_view"))

## Obraz příběhu; null, když pro něj nejsou texty.
func open_story(key: String) -> UiWindow:
	var w := _window("story_view")
	var pages: Array[String] = w.call("load_pages", key)
	if pages.is_empty():
		w.free()
		return null
	w.set("scene_key", key)
	w.set("pages", pages)
	return open(w)

func open_shelf(item_id: String) -> UiWindow:
	var w := _window("shelf_view")
	w.set("item_id", item_id)
	return open(w)

func open_food() -> UiWindow:
	return open(_window("food_view"))

func open_map() -> UiWindow:
	var w := _window("map_view")
	w.set("goal", minimap.goal)
	return open(w)

func _on_screen(screen: String) -> void:
	if screen == "osada":
		open_osada()
	elif screen == "stavba":
		open_editor()
	elif screen == "kabely":
		open_editor("kabely")
	elif screen == "obchod":
		open_trade()
	elif screen.begins_with("obraz:"):
		# při jiném okně počká; ranní zpráva, která přijde hned po něm, ho odsune (open_morning)
		_stories.append(screen.trim_prefix("obraz:"))
		_next_story()
	elif screen.begins_with("regal:"):
		var id := screen.trim_prefix("regal:")
		if Hra.s and not Hra.s.find_item(id).is_empty():
			open_shelf(id)

func _next_story() -> void:
	while stack.is_empty() and not _stories.is_empty():
		open_story(_stories.pop_front())

# ---------- hra a ukládání ----------

func to_main_menu() -> void:
	in_game = false
	_stories.clear()
	close_all()
	Hra.cancel_action()
	Hra.running = false
	toasts.clear()
	open_menu("main")

func new_game(skip_escape: bool) -> void:
	_stories.clear()
	close_all()
	Hra.start(GameState.fresh() if skip_escape else Escape.new_game())

func load_game(slot: Variant) -> void:
	var m := UiKit.rules_with(["saves"], "load_slot")
	var state: GameState = m.call("load_slot", slot) if m else null
	if state:
		_start(state)
	else:
		toasts.push("Uloženou hru nejde načíst.")

func _start(state: GameState) -> void:
	_stories.clear()
	close_all()
	Hra.start(state)

func save_game() -> void:
	var m := UiKit.rules_with(["saves"], "save")
	var ok: bool = m != null and Hra.s != null and Hra.s.phase != "sleep" and m.call("save", Hra.s, Menu.SAVE_SLOT)
	toasts.push("Hra uložena." if ok else "Uložit se nepodařilo.")

func _on_state_loaded() -> void:
	overlay.reset()
	status.reset()
	toasts.clear()
	_hurt = 0.0
	_warned_day = -1
	MiniMap.seen.clear()
	if auto_menu:
		Hra.s.fast = bool(Settings.load().fast)
	if not _backdrop:
		in_game = true
		_resume = true
		close_all(true)
		if not stack.is_empty():
			Hra.running = false
	_refresh()
	_update_visibility()

# ---------- průběžně ----------

func _refresh() -> void:
	if Hra.s == null:
		return
	MiniMap.discover(Hra.s)
	status.refresh()
	_hint.text = "M  Mapa\nEsc  Nabídka" if _escaping() else "B  Stavění\nO  Osada\nM  Mapa\nEsc  Nabídka"
	var g := Hra.goal()
	goal_card.show_goal(g)
	overlay.goal = g
	minimap.goal = g

func _process(dt: float) -> void:
	_fade_hurt(dt)
	if Hra.s == null or not in_game:
		return
	_goal_t -= dt
	if _goal_t <= 0.0:
		_goal_t = GOAL_EVERY
		_refresh()
		if Hra.s.is_day() and Hra.s.day_part() >= Balance.WARN_AT and _warned_day != Hra.s.day:
			_warned_day = Hra.s.day
			toasts.push("Slunce klesá, vrať se nahoru.", true)
	var food := false
	for k in UiKit.FOOD_KEYS:
		food = food or Hra.s.count(k) > 0
	actions.update(Hra.offers(), food)

func _on_hurt(amount: float, why: String) -> void:
	_hurt = clampf(_hurt + 0.35 + amount * 0.02, 0.0, 1.0)
	_hurt_text.text = why

func _fade_hurt(dt: float) -> void:
	_vignette.visible = _hurt > 0.0
	_hurt_text.visible = _hurt > 0.0
	if _hurt > 0.0:
		(_vignette.material as ShaderMaterial).set_shader_parameter("amount", _hurt)
		_hurt_text.modulate.a = clampf(_hurt * 3.0, 0.0, 1.0)
		_hurt = maxf(0.0, _hurt - dt * 0.4)

# ---------- klávesy ----------

func _input(event: InputEvent) -> void:
	var k := event as InputEventKey
	if k == null or not k.pressed or k.echo or stack.is_empty():
		return
	if k.keycode == KEY_ESCAPE:
		top().escape()
		get_viewport().set_input_as_handled()
	elif top().key(k):
		get_viewport().set_input_as_handled()

func _unhandled_key_input(event: InputEvent) -> void:
	var k := event as InputEventKey
	if not stack.is_empty():
		get_viewport().set_input_as_handled()   # hra pod oknem klávesy nedostane
		return
	if k == null or not k.pressed or k.echo or not in_game or Hra.s == null:
		return
	if handle_game_key(k):
		get_viewport().set_input_as_handled()

func handle_game_key(k: InputEventKey) -> bool:
	if k.keycode == KEY_ESCAPE:
		open_menu("pause")
		return true
	if not Hra.running:   # jiný díl (editor) drží čas: jeho klávesy mu nebereme
		return false
	match k.physical_keycode:
		KEY_E: actions.trigger(0)
		KEY_1, KEY_2, KEY_3, KEY_4: actions.trigger(k.physical_keycode - KEY_1 + 1)
		KEY_J: open_food()
		KEY_O: open_osada()
		KEY_B: open_editor()
		KEY_M: open_map()
		_: return false
	return true
