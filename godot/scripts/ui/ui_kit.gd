class_name UiKit
## Drobné stavební kameny rozhraní a přístup k pravidlům, která ještě nemusí existovat.

## Náhradní moduly pravidel pro demo a testy: jméno → Script (null = „neexistuje“).
static var overrides := {}

const ICON_DIR := "res://assets/ui/icons/"
const FOOD_KEYS: Array[String] = ["konzervy", "maso", "pecene", "korinky", "brambory"]

static var _grain: ShaderMaterial
static var _paper: ShaderMaterial

## Modul pravidel nebo null.
static func rules(name: String) -> Script:
	if overrides.has(name):
		return overrides[name]
	var path := "res://scripts/rules/%s.gd" % name
	return load(path) if ResourceLoader.exists(path) else null

## První z modulů, který má statickou funkci fn; jinak null.
static func rules_with(names: Array, fn: String) -> Script:
	for n: String in names:
		var m := rules(n)
		if m and Hra.has_static(m, fn):
			return m
	return null

static func grain() -> ShaderMaterial:
	if not _grain:
		_grain = ShaderMaterial.new()
		_grain.shader = load("res://scripts/ui/shaders/grain.gdshader")
	return _grain

## Papír snese jen jemné zrno, jinak hučí.
static func paper_grain() -> ShaderMaterial:
	if not _paper:
		_paper = grain().duplicate() as ShaderMaterial
		_paper.set_shader_parameter("strength", 0.025)
		_paper.set_shader_parameter("weave", 0.01)
	return _paper

static func label(text: String, variation := "", wrap := false) -> Label:
	var l := Label.new()
	l.text = text
	l.theme_type_variation = variation
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return l

static func panel(variation := "", textured := true) -> PanelContainer:
	var p := PanelContainer.new()
	p.theme_type_variation = variation
	if textured:
		p.material = grain()
	return p

static func hbox(gap := 10) -> HBoxContainer:
	var b := HBoxContainer.new()
	b.add_theme_constant_override("separation", gap)
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return b

static func vbox(gap := 10) -> VBoxContainer:
	var b := VBoxContainer.new()
	b.add_theme_constant_override("separation", gap)
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return b

static func button(text: String, cb: Callable, variation := "") -> Button:
	var b := Button.new()
	b.text = text
	b.theme_type_variation = variation
	if cb.is_valid():
		b.pressed.connect(cb)
	return b

static func icon(name: String, size: int, color := UiTheme.TEXT) -> TextureRect:
	var r := TextureRect.new()
	r.texture = load(ICON_DIR + name + ".svg")
	r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	r.custom_minimum_size = Vector2(size, size)
	r.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	r.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	r.modulate = color
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r

## Vyobrazení klávesy.
static func keycap(key: String) -> PanelContainer:
	var p := panel("KeyPanel", false)
	var l := label(key, "StrongLabel")
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.custom_minimum_size.x = 13
	l.add_theme_font_size_override("font_size", 15)
	l.add_theme_color_override("font_color", UiTheme.AMBER)
	p.add_child(l)
	p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return p

static func good_name(key: String) -> String:
	return Balance.GOODS[key][0] if Balance.GOODS.has(key) else key.capitalize()

static func person_name(who: String) -> String:
	if who == "player":
		return "Ty"
	var p: Dictionary = Hra.s.person(who) if Hra.s else {}
	return str(p.get("name", who.capitalize()))

static func pack_weight(s: GameState) -> float:
	var w := 0.0
	for k: String in Balance.WEIGHT:
		w += s.count(k) * float(Balance.WEIGHT[k])
	return w

static func kg(v: float) -> String:
	return ("%.1f" % v).replace(".", ",")

## Zásoby ve všech regálech dohromady.
static func shelf_goods(s: GameState) -> Dictionary:
	var out := {}
	for e in s.items_of("shelf"):
		var g: Dictionary = e.item.data.get("goods", {})
		for k: String in g:
			out[k] = int(out.get(k, 0)) + int(g[k])
	return out

static func clock_text(seconds: float) -> String:
	var t := maxi(0, int(ceil(seconds)))
	return "%d:%02d" % [t / 60, t % 60]

## Tlačítko s vlastním obsahem (klávesa, dva řádky…); velikost se řídí obsahem.
class CardButton extends Button:
	var content: Control
	var pad := Vector2.ZERO

	func _ready() -> void:
		content.minimum_size_changed.connect(fit)
		fit.call_deferred()

	func fit() -> void:
		custom_minimum_size = content.get_combined_minimum_size() + pad * 2.0

static func card_button(content: Control, cb: Callable, variation := "", pad := Vector2(14, 8)) -> Button:
	var b := CardButton.new()
	b.theme_type_variation = variation
	b.content = content
	b.pad = pad
	if cb.is_valid():
		b.pressed.connect(cb)
	content.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	content.offset_left = pad.x
	content.offset_right = -pad.x
	content.offset_top = pad.y
	content.offset_bottom = -pad.y
	ignore_mouse(content)
	b.add_child(content)
	return b

static func ignore_mouse(n: Node) -> void:
	if n is Control:
		(n as Control).mouse_filter = Control.MOUSE_FILTER_IGNORE
	for c in n.get_children():
		ignore_mouse(c)
