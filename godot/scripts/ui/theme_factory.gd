class_name UiTheme
## Jediný zdroj vzhledu rozhraní: tmavé plátno a dřevo, jantar, teplý text. Červená jen pro nebezpečí.

const BG := Color("#202820")
const TEXT := Color("#F2E9D3")
const AMBER := Color("#F4BD60")
const DANGER := Color("#E0634A")
const MUTED := Color("#BDB39A")
const EDGE := Color("#6E5B3B")        ## mosazná linka
const DEEP := Color("#141A15")
const WOOD := Color("#352A1D")
const PAPER := Color("#EADFC1")
const INK := Color("#2C2217")
const INK_SOFT := Color("#6B5336")

const FONT_DIR := "res://assets/ui/fonts/"

static var _theme: Theme

static func font_text() -> Font:
	return load(FONT_DIR + "NotoSans-Regular.ttf")

static func font_bold() -> Font:
	return load(FONT_DIR + "NotoSans-SemiBold.ttf")

static func font_title() -> Font:
	return load(FONT_DIR + "NotoSerifDisplay-SemiBold.ttf")

static func box(bg: Color, border := Color.TRANSPARENT, width := 0, radius := 8, pad_x := 0, pad_y := 0, shadow := 0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.border_color = border
	s.set_border_width_all(width)
	s.set_corner_radius_all(radius)
	s.content_margin_left = pad_x
	s.content_margin_right = pad_x
	s.content_margin_top = pad_y
	s.content_margin_bottom = pad_y
	if shadow > 0:
		s.shadow_size = shadow
		s.shadow_color = Color(0, 0, 0, 0.35)
		s.shadow_offset = Vector2(0, shadow * 0.3)
	return s

static func get_theme() -> Theme:
	if _theme:
		return _theme
	var t := Theme.new()
	t.default_font = font_text()
	t.default_font_size = 18

	# --- texty ---
	t.set_color("font_color", "Label", TEXT)
	_label(t, "TitleLabel", font_title(), 104, TEXT)
	_label(t, "HeadingLabel", font_title(), 34, TEXT)
	_label(t, "SubheadLabel", font_bold(), 19, AMBER)
	_label(t, "StrongLabel", font_bold(), 18, TEXT)
	_label(t, "MutedLabel", font_text(), 15, MUTED)
	_label(t, "DangerLabel", font_bold(), 17, DANGER)
	_label(t, "PaperHeading", font_title(), 56, INK)
	_label(t, "PaperLabel", font_text(), 20, INK)
	_label(t, "PaperMuted", font_bold(), 15, INK_SOFT)

	# --- panely ---
	var panel := box(Color(BG, 0.94), EDGE, 1, 10, 18, 14, 14)
	t.set_stylebox("panel", "PanelContainer", panel)
	t.set_stylebox("panel", "Panel", panel)
	_panel(t, "WindowPanel", box(Color(BG, 0.97), EDGE, 2, 14, 34, 28, 30))
	var bar := box(Color(DEEP, 0.9), EDGE, 0, 0, 20, 8, 10)
	bar.border_width_bottom = 2
	_panel(t, "BarPanel", bar)
	_panel(t, "ChipPanel", box(Color(DEEP, 0.86), Color(EDGE, 0.8), 1, 8, 10, 5, 4))
	_panel(t, "KeyPanel", box(WOOD, Color(AMBER, 0.75), 1, 5, 7, 0))
	_panel(t, "RowPanel", box(Color(DEEP, 0.75), Color(EDGE, 0.5), 1, 8, 14, 9))
	_panel(t, "PaperPanel", box(PAPER, Color("#8A6E45"), 2, 4, 52, 38, 34))
	var card := box(Color(BG, 0.94), EDGE, 1, 10, 18, 14, 10)
	card.border_width_left = 4
	card.border_color = Color("#A98544")
	_panel(t, "CardPanel", card)

	# --- tlačítka ---
	_button(t, "Button", box(WOOD, EDGE, 1, 8, 18, 9), box(Color("#483824"), AMBER, 1, 8, 18, 9), box(Color("#2A2116"), AMBER, 1, 8, 18, 9), box(Color("#262A24"), Color("#4A473B"), 1, 8, 18, 9))
	t.set_font("font", "Button", font_bold())
	t.set_font_size("font_size", "Button", 18)
	var focus := box(Color.TRANSPARENT, AMBER, 2, 10)
	focus.draw_center = false
	focus.set_expand_margin_all(3)
	t.set_stylebox("focus", "Button", focus)
	t.set_type_variation("BigButton", "Button")
	_button(t, "BigButton", box(Color(WOOD, 0.88), EDGE, 1, 8, 26, 13), box(Color("#4B3A25"), AMBER, 1, 8, 26, 13), box(Color("#2A2116"), AMBER, 1, 8, 26, 13), box(Color(BG, 0.6), Color("#454237"), 1, 8, 26, 13))
	t.set_font_size("font_size", "BigButton", 22)
	t.set_type_variation("PrimaryButton", "Button")
	_button(t, "PrimaryButton", box(AMBER, Color("#FFE0A6"), 1, 8, 20, 10), box(Color("#FFCE7E"), Color("#FFF0CF"), 1, 8, 20, 10), box(Color("#D9A24A"), AMBER, 1, 8, 20, 10), box(Color("#4A4332"), Color("#6A5F45"), 1, 8, 20, 10))
	for c: String in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]:
		t.set_color(c, "PrimaryButton", INK)
	var ring := focus.duplicate() as StyleBoxFlat
	ring.border_color = TEXT
	t.set_stylebox("focus", "PrimaryButton", ring)

	# --- přepínače, výběry ---
	for st: String in ["normal", "hover", "pressed", "disabled", "focus", "hover_pressed"]:
		var from := "pressed" if st == "hover_pressed" else st
		t.set_stylebox(st, "OptionButton", t.get_stylebox(from, "Button"))
		t.set_stylebox(st, "CheckButton", focus if st == "focus" else box(Color.TRANSPARENT, Color.TRANSPARENT, 0, 8, 6, 4))
	for type: String in ["OptionButton", "CheckButton"]:
		for c: String in ["font_color", "font_pressed_color", "font_focus_color"]:
			t.set_color(c, type, TEXT)
		t.set_color("font_hover_color", type, AMBER)
		t.set_color("font_hover_pressed_color", type, AMBER)
		t.set_font("font", type, font_bold())
	t.set_icon("checked", "CheckButton", _switch(true))
	t.set_icon("unchecked", "CheckButton", _switch(false))
	t.set_stylebox("panel", "PopupMenu", box(DEEP, EDGE, 1, 8, 8, 8, 10))
	t.set_stylebox("hover", "PopupMenu", box(Color("#483824"), Color.TRANSPARENT, 0, 5))
	t.set_color("font_color", "PopupMenu", TEXT)
	t.set_color("font_hover_color", "PopupMenu", AMBER)
	t.set_constant("v_separation", "PopupMenu", 10)

	# --- posuvník, ukazatele, rolování ---
	var track := box(DEEP, Color(EDGE, 0.8), 1, 4)
	track.content_margin_top = 4
	track.content_margin_bottom = 4
	t.set_stylebox("slider", "HSlider", track)
	t.set_stylebox("grabber_area", "HSlider", box(Color("#B98A42"), Color.TRANSPARENT, 0, 4, 0, 4))
	t.set_stylebox("grabber_area_highlight", "HSlider", box(AMBER, Color.TRANSPARENT, 0, 4, 0, 4))
	t.set_icon("grabber", "HSlider", _dot(20, AMBER))
	t.set_icon("grabber_highlight", "HSlider", _dot(24, Color("#FFD68F")))
	t.set_stylebox("focus", "HSlider", focus)
	t.set_stylebox("background", "ProgressBar", box(Color("#0E130F"), Color(EDGE, 0.7), 1, 4))
	t.set_stylebox("fill", "ProgressBar", box(AMBER, Color.TRANSPARENT, 0, 4))
	t.set_stylebox("panel", "ScrollContainer", StyleBoxEmpty.new())
	var scroll_focus := focus.duplicate() as StyleBoxFlat
	scroll_focus.border_color = Color(AMBER, 0.4)
	t.set_stylebox("focus", "ScrollContainer", scroll_focus)
	var rail := box(Color(DEEP, 0.7), Color.TRANSPARENT, 0, 4)
	rail.content_margin_left = 4
	rail.content_margin_right = 4
	t.set_stylebox("scroll", "VScrollBar", rail)
	t.set_stylebox("grabber", "VScrollBar", box(EDGE, Color.TRANSPARENT, 0, 4))
	t.set_stylebox("grabber_highlight", "VScrollBar", box(AMBER, Color.TRANSPARENT, 0, 4))
	t.set_stylebox("grabber_pressed", "VScrollBar", box(AMBER, Color.TRANSPARENT, 0, 4))

	# --- záložky ---
	var tab_on := box(WOOD, AMBER, 0, 0, 22, 9)
	tab_on.border_width_bottom = 3
	var tab_off := box(Color(DEEP, 0.6), Color(EDGE, 0.5), 0, 0, 22, 9)
	tab_off.border_width_bottom = 1
	t.set_stylebox("tab_selected", "TabContainer", tab_on)
	t.set_stylebox("tab_unselected", "TabContainer", tab_off)
	t.set_stylebox("tab_hovered", "TabContainer", tab_off)
	t.set_stylebox("tab_focus", "TabContainer", focus)
	var body := box(Color.TRANSPARENT, Color.TRANSPARENT, 0, 0, 0, 14)
	t.set_stylebox("panel", "TabContainer", body)
	t.set_color("font_selected_color", "TabContainer", AMBER)
	t.set_color("font_unselected_color", "TabContainer", MUTED)
	t.set_color("font_hovered_color", "TabContainer", TEXT)
	t.set_font("font", "TabContainer", font_bold())
	t.set_font_size("font_size", "TabContainer", 18)

	t.set_constant("separation", "HBoxContainer", 10)
	t.set_constant("separation", "VBoxContainer", 10)
	var line := StyleBoxLine.new()
	line.color = Color(EDGE, 0.7)
	t.set_stylebox("separator", "HSeparator", line)
	var vline := line.duplicate() as StyleBoxLine
	vline.vertical = true
	t.set_stylebox("separator", "VSeparator", vline)
	_theme = t
	return t

