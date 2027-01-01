extends EditorTool
## Nábytek: paleta, přichytávání k buňkám, objednávka, a práce s už umístěným kusem.

const CATEGORIES := {
	"Základ": ["fire", "cauldron", "saw", "cot", "bunk", "shelf", "planter", "collector"],
	"Pohodlí": ["table", "chair", "arcbench", "stool", "footrest", "crate", "chest", "rack", "birdbox", "frame"],
	"Obrana a práce": ["torch"],
	"Elektřina": ["lamp", "solar", "turbine", "battery"]}

var pick := ""                ## typ vybraný v paletě
var rot := 0
var selected := ""            ## id umístěného kusu
var moving := false
var at_deck := ""             ## plošina a buňka pod kurzorem
var at_cell := Vector2i.ZERO
var why := ""
var cards := {}               ## typ → tlačítko
var _under := ""              ## kus pod kurzorem

func title() -> String:
	return "Nábytek"

## Typ, jehož náhled se právě drží u kurzoru.
func held() -> String:
	if moving:
		var f := Hra.s.find_item(selected)
		return f.item.type if not f.is_empty() else ""
	return pick

func choose(type: String) -> void:
	pick = "" if pick == type else type
	selected = ""
	moving = false
	at_deck = ""
	ed.rebuild()

func build_panel(col: VBoxContainer) -> void:
	var s := Hra.s
	cards.clear()
	for category: String in CATEGORIES:
		if category == "Elektřina" and not Energy.unlocked(s):
			col.add_child(UiKit.label("Elektřina se odemkne stavbou vodního kola u potoka.", "MutedLabel", true))
			continue
		col.add_child(UiKit.label(category.to_upper(), "MutedLabel"))
		var grid := GridContainer.new()
		grid.columns = 2
		grid.add_theme_constant_override("h_separation", 8)
		grid.add_theme_constant_override("v_separation", 8)
		for type: String in CATEGORIES[category]:
			grid.add_child(_card(s, type))
		col.add_child(grid)

func _card(s: GameState, type: String) -> Button:
	var cost := EditorLib.item_cost(s, type)
	var lack := EditorLib.lack(s, cost)
	var blocked := "Kotlík dostaneš s prvním ohništěm." if type == "cauldron" and s.items_of("fire", false).is_empty() else ""
	var h := UiKit.hbox(8)
	h.add_child(UiKit.icon("f_" + type, 38, UiTheme.AMBER if blocked == "" else UiTheme.MUTED))
	var v := UiKit.vbox(0)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var name_ := UiKit.label(Balance.FURNITURE[type].name, "StrongLabel", true)
	name_.add_theme_font_size_override("font_size", 15)
	v.add_child(name_)
	var price := UiKit.label(EditorLib.cost_text(cost), "MutedLabel", true)
	price.add_theme_font_size_override("font_size", 13)
	v.add_child(price)
	var note := blocked if blocked != "" else lack
	if note != "":
		var l := UiKit.label(note, "MutedLabel", true)
		l.add_theme_font_size_override("font_size", 13)
		l.add_theme_color_override("font_color", UiTheme.DANGER)
		v.add_child(l)
	h.add_child(v)
	var b := UiKit.card_button(h, choose.bind(type), "PrimaryButton" if pick == type else "", Vector2(9, 8))
	if pick == type:
		for l in v.get_children():
			(l as Label).add_theme_color_override("font_color", UiTheme.INK)
		(h.get_child(0) as Control).modulate = UiTheme.INK
	b.focus_mode = Control.FOCUS_NONE
	b.disabled = blocked != ""
	b.custom_minimum_size.x = 194
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var size: Vector2i = Balance.FURNITURE[type].cells
	b.tooltip_text = "%s · %s × %s m" % [Balance.FURNITURE[type].name, EditorLib.num(size.x * Balance.CELL), EditorLib.num(size.y * Balance.CELL)]
	cards[type] = b
	return b

