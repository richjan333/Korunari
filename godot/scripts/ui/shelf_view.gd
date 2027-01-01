extends UiWindow
## Regál: batoh ↔ regál. Klik přesune 1, Shift+klik všechno. Přesun dělají pravidla (store/take).

const MODULES := ["survival", "gather"]

var item_id := ""
var _cols: Array[VBoxContainer] = []
var _weight: Label

func _ready() -> void:
	dim(0.4)
	var col := centered("Regál", 880)
	var two := UiKit.hbox(20)
	col.add_child(two)
	for title: String in ["Batoh", "V regálu"]:
		var side := UiKit.vbox(8)
		side.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var head := UiKit.hbox()
		var l := UiKit.label(title, "SubheadLabel")
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		head.add_child(l)
		if title == "Batoh":
			_weight = UiKit.label("", "MutedLabel")
			head.add_child(_weight)
		side.add_child(head)
		var scroll := ScrollContainer.new()
		scroll.custom_minimum_size = Vector2(0, 400)
		scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		scroll.follow_focus = true
		var list := UiKit.vbox(6)
		list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		scroll.add_child(list)
		side.add_child(scroll)
		two.add_child(side)
		_cols.append(list)
	var hint := "Klik přesune 1 kus  ·  Shift+klik všechno"
	if UiKit.rules_with(MODULES, "store") == null or UiKit.rules_with(MODULES, "take") == null:
		hint = "Přesouvání zatím nejde."
	col.add_child(UiKit.label(hint, "MutedLabel"))
	_fill()
	for list in _cols:
		if default_focus == null and list.get_child_count() > 0 and list.get_child(0) is Button:
			default_focus = list.get_child(0)
	super()

func _goods() -> Dictionary:
	var found := Hra.s.find_item(item_id)
	return found.item.data.get("goods", {}) if not found.is_empty() else {}

func _fill(refocus := "") -> void:
	for side in 2:
		var list := _cols[side]
		for c in list.get_children():
			list.remove_child(c)
			c.queue_free()
		var src: Dictionary = Hra.s.bag if side == 0 else _goods()
		var can := UiKit.rules_with(MODULES, "store" if side == 0 else "take") != null
		for k: String in Balance.GOODS:
			var n := int(src.get(k, 0))
			if n <= 0:
				continue
			var b := UiKit.button("", Callable())
			b.name = "%d_%s" % [side, k]
			b.disabled = not can
			b.pressed.connect(func() -> void: move(k, side == 0, Input.is_key_pressed(KEY_SHIFT)))
			b.custom_minimum_size.y = 44
			var h := UiKit.hbox(10)
			h.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
			h.offset_left = 14
			h.offset_right = -14
			var nm := UiKit.label(UiKit.good_name(k))
			nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			nm.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
			h.add_child(nm)
			var count := UiKit.label("%d %s" % [n, Balance.GOODS[k][1]], "StrongLabel")
			count.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
			h.add_child(count)
			var arrow := UiKit.label("›" if side == 0 else "‹", "SubheadLabel")
			arrow.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
			arrow.add_theme_font_size_override("font_size", 28)
			h.add_child(arrow)
			if side == 1:
				h.move_child(arrow, 0)
			b.add_child(h)
			list.add_child(b)
			if b.name == refocus:
				_focus.call_deferred(b)
		if list.get_child_count() == 0:
			list.add_child(UiKit.label("Batoh je prázdný." if side == 0 else "Regál je prázdný.", "MutedLabel"))
	var w := UiKit.pack_weight(Hra.s)
	_weight.text = "%s z %d kg" % [UiKit.kg(w), int(Balance.PACK_LIMIT)]
	_weight.add_theme_color_override("font_color", UiTheme.DANGER if w > Balance.PACK_LIMIT + 0.001 else UiTheme.MUTED)

func _focus(b: Button) -> void:
	if b.is_inside_tree():
		b.grab_focus()

func move(k: String, to_shelf: bool, all: bool) -> void:
	var fn := "store" if to_shelf else "take"
	var m := UiKit.rules_with(MODULES, fn)
	var src: Dictionary = Hra.s.bag if to_shelf else _goods()
	var have := int(src.get(k, 0))
	if m == null or have <= 0:
		return
	m.call(fn, Hra.s, item_id, k, have if all else 1)
	Hra.bag_changed.emit()
	_fill("%d_%s" % [0 if to_shelf else 1, k])
