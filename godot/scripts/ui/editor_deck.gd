extends EditorTool
## Nová plošina: kmen pod kurzorem, výška, rozměry, kotvení a spojení; živý obrys s cenou.

const ANCHORS := {"center": "Střed", "edge": "Okraj", "corner": "Roh"}
const KINDS := {"": "Samo", "ladder": "Žebřík", "bridge": "Lávka"}
const PICK_RADIUS := 70.0     ## px od kmene na obrazovce
const DRAG_START := 8.0

var tree := ""
var pinned := false           ## kmen je zvolený klikem, kurzor ho už nemění
var level := 0
var size := Vector2(2.5, 2.5)
var anchor := "center"
var side := 0
var from := ""                ## "" samo, "ground", nebo id plošiny
var kind := ""
var result := {}              ## Decks.propose + "spec"
var _drag_from := Vector2.INF
var _dragged := false

func title() -> String:
	return "Nová plošina"

func spec(from_: String) -> Dictionary:
	return {"tree": tree, "y": Balance.LEVELS[level], "size": size, "anchor": anchor, "side": side, "from": from_, "kind": kind}

## Návrh: vynucené spojení, jinak nejlevnější možné ze země nebo z hotové plošiny.
func compute() -> void:
	result = {}
	if tree == "":
		return
	var s := Hra.s
	var sources: Array[String] = []
	if from != "":
		sources.append(from)
	else:
		sources.append("ground")
		for d in s.decks:
			if d.built:
				sources.append(d.id)
	var best := {}
	var fails := {}
	for f in sources:
		var p := Decks.propose(s, spec(f))
		p.spec = spec(f)
		if p.ok:
			var total := 0
			for v: int in p.cost.values():
				total += v
			if best.is_empty() or total < best.total:
				p.total = total
				best = p
		else:
			fails[f] = p
	if not best.is_empty():
		result = best
		return
	# důvod od nejbližšího zdroje, který dává smysl
	var pick: String = sources[0]
	if from == "" and Balance.LEVELS[level] > Balance.GROUND_LADDER_MAX:
		var center: Vector2 = WorldMap.tree(tree).pos
		var near := INF
		for f in sources.slice(1):
			var r: Rect2 = s.deck(f).rect
			var k := center.distance_to(center.clamp(r.position, r.end)) + absf(s.deck(f).y - Balance.LEVELS[level]) * 0.1
			if k < near:
				near = k
				pick = f
	result = fails[pick]

func _changed() -> void:
	compute()
	ed.rebuild()

func set_level(i: int) -> void:
	level = clampi(i, 0, Balance.LEVELS.size() - 1)
	_changed()

func set_size(v: Vector2) -> void:
	size = (v / Balance.CELL).round() * Balance.CELL
	size = size.clamp(Vector2.ONE * Balance.DECK_MIN, Vector2.ONE * Balance.DECK_MAX)
	_changed()

func set_anchor(a: String) -> void:
	anchor = a
	_changed()

func turn() -> void:
	side = (side + 1) % 4
	_changed()

func set_from(f: String) -> void:
	from = f
	_changed()

func set_kind(k: String) -> void:
	kind = k
	_changed()

func pin(id: String) -> void:
	tree = id
	pinned = id != ""
	_changed()

func confirm() -> void:
	compute()
	if result.is_empty():
		return
	if not result.ok:
		ed.say(result.reason)
		return
	var work := EditorLib.work()
	if work == null:
		ed.say("Objednat zatím nejde.")
		return
	var r: String = work.call("order_deck", Hra.s, result.spec)
	if r != "":
		ed.say(r)
		return
	ed.say("Plošina objednaná: %s." % EditorLib.cost_text(result.cost))
	tree = ""
	pinned = false
	result = {}
	Hra.decks_changed.emit()
	ed.rebuild()

func _row(col: VBoxContainer, title_: String) -> HFlowContainer:
	col.add_child(UiKit.label(title_, "MutedLabel"))
	var row := HFlowContainer.new()
	row.add_theme_constant_override("h_separation", 6)
	row.add_theme_constant_override("v_separation", 6)
	col.add_child(row)
	return row

func _toggle(row: Container, text: String, on: bool, cb: Callable) -> Button:
	var b := EditorLib.button(text, cb, "PrimaryButton" if on else "")
	row.add_child(b)
	return b

