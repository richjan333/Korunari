class_name UiWindow
extends Control
## Okno nad hrou (menu, dialog, panel). Zásobník drží HUD: dokud je nějaké otevřené, čas stojí.

signal closed(w: UiWindow)

var survives_reload := false   ## zůstane i po Hra.start (ranní zpráva, smrt)
var hides_hud := false         ## pod oknem se neukazuje herní rozhraní
var hud: CanvasLayer           ## nastaví HUD při otevření
var default_focus: Control
var _close_button: Button

func _init() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	process_mode = Node.PROCESS_MODE_ALWAYS

func dim(alpha: float) -> ColorRect:
	var c := ColorRect.new()
	c.color = Color(0.03, 0.045, 0.035, alpha)
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(c)
	return c

## Panel uprostřed obrazu s nadpisem; vrací sloupec pro obsah.
func centered(title: String, width: float, close_button := true) -> VBoxContainer:
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(center)
	var p := UiKit.panel("WindowPanel")
	p.custom_minimum_size.x = width
	center.add_child(p)
	var col := UiKit.vbox(14)
	p.add_child(col)
	if not title.is_empty():
		var head := UiKit.hbox()
		var h := UiKit.label(title, "HeadingLabel")
		h.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		head.add_child(h)
		if close_button:
			var x := UiKit.button("Zavřít  ·  Esc", close)
			x.add_theme_font_size_override("font_size", 15)
			x.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			head.add_child(x)
			_close_button = x
		col.add_child(head)
		col.add_child(HSeparator.new())
	return col

func _ready() -> void:
	focus_first.call_deferred()

func focus_first() -> void:
	if not is_inside_tree():
		return
	var target := default_focus if is_instance_valid(default_focus) else _find_button(self)
	if target == null:
		target = _close_button
	if target and target.is_visible_in_tree():
		target.grab_focus()

func _find_button(n: Node) -> Control:
	for c in n.get_children():
		if c is BaseButton and c != _close_button and not (c as BaseButton).disabled and not c.is_queued_for_deletion():
			return c
		var f := _find_button(c)
		if f:
			return f
	return null

## Esc; výchozí je zavřít.
func escape() -> void:
	close()

## Vlastní klávesy okna; true = spotřebováno.
func key(_event: InputEventKey) -> bool:
	return false

func close() -> void:
	if is_queued_for_deletion():
		return
	closed.emit(self)
	queue_free()