func build_strip(row: HBoxContainer) -> void:
	var s := Hra.s
	var f := s.find_item(selected)
	if selected != "" and not f.is_empty():
		var it: Dictionary = f.item
		var name_ := "%s · %s%s" % [Balance.FURNITURE[it.type].name, EditorLib.deck_name(s, f.deck.id), "" if it.built else " · objednáno"]
		row.add_child(UiKit.label(name_, "SubheadLabel"))
		if moving:
			row.add_child(UiKit.label("Klikni na nové místo", "MutedLabel"))
			row.add_child(EditorLib.button("Otočit  ·  R", rotate))
			row.add_child(EditorLib.button("Nechat být", func() -> void: ed.cancel_step()))
			return
		row.add_child(EditorLib.button("Přesunout  ·  F", start_move))
		row.add_child(EditorLib.button("Otočit  ·  R", rotate))
		row.add_child(EditorLib.button("Uklidit do skladu  ·  Del" if it.built else "Zrušit objednávku  ·  Del", remove))
		if Balance.FURNITURE[it.type].get("electric", false) and it.built and Energy.unlocked(s):
			row.add_child(EditorLib.button("Připojit kabel", connect_cable))
	elif pick != "":
		var v := UiKit.vbox(6)
		var head := UiKit.hbox(14)
		head.add_child(UiKit.label(Balance.FURNITURE[pick].name, "SubheadLabel"))
		head.add_child(UiKit.label("Klik objedná, další klik postaví další kus", "MutedLabel"))
		v.add_child(head)
		v.add_child(EditorLib.cost_row(s, EditorLib.item_cost(s, pick)))
		row.add_child(v)
		row.add_child(EditorLib.button("Otočit  ·  R", rotate))
		row.add_child(EditorLib.button("Hotovo", func() -> void: ed.cancel_step()))

func start_move() -> void:
	var f := Hra.s.find_item(selected)
	if f.is_empty():
		return
	moving = true
	rot = f.item.rot
	at_deck = ""
	ed.rebuild()

func rotate() -> void:
	if moving or pick != "":
		rot = (rot + 1) % 4
		_snap(ed.mouse)
		ed.redraw()
		return
	var f := Hra.s.find_item(selected)
	if f.is_empty():
		return
	# když se po otočení nevejde, zkusí se o buňku posunout
	var r := ""
	for shift: Vector2i in [Vector2i.ZERO, Vector2i.LEFT, Vector2i.UP, Vector2i.RIGHT, Vector2i.DOWN, Vector2i(-1, -1)]:
		var now := Furniture.move_item(Hra.s, selected, f.item.cell + shift, (f.item.rot + 1) % 4)
		if now == "":
			r = ""
			break
		if r == "":
			r = now
	if r != "":
		ed.say("Otočit nejde: " + r)
		return
	Hra.decks_changed.emit()
	ed.rebuild()

func remove() -> void:
	var s := Hra.s
	var f := s.find_item(selected)
	if f.is_empty():
		return
	var order := EditorLib.order_of_item(s, selected)
	var work := EditorLib.work()
	var r := ""
	if not f.item.built and order != "" and work:
		work.call("cancel", s, order)
	else:
		r = Furniture.remove(s, selected)
	if r != "":
		ed.say(r)
		return
	selected = ""
	Hra.decks_changed.emit()
	Hra.bag_changed.emit()
	ed.rebuild()

func connect_cable() -> void:
	var id := selected
	ed.start_item = id
	ed.set_tool("kabely")

func key(code: Key) -> bool:
	if code == KEY_R and (held() != "" or selected != ""):
		rotate()
	elif code == KEY_F and selected != "":
		start_move()
	elif code == KEY_DELETE and selected != "" and not moving:
		remove()
	else:
		return false
	return true

func cancel() -> bool:
	if moving:
		moving = false
	elif selected != "":
		selected = ""
	elif pick != "":
		pick = ""
	else:
		return false
	at_deck = ""
	return true

