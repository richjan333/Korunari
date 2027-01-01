extends UiWindow
## Okno nastavení: změny platí hned, na disk se zapíšou při zavření.

var values := {}

func _ready() -> void:
	values = Settings.load()
	dim(0.55)
	var col := centered("Nastavení", 680)
	_section(col, "Obraz")
	_toggle(col, "Celá obrazovka", "fullscreen")
	_toggle(col, "Svislá synchronizace (VSync)", "vsync")
	var fps := OptionButton.new()
	for f in Settings.FPS_CHOICES:
		fps.add_item("%d FPS" % f if f > 0 else "Bez omezení")
	fps.select(maxi(0, Settings.FPS_CHOICES.find(int(values.max_fps))))
	fps.item_selected.connect(func(i: int) -> void: _change("max_fps", Settings.FPS_CHOICES[i]))
	_row(col, "Strop snímků", fps)
	var quality := OptionButton.new()
	for i in (Settings.QUALITY_NAMES.size() if Settings.has_quality() else 1):
		quality.add_item(Settings.QUALITY_NAMES[i])
	quality.select(mini(int(values.quality), quality.item_count - 1))
	quality.item_selected.connect(func(i: int) -> void: _change("quality", i))
	_row(col, "Kvalita grafiky", quality)
	_slider(col, "Velikost rozhraní", "ui_scale", 0.9, 1.3, 0.05)
	_section(col, "Zvuk")
	_slider(col, "Hudba", "music", 0.0, 1.0, 0.05)
	_slider(col, "Zvuky", "sfx", 0.0, 1.0, 0.05)
	_slider(col, "Prostředí", "ambient", 0.0, 1.0, 0.05)
	_section(col, "Hra")
	_toggle(col, "Zrychlený den (170 s)", "fast")
	super()

func _section(col: VBoxContainer, text: String) -> void:
	col.add_child(UiKit.label(text, "SubheadLabel"))

func _row(col: VBoxContainer, text: String, control: Control) -> void:
	var row := UiKit.hbox(16)
	var l := UiKit.label(text)
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(l)
	control.custom_minimum_size.x = 250
	control.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(control)
	row.custom_minimum_size.y = 36
	col.add_child(row)

func _toggle(col: VBoxContainer, text: String, k: String) -> void:
	var b := CheckButton.new()
	b.button_pressed = bool(values[k])
	b.text = "Zapnuto" if values[k] else "Vypnuto"
	b.toggled.connect(func(on: bool) -> void:
		b.text = "Zapnuto" if on else "Vypnuto"
		_change(k, on))
	_row(col, text, b)

func _slider(col: VBoxContainer, text: String, k: String, from: float, to: float, step: float) -> void:
	var box := UiKit.hbox(12)
	var sl := HSlider.new()
	sl.min_value = from
	sl.max_value = to
	sl.step = step
	sl.value = float(values[k])
	sl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var out := UiKit.label("%d %%" % roundi(sl.value * 100), "StrongLabel")
	out.custom_minimum_size.x = 56
	out.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	sl.value_changed.connect(func(v: float) -> void:
		out.text = "%d %%" % roundi(v * 100)
		# velikost rozhraní se použije až po puštění myši, jinak by posuvník utíkal pod kurzorem
		if k != "ui_scale" or not Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
			_change(k, v))
	sl.drag_ended.connect(func(_c: bool) -> void: _change(k, sl.value))
	box.add_child(sl)
	box.add_child(out)
	_row(col, text, box)

func _change(k: String, v: Variant) -> void:
	values[k] = v
	Settings.apply(values, get_tree())

func close() -> void:
	Settings.save(values)
	super()
