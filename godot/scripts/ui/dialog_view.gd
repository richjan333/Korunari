extends UiWindow
## Rozhovor (Hra.dialog): jméno, text, 1–4 odpovědi (klávesy 1–4). Esc zavře bez odpovědi.

var data := {}
var buttons: Array[Button] = []
var _chosen := false

func _ready() -> void:
	var shade := dim(0.22)
	shade.show()
	var holder := MarginContainer.new()
	holder.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	holder.add_theme_constant_override("margin_bottom", 34)
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(holder)
	var p := UiKit.panel("WindowPanel")
	p.custom_minimum_size.x = 900
	p.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	p.size_flags_vertical = Control.SIZE_SHRINK_END
	holder.add_child(p)
	var col := UiKit.vbox(12)
	p.add_child(col)
	col.add_child(UiKit.label(UiKit.person_name(str(data.get("who", ""))), "HeadingLabel"))
	var text := UiKit.label(str(data.get("text", "")), "", true)
	text.add_theme_font_size_override("font_size", 21)
	col.add_child(text)
	col.add_child(HSeparator.new())
	var options: Array = data.get("options", [])
	for i in mini(options.size(), 4):
		var o: Dictionary = options[i]
		var reason := str(o.get("reason", ""))
		var off := not reason.is_empty()
		var row := UiKit.hbox(12)
		var cap := UiKit.keycap(str(i + 1))
		row.add_child(cap)
		var l := UiKit.label(str(o.get("label", "")), "StrongLabel", true)
		l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		row.add_child(l)
		if off:
			cap.modulate.a = 0.5
			l.add_theme_color_override("font_color", Color("#9A9585"))
			var why := UiKit.label(reason, "MutedLabel", true)
			why.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
			why.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
			why.add_theme_color_override("font_color", Color("#D9B98A"))
			why.size_flags_stretch_ratio = 0.6
			row.add_child(why)
		var b := UiKit.card_button(row, choose.bind(i))
		b.disabled = off
		col.add_child(b)
		buttons.append(b)
	if options.is_empty():
		col.add_child(UiKit.button("Pokračovat", close, "PrimaryButton"))
	super()

## Spustí volbu právě jednou; nedostupnou vůbec.
func choose(i: int) -> void:
	var options: Array = data.get("options", [])
	if _chosen or i < 0 or i >= mini(options.size(), 4) or not str(options[i].get("reason", "")).is_empty():
		return
	_chosen = true
	var run: Callable = options[i].get("run", Callable())
	close()   # dřív než run: ten smí otevřít další rozhovor
	if run.is_valid():
		run.call()

func key(event: InputEventKey) -> bool:
	var i := event.physical_keycode - KEY_1
	if i < 0 or i > 3:
		i = event.physical_keycode - KEY_KP_1
	if i >= 0 and i <= 3:
		choose(i)
		return true
	return false
