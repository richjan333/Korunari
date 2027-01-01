extends UiWindow
## Obraz příběhu: stránky textu na klidném ztmaveném pozadí; klávesa nebo klik jde dál. Čas stojí.

const TEXTS := "res://scripts/rules/story_texts.gd"

var scene_key := ""
var pages: Array[String] = []
var page := 0
var _text: Label
var _foot: Label
var _fade: Tween

## Stránky obrazu; prázdné, když texty (ještě) nejsou.
static func load_pages(key_: String) -> Array[String]:
	var out: Array[String] = []
	var texts := UiKit.rules("story_texts")
	if texts == null and ResourceLoader.exists(TEXTS):
		texts = load(TEXTS)
	if texts:
		out.assign(texts.call("scene", key_))
	return out

func _init() -> void:
	super()
	hides_hud = true

func _ready() -> void:
	dim(0.9)
	if pages.is_empty():
		pages = load_pages(scene_key)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(center)
	_text = UiKit.label("", "PaperHeading")
	_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_text.custom_minimum_size.x = 980
	_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_text.add_theme_font_size_override("font_size", 38)
	_text.add_theme_color_override("font_color", UiTheme.TEXT)
	_text.add_theme_constant_override("line_spacing", 10)
	center.add_child(_text)
	_foot = UiKit.label("", "MutedLabel")
	_foot.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	_foot.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_foot.offset_bottom = -54
	_foot.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	add_child(_foot)
	if pages.is_empty():
		close.call_deferred()
		return
	_show()

func focus_first() -> void:
	pass

func _show() -> void:
	_text.text = pages[page]
	_foot.text = "%s  ·  %d / %d" % ["Klikni nebo stiskni klávesu" if page < pages.size() - 1 else "Klikni a vrať se do hry", page + 1, pages.size()]
	if _fade:
		_fade.kill()
	_text.modulate.a = 0.0
	_fade = create_tween()
	_fade.tween_property(_text, "modulate:a", 1.0, 0.7)

func next() -> void:
	if page >= pages.size() - 1:
		close()
		return
	page += 1
	_show()

func escape() -> void:
	next()

func key(_event: InputEventKey) -> bool:
	next()
	return true

func _gui_input(event: InputEvent) -> void:
	var b := event as InputEventMouseButton
	if b and b.pressed and b.button_index == MOUSE_BUTTON_LEFT:
		accept_event()
		next()
