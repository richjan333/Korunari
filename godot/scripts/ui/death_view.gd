extends UiWindow
## Smrt: ztmavení a důvod; samo zmizí. Načtení ranní zálohy dělají pravidla.

const SHOW_TIME := 3.6

var why := ""
var _age := 0.0

func _init() -> void:
	super()
	survives_reload = true
	hides_hud = true

func _ready() -> void:
	var black := dim(0.0)
	black.color = Color(0.03, 0.01, 0.01, 0.55)
	create_tween().tween_property(black, "color:a", 0.96, 1.2)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(center)
	var col := UiKit.vbox(16)
	center.add_child(col)
	var head := UiKit.label("Nepřežil jsi", "TitleLabel")
	head.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	head.add_theme_font_size_override("font_size", 72)
	head.add_theme_color_override("font_color", UiTheme.DANGER)
	col.add_child(head)
	var reason := UiKit.label(why)
	reason.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	reason.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	reason.custom_minimum_size.x = 620
	reason.add_theme_font_size_override("font_size", 24)
	col.add_child(reason)
	var hint := UiKit.label("Den začne znovu od rána.", "MutedLabel")
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(hint)

func _process(dt: float) -> void:
	_age += dt
	if _age >= SHOW_TIME:
		close()

func escape() -> void:
	if _age > 1.0:
		close()

func key(_event: InputEventKey) -> bool:
	escape()
	return true
