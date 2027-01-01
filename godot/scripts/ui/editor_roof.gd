extends EditorTool
## Střecha: plachta na hotovou plošinu.

var at := ""                  ## plošina pod kurzorem

func title() -> String:
	return "Střecha"

## Proč ji nejde objednat; "" = jde.
static func why_not(s: GameState, id: String) -> String:
	var why := Decks.roof_why_not(s, id)
	if why == "" and EditorLib.order_of_deck(s, id, "roof") != "":
		return "Střecha už je objednaná."
	return why

func order(id: String) -> void:
	var why := why_not(Hra.s, id)
	var work := EditorLib.work()
	if why == "" and work == null:
		why = "Objednat zatím nejde."
	if why == "":
		why = work.call("order_roof", Hra.s, id)
	if why != "":
		ed.say(why)
		return
	ed.say("Střecha objednaná: %s." % EditorLib.deck_name(Hra.s, id))
	Hra.decks_changed.emit()
	ed.rebuild()

func build_panel(col: VBoxContainer) -> void:
	var s := Hra.s
	col.add_child(UiKit.label("Klikni na plošinu ve scéně, nebo ji vyber ze seznamu.", "MutedLabel", true))
	for d in s.decks:
		if not d.built:
			continue
		var row := UiKit.panel("RowPanel")
		var v := UiKit.vbox(6)
		row.add_child(v)
		v.add_child(UiKit.label(EditorLib.deck_name(s, d.id).capitalize(), "StrongLabel"))
		var why := why_not(s, d.id)
		if why == "":
			v.add_child(EditorLib.cost_row(s, Decks.roof_cost(s, d.id)))
		else:
			v.add_child(UiKit.label(why, "MutedLabel", true))
		var b := EditorLib.button("Objednat střechu", order.bind(d.id))
		b.disabled = why != "" or EditorLib.work() == null
		v.add_child(b)
		col.add_child(row)

func hover(pos: Vector2) -> void:
	var hit := ed.world.deck_hit(Hra.s, pos)
	var id: String = "" if hit.is_empty() else hit.deck.id
	if id != at:
		at = id
		ed.redraw()

func press(pos: Vector2) -> void:
	hover(pos)
	if at != "":
		order(at)

func tip() -> Array:
	if at == "":
		return ["", true]
	var why := why_not(Hra.s, at)
	if why != "":
		return [why, false]
	var cost := Decks.roof_cost(Hra.s, at)
	var lack := EditorLib.lack(Hra.s, cost)
	return ["Klik: střecha za %s%s" % [EditorLib.cost_text(cost), "" if lack == "" else "\n" + lack], true]

func draw(world: EditorScene) -> void:
	var s := Hra.s
	for d in s.decks:
		if not d.built:
			continue
		world.outline(d.rect, d.y + 0.03, Color(EditorScene.PALE, 0.5), 0.03)
		var ordered := EditorLib.order_of_deck(s, d.id, "roof") != ""
		if d.id != at and not ordered:
			continue
		var color := EditorScene.BLUE if ordered else EditorScene.OK if why_not(s, d.id) == "" else EditorScene.BAD
		for r in Decks.roof_parts(s, d.id):
			world.quad(r, d.y + 2.1, Color(color, 0.38))
			world.outline(r, d.y + 2.1, Color(color, 0.95))
			for c: Vector2 in [r.position, r.end, Vector2(r.position.x, r.end.y), Vector2(r.end.x, r.position.y)]:
				world.line(Vector3(c.x, d.y, c.y), Vector3(c.x, d.y + 2.1, c.y), Color(color, 0.6), 0.03, false)
