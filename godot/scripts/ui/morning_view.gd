extends UiWindow
## Noc → ráno: černá a ranní zpráva jako list papíru.

var day := 2
var report: Array = []
var _age := 0.0

func _init() -> void:
	super()
	survives_reload = true
	hides_hud = true

func _ready() -> void:
	var black := dim(0.0)
	black.color = Color(0.015, 0.022, 0.028, 1.0)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(center)
	var paper := UiKit.panel("PaperPanel", false)
	paper.material = UiKit.paper_grain()
	paper.custom_minimum_size.x = 660
	center.add_child(paper)
	var col := UiKit.vbox(10)
	paper.add_child(col)
	var head := UiKit.label("Den %d" % day, "PaperHeading")
	head.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(head)
	var sub := UiKit.label("Ranní zpráva", "PaperMuted")
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	col.add_child(sub)
	col.add_child(_rule())
	var scroll := ScrollContainer.new()
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	var lines := UiKit.vbox(12)
	lines.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(lines)
	for line: Variant in (report if not report.is_empty() else ["Klidná noc. Nic se nestalo."]):
		var row := UiKit.hbox(12)
		var bullet := UiKit.label("—", "PaperMuted")
		bullet.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		bullet.add_theme_font_size_override("font_size", 20)
		row.add_child(bullet)
		row.add_child(UiKit.label(str(line), "PaperLabel", true))
		lines.add_child(row)
	col.add_child(scroll)
	lines.minimum_size_changed.connect(func() -> void: scroll.custom_minimum_size.y = minf(lines.get_combined_minimum_size().y, 420))
	col.add_child(_rule())
	var ok := UiKit.button("Vstát  ·  libovolná klávesa", close, "PrimaryButton")
	ok.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	col.add_child(ok)
	default_focus = ok
	paper.modulate.a = 0.0
	create_tween().tween_property(paper, "modulate:a", 1.0, 0.8).set_delay(0.3)
	create_tween().tween_property(black, "color:a", 0.9, 1.4).set_delay(0.6)
	super()

func _rule() -> ColorRect:
	var r := ColorRect.new()
	r.color = Color(UiTheme.INK_SOFT, 0.45)
	r.custom_minimum_size.y = 2
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r

func _process(dt: float) -> void:
	_age += dt

func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT and _age > 0.4:
		close()

func key(_event: InputEventKey) -> bool:
	if _age > 0.4:   # ať zprávu nezavře klávesa ještě držená z večera
		close()
	return true
