extends UiWindow
## Hlavní menu, pauza, načtení a potvrzení. kind: "main", "pause", "load", "confirm".

const SAVE_SLOT := "rucni"

var kind := "main"
var question := ""            ## jen confirm
var yes_text := ""
var on_yes := Callable()
var items := {}               ## název → tlačítko

static func saves_list() -> Array:
	var m := UiKit.rules_with(["saves"], "list")
	return m.call("list") if m else []

## Nejnovější platné uložení nebo {}.
static func latest_save() -> Dictionary:
	var best := {}
	for e: Dictionary in saves_list():
		if e.get("ok", false) and (best.is_empty() or e.get("time_unix", 0) > best.get("time_unix", 0)):
			best = e
	return best

func _ready() -> void:
	match kind:
		"main": _build_main()
		"pause": _build_pause()
		"load": _build_load()
		"confirm": _build_confirm()
	super()

func _item(col: Control, id: String, text: String, cb: Callable, note := "", disabled := false) -> Button:
	var b: Button
	if note.is_empty():
		b = UiKit.button(text, cb, "BigButton")
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	else:
		var v := UiKit.vbox(-4)
		var l := UiKit.label(text, "StrongLabel")
		l.add_theme_font_size_override("font_size", 22)
		if disabled:
			l.add_theme_color_override("font_color", Color("#8D897A"))
		v.add_child(l)
		v.add_child(UiKit.label(note, "MutedLabel"))
		b = UiKit.card_button(v, cb, "BigButton", Vector2(26, 9))
	b.disabled = disabled
	col.add_child(b)
	items[id] = b
	return b

func _build_main() -> void:
	hides_hud = true
	# scéna za menu zůstává vidět, jen vlevo ztmavne pod textem
	var g := Gradient.new()
	g.offsets = PackedFloat32Array([0.0, 0.34, 0.62, 1.0])
	g.colors = PackedColorArray([Color(0.05, 0.07, 0.05, 0.95), Color(0.05, 0.07, 0.05, 0.82), Color(0.05, 0.07, 0.05, 0.2), Color(0.05, 0.07, 0.05, 0.05)])
	var tex := GradientTexture2D.new()
	tex.gradient = g
	tex.width = 512
	tex.height = 4
	var shade := TextureRect.new()
	shade.texture = tex
	shade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	shade.stretch_mode = TextureRect.STRETCH_SCALE
	shade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(shade)

	var col := UiKit.vbox(12)
	col.set_anchors_and_offsets_preset(Control.PRESET_LEFT_WIDE)
	col.offset_left = 130
	col.offset_right = 130 + 440
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	add_child(col)
	col.add_child(UiKit.label("Korunáři", "TitleLabel"))
	var sub := UiKit.label("Dole už není bezpečno.", "SubheadLabel")
	sub.add_theme_font_size_override("font_size", 22)
	col.add_child(sub)
	var gap := Control.new()
	gap.custom_minimum_size.y = 22
	col.add_child(gap)
	var last := latest_save()
	_item(col, "continue", "Pokračovat", func() -> void: hud.load_game(last.slot), "Den %d  ·  %s" % [last.day, _when(last)] if not last.is_empty() else "Žádná uložená hra", last.is_empty())
	_item(col, "new", "Nová hra", _new_game)
	var skip := CheckButton.new()
	skip.text = "Přeskočit útěk (začít dnem 2)"
	skip.button_pressed = false
	skip.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	col.add_child(skip)
	items["skip"] = skip
	_item(col, "load", "Načíst", func() -> void: hud.open_menu("load"), "", saves_list().is_empty())
	_item(col, "settings", "Nastavení", func() -> void: hud.open_settings())
	_item(col, "quit", "Konec", func() -> void: get_tree().quit())
	default_focus = items["continue" if not last.is_empty() else "new"]
	var help := UiKit.label("Šipky a Enter, nebo myš", "MutedLabel")
	help.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	help.position += Vector2(130, -34)
	add_child(help)

func _new_game() -> void:
	var skip: bool = (items["skip"] as CheckButton).button_pressed
	var go := func() -> void: hud.new_game(skip)
	if latest_save().is_empty():
		go.call()
	else:
		hud.confirm("Začít novou hru? Uložená hra se časem přepíše.", "Začít novou hru", go)

func _build_pause() -> void:
	dim(0.5)
	var col := centered("", 420)
	var head := UiKit.label("Pauza", "HeadingLabel")
	head.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(head)
	col.add_child(HSeparator.new())
	var can_save := UiKit.rules_with(["saves"], "save") != null and Hra.s != null and Hra.s.phase != "sleep"
	var back := _item(col, "resume", "Zpět do hry", close)
	_item(col, "save", "Uložit", func() -> void: hud.save_game(), "", not can_save)
	_item(col, "load", "Načíst", func() -> void: hud.open_menu("load"), "", saves_list().is_empty())
	_item(col, "settings", "Nastavení", func() -> void: hud.open_settings())
	_item(col, "main", "Do hlavní nabídky", func() -> void: hud.confirm("Vrátit se do hlavní nabídky? Neuložený postup se ztratí.", "Do nabídky", func() -> void: hud.to_main_menu()))
	_item(col, "quit", "Konec", func() -> void: hud.confirm("Ukončit hru? Neuložený postup se ztratí.", "Ukončit", func() -> void: get_tree().quit()))
	for b: Button in items.values():
		b.alignment = HORIZONTAL_ALIGNMENT_CENTER
	default_focus = back

func _build_load() -> void:
	dim(0.65)
	var col := centered("Načíst hru", 620)
	var list := saves_list()
	list.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.get("time_unix", 0) > b.get("time_unix", 0))
	for e: Dictionary in list:
		var ok: bool = e.get("ok", false)
		var slot: Variant = e.slot
		var title := "Den %d" % e.get("day", 0) if ok else "Poškozené uložení"
		_item(col, str(slot), title, func() -> void: hud.load_game(slot), "%s  ·  %s" % [str(slot), _when(e)], not ok)
	if list.is_empty():
		col.add_child(UiKit.label("Žádná uložená hra.", "MutedLabel"))

func _when(e: Dictionary) -> String:
	var t := int(e.get("time_unix", 0))
	if t <= 0:
		return "neznámý čas"
	var d := Time.get_datetime_dict_from_unix_time(t + int(Time.get_time_zone_from_system().bias) * 60)
	return "%d. %d. %d  %d:%02d" % [d.day, d.month, d.year, d.hour, d.minute]

func _build_confirm() -> void:
	dim(0.6)
	var col := centered("", 560)
	var l := UiKit.label(question, "", true)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.custom_minimum_size.x = 480
	l.add_theme_font_size_override("font_size", 21)
	col.add_child(l)
	var row := UiKit.hbox(14)
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	var no := UiKit.button("Zpět", close)
	var yes := UiKit.button(yes_text, func() -> void:
		close()
		on_yes.call(), "PrimaryButton")
	row.add_child(no)
	row.add_child(yes)
	col.add_child(row)
	items["no"] = no
	items["yes"] = yes
	default_focus = no

## Z hlavní nabídky se Escapem neodchází.
func escape() -> void:
	if kind != "main":
		close()