func build_panel(col: VBoxContainer) -> void:
	var s := Hra.s
	col.add_child(UiKit.label("Klikni na kmen. Tažením po scéně měníš rozměry.", "MutedLabel", true))
	var row := _row(col, "Výška (Shift + kolečko)")
	for i in Balance.LEVELS.size():
		_toggle(row, ("%.1f m" % Balance.LEVELS[i]).replace(".", ","), level == i, set_level.bind(i))
	for axis in 2:
		var h := UiKit.hbox(8)
		var name_ := UiKit.label(["Šířka", "Hloubka"][axis], "MutedLabel")
		name_.custom_minimum_size.x = 90
		h.add_child(name_)
		var step := Vector2(Balance.CELL, 0) if axis == 0 else Vector2(0, Balance.CELL)
		h.add_child(EditorLib.button("  −  ", func() -> void: set_size(size - step)))
		var val := UiKit.label(("%.1f m" % size[axis]).replace(".", ","), "StrongLabel")
		val.custom_minimum_size.x = 64
		val.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		h.add_child(val)
		h.add_child(EditorLib.button("  +  ", func() -> void: set_size(size + step)))
		col.add_child(h)
	row = _row(col, "Kmen v plošině (K)")
	for a: String in ANCHORS:
		_toggle(row, ANCHORS[a], anchor == a, set_anchor.bind(a))
	var t := EditorLib.button("Otočit stranu  ·  R", turn)
	t.disabled = anchor == "center"
	row.add_child(t)
	row = _row(col, "Spojit odkud")
	_toggle(row, "Samo", from == "", set_from.bind(""))
	_toggle(row, "Ze země", from == "ground", set_from.bind("ground"))
	for d in s.decks:
		if d.built:
			_toggle(row, EditorLib.deck_name(s, d.id).capitalize(), from == d.id, set_from.bind(d.id))
	row = _row(col, "Čím spojit")
	for k: String in KINDS:
		_toggle(row, KINDS[k], kind == k, set_kind.bind(k))

func build_strip(row: HBoxContainer) -> void:
	if result.is_empty():
		return
	var v := UiKit.vbox(6)
	v.custom_minimum_size.x = 520
	var head := "Plošina %s × %s m ve výšce %s m" % [EditorLib.num(size.x), EditorLib.num(size.y), EditorLib.num(Balance.LEVELS[level])]
	v.add_child(UiKit.label(head, "SubheadLabel"))
	if result.ok:
		var link: Dictionary = result.deck.link
		var how := "žebřík ze země" if link.from == "ground" else "%s z %s" % ["lávka" if link.kind == "bridge" else "žebřík", "dílny" if link.from == "p1" else EditorLib.deck_name(Hra.s, link.from).replace("plošina", "plošiny")]
		var notes := "Spojení: " + how
		if not result.deck.braces.is_empty():
			notes += "  ·  vzpěry: %d" % result.deck.braces.size()
		v.add_child(UiKit.label(notes, "MutedLabel"))
		v.add_child(EditorLib.cost_row(Hra.s, result.cost))
	else:
		var why := UiKit.label(result.reason, "DangerLabel", true)
		why.custom_minimum_size.x = 520
		v.add_child(why)
	row.add_child(v)
	var b := EditorLib.button("Objednat plošinu  ·  Enter", confirm, "PrimaryButton")
	b.disabled = not result.ok or EditorLib.work() == null
	b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(b)
	if pinned:
		var x := EditorLib.button("Zrušit", func() -> void: ed.cancel_step())
		x.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		row.add_child(x)

## Stavební strom, jehož kmen je na obrazovce nejblíž kurzoru.
func tree_at(pos: Vector2) -> String:
	var best := ""
	var near := PICK_RADIUS
	for t in WorldMap.trees():
		if not t.build:
			continue
		var a := ed.world.screen(Vector3(t.pos.x, 0, t.pos.y))
		var b := ed.world.screen(Vector3(t.pos.x, Balance.LEVELS[level], t.pos.y))
		if a == Vector2.INF or b == Vector2.INF:
			continue
		var d := Geometry2D.get_closest_point_to_segment(pos, a, b).distance_to(pos)
		if d < near:
			near = d
			best = t.id
	return best

func _size_to(pos: Vector2) -> void:
	var hit := ed.world.plane_hit(pos, Balance.LEVELS[level])
	if hit == Vector3.INF:
		return
	var t := WorldMap.tree(tree)
	var d := (Vector2(hit.x, hit.z) - (t.pos as Vector2)).abs()
	var h: float = t.r + Balance.HOLE_MARGIN
	var want := d * 2.0
	if anchor == "corner" or (anchor == "edge" and side % 2 == 1):
		want.x = d.x + h
	if anchor == "corner" or (anchor == "edge" and side % 2 == 0):
		want.y = d.y + h
	var snapped_ := ((want / Balance.CELL).round() * Balance.CELL).clamp(Vector2.ONE * Balance.DECK_MIN, Vector2.ONE * Balance.DECK_MAX)
	if snapped_ != size:
		set_size(snapped_)