static func _label(t: Theme, name: String, font: Font, size: int, color: Color) -> void:
	t.set_type_variation(name, "Label")
	t.set_font("font", name, font)
	t.set_font_size("font_size", name, size)
	t.set_color("font_color", name, color)

static func _panel(t: Theme, name: String, style: StyleBox) -> void:
	t.set_type_variation(name, "PanelContainer")
	t.set_stylebox("panel", name, style)

static func _button(t: Theme, type: String, normal: StyleBox, hover: StyleBox, pressed: StyleBox, disabled: StyleBox) -> void:
	t.set_stylebox("normal", type, normal)
	t.set_stylebox("hover", type, hover)
	t.set_stylebox("pressed", type, pressed)
	t.set_stylebox("hover_pressed", type, pressed)
	t.set_stylebox("disabled", type, disabled)
	t.set_color("font_color", type, TEXT)
	t.set_color("font_hover_color", type, AMBER)
	t.set_color("font_pressed_color", type, AMBER)
	t.set_color("font_hover_pressed_color", type, AMBER)
	t.set_color("font_focus_color", type, TEXT)
	t.set_color("font_disabled_color", type, Color("#8D897A"))

static func _dot(d: int, color: Color) -> ImageTexture:
	var img := Image.create(d, d, false, Image.FORMAT_RGBA8)
	var r := d * 0.5
	for x in d:
		for y in d:
			var a := clampf(r - Vector2(x + 0.5 - r, y + 0.5 - r).length(), 0.0, 1.0)
			img.set_pixel(x, y, Color(color, a))
	return ImageTexture.create_from_image(img)

static func _switch(on: bool) -> ImageTexture:
	var w := 52
	var h := 28
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	var knob := Vector2(w - h * 0.5 if on else h * 0.5, h * 0.5)
	for x in w:
		for y in h:
			var p := Vector2(x + 0.5, y + 0.5)
			var d := p.distance_to(Vector2(clampf(p.x, h * 0.5, w - h * 0.5), h * 0.5))
			var c := Color("#8A6A36") if on else Color("#0E130F")
			if d > h * 0.5 - 1.5:
				c = AMBER if on else EDGE
			c.a = clampf(h * 0.5 - d, 0.0, 1.0)
			var k := clampf(h * 0.5 - 4.0 - p.distance_to(knob), 0.0, 1.0)
			if k > 0.0:
				c = c.lerp(TEXT if on else MUTED, k)
			img.set_pixel(x, y, c)
	return ImageTexture.create_from_image(img)
