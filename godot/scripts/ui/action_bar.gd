extends VBoxContainer
## Nabídka akcí dole: hlavní (E), další (1–4) a jídlo (J). Nedostupná je šedá a říká proč.

signal food_requested

const MAX_EXTRA := 4

var offers: Array[GameAction] = []
var buttons: Array[Button] = []    ## v pořadí nabídky: [E, 1, 2, 3, 4]
var _extra: HBoxContainer
var _main: HBoxContainer
var _sig := "?"

func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_theme_constant_override("separation", 10)
	alignment = BoxContainer.ALIGNMENT_END
	set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	offset_top = -220
	offset_bottom = -20

func _ready() -> void:
	_extra = UiKit.hbox(10)
	_extra.alignment = BoxContainer.ALIGNMENT_CENTER
	add_child(_extra)
	_main = UiKit.hbox(12)
	_main.alignment = BoxContainer.ALIGNMENT_CENTER
	add_child(_main)

func update(list: Array[GameAction], has_food: bool) -> void:
	offers = list.slice(0, MAX_EXTRA + 1)
	var sig := str(has_food)
	for a in offers:
		sig += "|%s;%s;%s" % [a.id, a.label, a.reason]
	if sig == _sig:
		return
	_sig = sig
	buttons.clear()
	for row: HBoxContainer in [_extra, _main]:
		for c in row.get_children():
			row.remove_child(c)
			c.queue_free()
	for i in offers.size():
		var b := _make(offers[i], "E" if i == 0 else str(i), i == 0, i)
		buttons.append(b)
		(_main if i == 0 else _extra).add_child(b)
	if has_food:
		var h := UiKit.hbox(8)
		h.add_child(UiKit.keycap("J"))
		h.add_child(UiKit.label("Najíst se", "StrongLabel"))
		var food := UiKit.card_button(h, func() -> void: food_requested.emit())
		food.focus_mode = Control.FOCUS_NONE
		food.size_flags_vertical = Control.SIZE_SHRINK_END
		_main.add_child(food)

func _make(a: GameAction, key: String, primary: bool, index: int) -> Button:
	var h := UiKit.hbox(12 if primary else 9)
	var cap := UiKit.keycap(key)
	h.add_child(cap)
	var col := UiKit.vbox(-2)
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	var l := UiKit.label(a.label, "StrongLabel")
	l.add_theme_font_size_override("font_size", 22 if primary else 16)
	col.add_child(l)
	if not a.ok():
		l.add_theme_color_override("font_color", Color("#9A9585"))
		cap.modulate = Color(1, 1, 1, 0.45)
		var why := UiKit.label(a.reason, "MutedLabel")
		why.add_theme_color_override("font_color", Color("#E2B47C"))
		why.add_theme_font_size_override("font_size", 15 if primary else 13)
		col.add_child(why)
	h.add_child(col)
	var b := UiKit.card_button(h, trigger.bind(index), "BigButton" if primary else "", Vector2(20, 9) if primary else Vector2(12, 6))
	b.disabled = not a.ok()
	b.focus_mode = Control.FOCUS_NONE   # šipky a mezerník patří pohybu
	b.size_flags_vertical = Control.SIZE_SHRINK_END
	return b

## Spustí akci z nabídky; u nedostupné Hra jen řekne důvod.
func trigger(i: int) -> void:
	if i >= 0 and i < offers.size():
		Hra.begin(offers[i])
