extends Control
## Horní lišta (den, postava, osada) a řádek zásob pod ní.

const BAR_HEIGHT := 66.0
const GOODS_SHOWN: Array[String] = ["klady", "prkna", "hrebiky", "srot", "soucastky", "plachty", "kabel"]
const BLINK := 2.0

## Oblouk se sluncem nebo měsícem.
class Dial extends Control:
	var part := 0.0
	var night := false

	func _init() -> void:
		custom_minimum_size = Vector2(74, 44)
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _draw() -> void:
		var c := Vector2(size.x * 0.5, size.y - 8.0)
		var r := 30.0
		draw_line(Vector2(c.x - r - 7, c.y), Vector2(c.x + r + 7, c.y), UiTheme.EDGE, 2.0, true)
		draw_arc(c, r, PI, TAU, 40, Color(UiTheme.EDGE, 0.7), 2.0, true)
		if night:
			var m := c + Vector2(0, -r)
			draw_circle(m, 8.0, Color("#B9C8E6"), true, -1.0, true)
			draw_circle(m + Vector2(4, -3), 7.0, Color("#17202A"), true, -1.0, true)
			for p: Vector2 in [Vector2(-18, -12), Vector2(17, -16), Vector2(22, -4)]:
				draw_circle(c + p, 1.4, Color("#B9C8E6"), true, -1.0, true)
			return
		# od WARN_AT je zbytek oblouku oranžový: blíží se tma
		draw_arc(c, r, PI + PI * Balance.WARN_AT, TAU, 16, Color("#C8703A"), 3.0, true)
		if part > 0.01:
			draw_arc(c, r, PI, PI + PI * part, 40, UiTheme.AMBER, 3.0, true)
		var sun := c + Vector2.from_angle(PI + PI * part) * r
		draw_circle(sun, 7.5, Color(UiTheme.AMBER, 0.35), true, -1.0, true)
		draw_circle(sun, 5.0, Color("#FFD68F"), true, -1.0, true)

var _dial: Dial
var _day: Label
var _phase: Label
var _meters := {}
var _stats := {}
var _chips: HBoxContainer
var _chip := {}          ## klíč → {panel, value, delta, t}
var _totals := {}
var _baseline := true

func _init() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE

func _ready() -> void:
	var bar := UiKit.panel("BarPanel")
	bar.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	bar.custom_minimum_size.y = BAR_HEIGHT
	add_child(bar)
	var row := UiKit.hbox(22)
	bar.add_child(row)

	var time_box := UiKit.hbox(12)
	_dial = Dial.new()
	_dial.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	time_box.add_child(_dial)
	var texts := UiKit.vbox(-4)
	texts.alignment = BoxContainer.ALIGNMENT_CENTER
	texts.custom_minimum_size.x = 232
	_day = UiKit.label("Den", "HeadingLabel")
	_day.add_theme_font_size_override("font_size", 25)
	texts.add_child(_day)
	_phase = UiKit.label("", "MutedLabel")
	texts.add_child(_phase)
	time_box.add_child(texts)
	row.add_child(time_box)
	row.add_child(VSeparator.new())

	for m: Array in [["health", "Zdraví"], ["food", "Sytost"], ["fatigue", "Únava"]]:
		row.add_child(_meter(m[0], m[1]))
	var gap := Control.new()
	gap.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	gap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	row.add_child(gap)
	for m: Array in [["pack", "Batoh"], ["people", "Lidé"], ["mood", "Nálada"], ["defense", "Obrana"]]:
		row.add_child(_stat(m[0], m[1]))

	_chips = UiKit.hbox(8)
	_chips.position = Vector2(16, BAR_HEIGHT + 12)
	add_child(_chips)
	for k: String in GOODS_SHOWN + (["jidlo"] as Array[String]):
		_chips.add_child(_make_chip(k))

func _meter(key: String, title: String) -> Control:
	var box := UiKit.hbox(8)
	var ic := UiKit.icon(key, 24, UiTheme.AMBER)
	box.add_child(ic)
	var col := UiKit.vbox(3)
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	col.custom_minimum_size.x = 118
	var head := UiKit.hbox(6)
	var name_label := UiKit.label(title, "MutedLabel")
	name_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(name_label)
	var value := UiKit.label("", "StrongLabel")
	value.add_theme_font_size_override("font_size", 16)
	head.add_child(value)
	col.add_child(head)
	var bar := ProgressBar.new()
	bar.show_percentage = false
	bar.custom_minimum_size.y = 7
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var fill := UiTheme.box(UiTheme.AMBER, Color.TRANSPARENT, 0, 3)
	bar.add_theme_stylebox_override("fill", fill)
	col.add_child(bar)
	box.add_child(col)
	_meters[key] = {"value": value, "bar": bar, "fill": fill, "icon": ic}
	return box

func _stat(key: String, title: String) -> Control:
	var box := UiKit.hbox(8)
	var ic := UiKit.icon(key, 24, UiTheme.AMBER)
	box.add_child(ic)
	var col := UiKit.vbox(-3)
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	var value := UiKit.label("", "StrongLabel")
	col.add_child(value)
	col.add_child(UiKit.label(title, "MutedLabel"))
	col.custom_minimum_size.x = 96 if key == "pack" else 52
	box.add_child(col)
	_stats[key] = {"value": value, "icon": ic}
	return box

