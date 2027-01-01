extends EditorTool
## Bourání plošin (objednaná se jen zruší).

var at := ""

func title() -> String:
	return "Bourat plošinu"

func why_not(id: String) -> String:
	var s := Hra.s
	if not s.deck(id).built:
		return "" if EditorLib.work() and EditorLib.order_of_deck(s, id, "deck") != "" else "Plošina ještě nestojí."
	return Decks.why_not_remove(s, id)

func ask(id: String) -> void:
	var why := why_not(id)
	if why != "":
		ed.say(why)
		return
	var s := Hra.s
	if not s.deck(id).built:
		EditorLib.work().call("cancel", s, EditorLib.order_of_deck(s, id, "deck"))
		ed.say("Objednávka plošiny zrušená.")
		Hra.decks_changed.emit()
		ed.rebuild()
		return
	var tool := self
	var remove := func() -> void: tool.remove(id)
	ed.hud.call("confirm", "Zbourat %s? Postavený nábytek se vrátí do skladu." % EditorLib.deck_name(s, id).replace("plošina", "plošinu").replace("dílna", "dílnu"), "Zbourat", remove)

func remove(id: String) -> void:
	var why := Decks.why_not_remove(Hra.s, id)
	if why != "":
		ed.say(why)
		return
	Decks.remove(Hra.s, id)
	at = ""
	ed.say("Plošina zbouraná.")
	Hra.decks_changed.emit()
	ed.rebuild()

func build_panel(col: VBoxContainer) -> void:
	var s := Hra.s
	col.add_child(UiKit.label("Klikni na plošinu. Zbourat jde jen tu, na které nic nenavazuje, bez kabelů a s prázdnými regály.", "MutedLabel", true))
	for d in s.decks:
		var row := UiKit.panel("RowPanel")
		var v := UiKit.vbox(6)
		row.add_child(v)
		v.add_child(UiKit.label(EditorLib.deck_name(s, d.id).capitalize() + ("" if d.built else " · objednaná"), "StrongLabel"))
		var why := why_not(d.id)
		if why != "":
			v.add_child(UiKit.label(why, "MutedLabel", true))
		var b := EditorLib.button("Zbourat" if d.built else "Zrušit objednávku", ask.bind(d.id))
		b.disabled = why != ""
		v.add_child(b)
		col.add_child(row)

func hover(pos: Vector2) -> void:
	var hit := ed.world.deck_hit(Hra.s, pos, false)
	var id: String = "" if hit.is_empty() else hit.deck.id
	if id != at:
		at = id
		ed.redraw()

func press(pos: Vector2) -> void:
	hover(pos)
	if at != "":
		ask(at)

func tip() -> Array:
	if at == "" or Hra.s.deck(at).is_empty():
		return ["", true]
	var why := why_not(at)
	return ["Klik: zbourat", true] if why == "" else [why, false]

func draw(world: EditorScene) -> void:
	for d in Hra.s.decks:
		world.outline(d.rect, d.y + 0.03, Color(EditorScene.PALE, 0.5), 0.03)
	var d := Hra.s.deck(at) if at != "" else {}
	if not d.is_empty():
		var color := EditorScene.BAD if why_not(at) == "" else Color(0.7, 0.7, 0.7, 0.5)
		world.quad(d.rect, d.y + 0.05, color, true)
		world.outline(d.rect, d.y + 0.07, Color(color, 1.0), 0.07)