## Buňka pod kurzorem; kus se drží středem pod kurzorem.
func _snap(pos: Vector2) -> void:
	var s := Hra.s
	var hit := ed.world.deck_hit(s, pos)
	at_deck = ""
	why = ""
	_under = ""
	if hit.is_empty():
		return
	var d: Dictionary = hit.deck
	var p := Vector2(hit.point.x, hit.point.z) - (d.rect as Rect2).position
	var under := Vector2i((p / Balance.CELL).floor())
	for it: Dictionary in d.items:
		if Furniture.cells(it.type, it.cell, it.rot).has(under):
			_under = it.id
	at_deck = d.id
	var type := held()
	if type == "":
		at_cell = under
		return
	at_cell = Vector2i((p / Balance.CELL - Vector2(GameState.item_dims(type, rot)) * 0.5).round())
	why = Furniture.why_not(s, d.id, type, at_cell, rot, selected if moving else "")

func hover(pos: Vector2) -> void:
	var before := [at_deck, at_cell, why, _under]
	_snap(pos)
	if before != [at_deck, at_cell, why, _under]:
		ed.redraw()

func press(pos: Vector2) -> void:
	_snap(pos)
	var s := Hra.s
	if moving:
		if at_deck == "":
			return
		var f := s.find_item(selected)
		if f.is_empty() or f.deck.id != at_deck:
			why = "Přesunout jde jen po stejné plošině."
		else:
			why = Furniture.move_item(s, selected, at_cell, rot)
		if why != "":
			ed.say(why)
			return
		moving = false
		Hra.decks_changed.emit()
		ed.rebuild()
	elif _under != "" and (pick == "" or why != ""):
		selected = _under
		pick = ""
		ed.rebuild()
	elif pick != "" and at_deck != "":
		var work := EditorLib.work()
		if work == null:
			ed.say("Objednat zatím nejde.")
			return
		var r: String = work.call("order_item", s, pick, at_deck, at_cell, rot)
		if r != "":
			ed.say(r)
			return
		ed.say("Objednáno: %s" % Balance.FURNITURE[pick].name)
		Hra.decks_changed.emit()
		_snap(pos)
		why = ""
		ed.rebuild()
	elif selected != "":
		selected = ""
		ed.rebuild()

func tip() -> Array:
	var type := held()
	if type != "":
		if at_deck == "":
			return ["Najeď na plošinu", false]
		if why != "":
			return [why, false]
		var lack := "" if moving else EditorLib.lack(Hra.s, EditorLib.item_cost(Hra.s, type))
		return [("Přesunout sem" if moving else "Klik: objednat") + ("" if lack == "" else "\n%s (počká ve frontě)" % lack), true]
	if _under != "" and _under != selected:
		var f := Hra.s.find_item(_under)
		if not f.is_empty():
			return ["%s · klik vybere" % Balance.FURNITURE[f.item.type].name, true]
	return ["", true]

func draw(world: EditorScene) -> void:
	var s := Hra.s
	for d in s.decks:
		if d.built:
			world.grid(d.rect, d.y + 0.015)
			# ústí žebříků a lávek: tam nic stát nesmí
			if held() != "":
				for l in Decks.links_at(s, d.id):
					for c in Furniture.reserved_cells(d, l):
						world.quad(Rect2(d.rect.position + Vector2(c) * Balance.CELL, Vector2.ONE * Balance.CELL).grow(-0.05), d.y + 0.02, Color(EditorScene.BAD, 0.22))
	var f := s.find_item(selected)
	if selected != "" and not f.is_empty():
		for r in Nav.item_rects(f.deck, f.item.type, f.item.cell, f.item.rot):
			world.quad(r, f.deck.y + 0.03, Color(EditorScene.AMBER, 0.35))
			world.outline(r, f.deck.y + 0.05, EditorScene.AMBER)
	var type := held()
	if type != "" and at_deck != "":
		var d := s.deck(at_deck)
		var color := EditorScene.OK if why == "" else EditorScene.BAD
		for c in Furniture.cells(type, at_cell, rot):
			world.quad(Rect2(d.rect.position + Vector2(c) * Balance.CELL, Vector2.ONE * Balance.CELL).grow(-0.025), d.y + 0.04, color, true)
		world.ghost(type, d, at_cell, rot, color)
	elif _under != "" and _under != selected:
		var u := s.find_item(_under)
		if not u.is_empty():
			for r in Nav.item_rects(u.deck, u.item.type, u.item.cell, u.item.rot):
				world.outline(r, u.deck.y + 0.05, Color(EditorScene.AMBER, 0.6))