func _make_chip(key: String) -> Control:
	var p := UiKit.panel("ChipPanel")
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var h := UiKit.hbox(7)
	p.add_child(h)
	h.add_child(UiKit.icon(key, 20, Color("#D9C69A")))
	h.add_child(UiKit.label("Jídlo" if key == "jidlo" else UiKit.good_name(key), "MutedLabel"))
	var value := UiKit.label("0", "StrongLabel")
	h.add_child(value)
	var delta := UiKit.label("", "StrongLabel")
	delta.hide()
	h.add_child(delta)
	p.hide()
	_chip[key] = {"panel": p, "value": value, "delta": delta, "t": 0.0, "n": 0}
	return p

## Po Hra.start: zapomenout minulou hru, ať nic neblikne.
func reset() -> void:
	_baseline = true
	_totals.clear()
	for k: String in _chip:
		_chip[k].panel.hide()
		_chip[k].delta.hide()
		_chip[k].t = 0.0

func _process(dt: float) -> void:
	for k: String in _chip:
		var c: Dictionary = _chip[k]
		if c.t > 0.0:
			c.t -= dt
			c.delta.modulate.a = clampf(c.t / 0.5, 0.0, 1.0)
			if c.t <= 0.0:
				c.delta.hide()
				c.n = 0

static func defense_value(s: GameState) -> int:
	var m := UiKit.rules_with(["defense"], "total")
	if m:
		return int(m.call("total", s))
	var sum := 0
	for v: Variant in s.defense.values():
		sum += int(v)
	return sum

func refresh() -> void:
	var s := Hra.s
	if s == null:
		return
	var part := s.day_part()
	var night := not s.is_day()
	_day.text = "Den %d" % s.day
	if night:
		_phase.text = "Noc  ·  jdi spát" if s.phase == "night" else "Spánek"
	else:
		var phase := "Ráno" if part < 0.15 else "Poledne" if part < 0.5 else "Odpoledne" if part < Balance.WARN_AT else "Večer"
		_phase.text = "%s  ·  setmění za %s" % [phase, UiKit.clock_text(s.day_length() - s.clock)]
	_phase.add_theme_color_override("font_color", Color("#E9A764") if not night and part >= Balance.WARN_AT else UiTheme.MUTED)
	_dial.part = part
	_dial.night = night
	_dial.queue_redraw()

	var health := float(s.player.health)
	var food := float(s.player.food)
	var fatigue := float(s.player.fatigue)
	_set_meter("health", health, "%d" % roundi(health), health <= 35.0)
	_set_meter("food", food, "%d" % roundi(food), food <= 25.0)
	_set_meter("fatigue", fatigue * 100.0, "%d %%" % roundi(fatigue * 100.0), fatigue >= 0.6)

	var w := UiKit.pack_weight(s)
	_set_stat("pack", "%s / %d kg" % [UiKit.kg(w), int(Balance.PACK_LIMIT)], w > Balance.PACK_LIMIT + 0.001)
	var here := 0
	var members := 0
	var mood := 0.0
	for p in s.people:
		var state := str(p.get("state", "here"))
		if state == "here" or state == "away":
			members += 1
			mood += float(p.get("mood", 50.0))
	here = members
	_set_stat("people", str(here), false)
	_set_stat("mood", "%d %%" % roundi(mood / members) if members else "–", members > 0 and mood / members < 40.0)
	_set_stat("defense", str(defense_value(s)), false)
	_refresh_goods(s)

func _set_meter(key: String, v: float, text: String, bad: bool) -> void:
	var m: Dictionary = _meters[key]
	m.bar.value = v
	m.value.text = text
	m.value.add_theme_color_override("font_color", UiTheme.DANGER if bad else UiTheme.TEXT)
	m.fill.bg_color = UiTheme.DANGER if bad else UiTheme.AMBER
	m.icon.modulate = UiTheme.DANGER if bad else UiTheme.AMBER

func _set_stat(key: String, text: String, bad: bool) -> void:
	_stats[key].value.text = text
	_stats[key].value.add_theme_color_override("font_color", UiTheme.DANGER if bad else UiTheme.TEXT)
	_stats[key].icon.modulate = UiTheme.DANGER if bad else UiTheme.AMBER

## Zásoby = batoh + regály. Ukazuje se jen to, co už hráč měl (klíč v batohu nebo v regálu).
func _refresh_goods(s: GameState) -> void:
	var shelves := UiKit.shelf_goods(s)
	var now := {}
	for src: Dictionary in [s.bag, shelves]:
		for k: String in src:
			var key := "jidlo" if k in UiKit.FOOD_KEYS else k
			now[key] = int(now.get(key, 0)) + int(src[k])
	for key: String in _chip:
		if not now.has(key):
			continue
		var c: Dictionary = _chip[key]
		var n: int = now[key]
		c.panel.show()
		c.value.text = "%d m" % n if key == "kabel" else str(n)
		var diff := n - int(_totals.get(key, 0))
		_totals[key] = n
		if diff != 0 and not _baseline:
			c.n += diff
			c.t = BLINK
			c.delta.text = ("+%d" % c.n) if c.n >= 0 else ("−%d" % -c.n)
			c.delta.add_theme_color_override("font_color", UiTheme.AMBER if c.n >= 0 else Color("#E9A48A"))
			c.delta.show()
	_baseline = false
