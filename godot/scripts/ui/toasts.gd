extends VBoxContainer
## Krátká hlášení nahoře uprostřed a varování před soumrakem.

const TIME := 4.0
const MAX := 4

func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_theme_constant_override("separation", 8)
	set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	offset_top = 132

func push(text: String, warning := false) -> void:
	for c in get_children():
		if c.get_meta("text") == text and not c.is_queued_for_deletion():
			remove_child(c)
			c.queue_free()
	var p := UiKit.panel("ChipPanel")
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	p.set_meta("text", text)
	if warning:
		p.add_theme_stylebox_override("panel", UiTheme.box(Color("#4A2E18F2"), UiTheme.AMBER, 2, 10, 24, 10, 12))
	var l := UiKit.label(text, "StrongLabel")
	if warning:
		l.add_theme_font_size_override("font_size", 24)
	if text.length() > 70:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = 620
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	p.add_child(l)
	add_child(p)
	while get_child_count() > MAX:
		var old := get_child(0)
		remove_child(old)
		old.queue_free()
	var tween := p.create_tween()
	tween.tween_interval(TIME * (1.6 if warning else 1.0))
	tween.tween_property(p, "modulate:a", 0.0, 0.5)
	tween.tween_callback(p.queue_free)

func clear() -> void:
	for c in get_children():
		remove_child(c)
		c.queue_free()
