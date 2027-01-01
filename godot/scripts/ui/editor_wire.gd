extends EditorTool
## Kabely: dva body za sebou, délka a důvod živě; seznam bodů, kabelů a ostrovů v panelu.

const PICK_RADIUS := 44.0

var first := ""
var at := ""                  ## bod pod kurzorem
var at_wire := -1
var _cursor := Vector3.INF
var node_buttons := {}

func title() -> String:
	return "Kabely"

func start() -> void:
	first = ed.start_item
	ed.start_item = ""

## Id všech bodů, do kterých jde zapojit.
static func nodes(s: GameState) -> Array[String]:
	var out: Array[String] = []
	if Energy.unlocked(s):
		out.append("kolo")
		for d in s.decks:
			for it: Dictionary in d.items:
				if it.built and Balance.FURNITURE[it.type].get("electric", false):
					out.append(it.id)
	return out

static func node_name(s: GameState, id: String) -> String:
	if id == "kolo":
		return "Vodní kolo"
	var f := s.find_item(id)
	if f.is_empty():
		return "?"
	# pořadové číslo mezi kusy stejného druhu
	var same := s.items_of(f.item.type)
	var n := 0
	for i in same.size():
		if same[i].item.id == id:
			n = i + 1
	return "%s %d · %s" % [Balance.FURNITURE[f.item.type].name, n, EditorLib.deck_name(s, f.deck.id)]

func pick(id: String) -> void:
	if first == "":
		first = id
	elif first == id:
		first = ""
	else:
		var why := Energy.connect_wire(Hra.s, first, id)
		if why != "":
			ed.say(why)
		else:
			ed.say("Zapojeno: %s – %s." % [node_name(Hra.s, first), node_name(Hra.s, id)])
			first = ""
	ed.rebuild()

func unplug(i: int) -> void:
	var s := Hra.s
	if i < 0 or i >= s.wires.size():
		return
	var w: Dictionary = s.wires[i]
	ed.say("Odpojeno, vrátilo se %d m kabelu." % int(w.len))
	at_wire = -1
	Energy.disconnect_wire(s, w.a, w.b)
	ed.rebuild()

func build_panel(col: VBoxContainer) -> void:
	var s := Hra.s
	node_buttons.clear()
	if not Energy.unlocked(s):
		col.add_child(UiKit.label("Nejdřív postav vodní kolo u potoka: alternátor z dodávky, 4 prkna a 3 hřebíky.", "MutedLabel", true))
		return
	col.add_child(UiKit.label("Vyber první a druhý bod, ve scéně nebo tady. Klik na kabel ho odpojí.", "MutedLabel", true))
	col.add_child(UiKit.label("BODY", "MutedLabel"))
	for id in nodes(s):
		var why := "" if first == "" or first == id else Energy.why_not_wire(s, first, id)
		var text := node_name(s, id)
		if first != "" and first != id:
			text += "  ·  %d m" % Energy.wire_length(s, first, id)
		var b := EditorLib.button(text, pick.bind(id), "PrimaryButton" if first == id else "", why)
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.disabled = why != ""
		node_buttons[id] = b
		col.add_child(b)
		if why != "":
			var l := UiKit.label(why, "MutedLabel", true)
			l.add_theme_font_size_override("font_size", 13)
			col.add_child(l)
	if not s.wires.is_empty():
		col.add_child(UiKit.label("KABELY", "MutedLabel"))
	for i in s.wires.size():
		var w: Dictionary = s.wires[i]
		var h := UiKit.hbox(8)
		var l := UiKit.label("%s – %s (%d m)" % [node_name(s, w.a), node_name(s, w.b), int(w.len)], "", true)
		l.add_theme_font_size_override("font_size", 15)
		h.add_child(l)
		h.add_child(EditorLib.button("Odpojit", unplug.bind(i)))
		col.add_child(h)
	col.add_child(UiKit.label("OSTROVY", "MutedLabel"))
	var n := 0
	for isl in Energy.islands(s):
		n += 1
		col.add_child(island_card(s, isl, n))

static func island_card(s: GameState, isl: Dictionary, n: int) -> PanelContainer:
	var row := UiKit.panel("RowPanel")
	var v := UiKit.vbox(2)
	row.add_child(v)
	var names: Array[String] = []
	for id: String in isl.nodes:
		names.append(node_name(s, id))
	v.add_child(UiKit.label("Ostrov %d" % n, "StrongLabel"))
	var list := UiKit.label(", ".join(names), "MutedLabel", true)
	list.add_theme_font_size_override("font_size", 14)
	v.add_child(list)
	var line_ := "Výroba %s W  ·  spotřeba %s W  ·  nabití %d" % [EditorLib.num(isl.supply), EditorLib.num(isl.demand), roundi(isl.charge)]
	var l := UiKit.label(line_, "", true)
	l.add_theme_font_size_override("font_size", 15)
	v.add_child(l)
	if isl.demand > 0.0:
		v.add_child(UiKit.label("Lampy svítí na %d %%" % roundi(isl.level * 100.0), "DangerLabel" if isl.level < 1.0 else "SubheadLabel"))
	return row

