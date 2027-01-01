extends PanelContainer
## Karta jediného aktuálního cíle.

var _title: Label
var _text: Label

func _ready() -> void:
	theme_type_variation = "CardPanel"
	material = UiKit.grain()
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	position = Vector2(16, 128)
	custom_minimum_size.x = 330
	var col := UiKit.vbox(4)
	add_child(col)
	_title = UiKit.label("Cíl", "SubheadLabel")
	col.add_child(_title)
	_text = UiKit.label("", "", true)
	_text.custom_minimum_size.x = 290
	col.add_child(_text)
	hide()

func show_goal(goal: Dictionary) -> void:
	visible = not goal.is_empty()
	if goal.is_empty():
		return
	var title := str(goal.get("title", ""))
	title = title if not title.is_empty() else "Cíl"
	var text := str(goal.get("text", ""))
	if title != _title.text or text != _text.text:
		_title.text = title
		_text.text = text
		reset_size()