func hover(pos: Vector2) -> void:
	if _drag_from != Vector2.INF:
		if _dragged or pos.distance_to(_drag_from) > DRAG_START:
			_dragged = true
			_size_to(pos)
		return
	if pinned:
		return
	var id := tree_at(pos)
	if id != tree:
		tree = id
		_changed()

func press(pos: Vector2) -> void:
	_dragged = false
	if not pinned:
		var id := tree_at(pos)
		if id == "":
			return
		pin(id)
	_drag_from = pos

func release(pos: Vector2) -> void:
	if _drag_from != Vector2.INF and not _dragged:
		var id := tree_at(pos)
		if id != "" and id != tree:
			pin(id)
	_drag_from = Vector2.INF
	_dragged = false

func key(code: Key) -> bool:
	match code:
		KEY_K: set_anchor(ANCHORS.keys()[(ANCHORS.keys().find(anchor) + 1) % ANCHORS.size()])
		KEY_R: turn()
		KEY_PAGEUP: set_level(level + 1)
		KEY_PAGEDOWN: set_level(level - 1)
		KEY_ENTER, KEY_KP_ENTER: confirm()
		_: return false
	return true

func cancel() -> bool:
	if not pinned and _drag_from == Vector2.INF:
		return false
	pinned = false
	_drag_from = Vector2.INF
	tree = ""
	result = {}
	return true

func tip() -> Array:
	if result.is_empty():
		return ["", true] if pinned else ["Najeď na stavební kmen", true]
	if not result.ok:
		return [result.reason if result.reason.length() < 60 else result.reason.replace(": ", ":\n"), false]
	return [EditorLib.cost_text(result.cost), true]

func draw(world: EditorScene) -> void:
	var s := Hra.s
	var y: float = Balance.LEVELS[level]
	for d in s.decks:
		world.outline(d.rect, d.y + 0.03, Color(EditorScene.PALE, 0.5), 0.03)
	for t in WorldMap.trees():
		if t.build:
			var on: bool = t.id == tree
			world.ring(Vector3(t.pos.x, y if on else 0.1, t.pos.y), t.r + Balance.HOLE_MARGIN, EditorScene.AMBER if on else Color(EditorScene.AMBER, 0.45), 0.08 if on else 0.05)
	if tree == "":
		return
	var t := WorldMap.tree(tree)
	var rect: Rect2 = Decks._rect(t, size, anchor, side)
	var ok: bool = result.get("ok", false)
	var color := EditorScene.OK if ok else EditorScene.BAD
	world.line(Vector3(t.pos.x, 0, t.pos.y), Vector3(t.pos.x, y, t.pos.y), Color(EditorScene.AMBER, 0.7), 0.04)
	world.quad(rect, y, Color(color, 0.32))
	world.outline(rect, y + 0.02, Color(color, 0.95), 0.06)
	world.grid(rect, y + 0.02, Color(1, 1, 1, 0.16))
	if not ok:
		return
	for c: Vector2 in result.deck.braces:
		var base: Vector2 = t.pos
		for id: String in result.deck.trees:
			if c.distance_to(WorldMap.tree(id).pos) < c.distance_to(base):
				base = WorldMap.tree(id).pos
		world.line(Vector3(base.x, y - 1.4, base.y), Vector3(c.x, y, c.y), Color("#C99A55"), 0.09, false)
	var link: Dictionary = result.deck.link
	var a: Vector3 = link.a
	var b: Vector3 = link.b
	var flat := Vector3(b.x - a.x, 0, b.z - a.z)
	var across := flat.cross(Vector3.UP).normalized() if flat.length() > 0.01 else Vector3.RIGHT
	var half := across * (Balance.BRIDGE_WIDTH * 0.5 if link.kind == "bridge" else 0.22)
	world.line(a - half, b - half, EditorScene.AMBER, 0.05)
	world.line(a + half, b + half, EditorScene.AMBER, 0.05)
	var n := maxi(2, roundi(a.distance_to(b) / 0.35))
	for i in n + 1:
		var p := a.lerp(b, float(i) / n)
		world.line(p - half, p + half, EditorScene.AMBER, 0.04)