func build_strip(row: HBoxContainer) -> void:
	if first == "":
		return
	row.add_child(UiKit.label("Od: %s. Vyber druhý bod." % node_name(Hra.s, first), "SubheadLabel"))
	row.add_child(EditorLib.button("Zrušit", func() -> void: ed.cancel_step()))

func node_at(pos: Vector2) -> String:
	var s := Hra.s
	var best := ""
	var near := PICK_RADIUS
	for id in nodes(s):
		var top := Energy.anchor(s, id)
		var base_y: float = 0.0 if id == "kolo" else s.find_item(id).deck.y
		var a := ed.world.screen(Vector3(top.x, base_y, top.z))
		var b := ed.world.screen(top)
		if a == Vector2.INF or b == Vector2.INF:
			continue
		var d := Geometry2D.get_closest_point_to_segment(pos, a, b).distance_to(pos)
		if d < near:
			near = d
			best = id
	return best

## Prověšený kabel jako lomená čára.
static func wire_points(a: Vector3, b: Vector3) -> Array[Vector3]:
	var out: Array[Vector3] = []
	var sag := minf(0.5, a.distance_to(b) * 0.06)
	for i in 11:
		var k := i / 10.0
		out.append(a.lerp(b, k) - Vector3(0, sag * 4.0 * k * (1.0 - k), 0))
	return out

func wire_at(pos: Vector2) -> int:
	var s := Hra.s
	for i in s.wires.size():
		var pts := wire_points(Energy.anchor(s, s.wires[i].a), Energy.anchor(s, s.wires[i].b))
		for j in pts.size() - 1:
			var a := ed.world.screen(pts[j])
			var b := ed.world.screen(pts[j + 1])
			if a != Vector2.INF and b != Vector2.INF and Geometry2D.get_closest_point_to_segment(pos, a, b).distance_to(pos) < 12.0:
				return i
	return -1

func hover(pos: Vector2) -> void:
	var before := [at, at_wire]
	at = node_at(pos)
	at_wire = -1 if at != "" or first != "" else wire_at(pos)
	_cursor = Vector3.INF
	if first != "" and at == "":
		_cursor = ed.world.plane_hit(pos, Energy.anchor(Hra.s, first).y)
	if first != "" or before != [at, at_wire]:
		ed.redraw()

func press(pos: Vector2) -> void:
	hover(pos)
	if at != "":
		pick(at)
	elif at_wire >= 0:
		unplug(at_wire)

func cancel() -> bool:
	if first == "":
		return false
	first = ""
	return true

func tip() -> Array:
	var s := Hra.s
	if first != "" and at != "" and at != first:
		var why := Energy.why_not_wire(s, first, at)
		var length := Energy.wire_length(s, first, at)
		return ["Kabel %d m (máš %d m)" % [length, s.count("kabel")], true] if why == "" else [why, false]
	if first != "" and _cursor != Vector3.INF:
		var length := ceili(Energy.anchor(s, first).distance_to(_cursor) * Energy.CABLE_SLACK)
		return ["%d m" % length, length <= mini(Energy.CABLE_MAX, s.count("kabel"))]
	if at != "":
		return [node_name(s, at), true]
	if at_wire >= 0 and at_wire < s.wires.size():
		return ["Klik: odpojit kabel (%d m)" % int(s.wires[at_wire].len), true]
	return ["", true]

func draw(world: EditorScene) -> void:
	var s := Hra.s
	for d in s.decks:
		world.outline(d.rect, d.y + 0.03, Color(EditorScene.PALE, 0.4), 0.02)
	for i in s.wires.size():
		var pts := wire_points(Energy.anchor(s, s.wires[i].a), Energy.anchor(s, s.wires[i].b))
		for j in pts.size() - 1:
			world.line(pts[j], pts[j + 1], EditorScene.BAD if i == at_wire else EditorScene.BLUE, 0.06 if i == at_wire else 0.035)
	for id in nodes(s):
		var p := Energy.anchor(s, id)
		var color := EditorScene.AMBER
		if first != "" and id != first:
			color = EditorScene.OK if Energy.why_not_wire(s, first, id) == "" else EditorScene.BAD
		world.dot(p, 0.13 if id == at or id == first else 0.09, Color(color, 0.95))
		if id == at or id == first:
			world.ring(p, 0.26, color, 0.04)
	if first == "":
		return
	var end := Energy.anchor(s, at) if at != "" and at != first else _cursor
	if end == Vector3.INF:
		return
	var ok := at != "" and at != first and Energy.why_not_wire(s, first, at) == ""
	var pts := wire_points(Energy.anchor(s, first), end)
	for j in pts.size() - 1:
		world.line(pts[j], pts[j + 1], EditorScene.OK if ok else EditorScene.AMBER if at == "" else EditorScene.BAD, 0.04)
