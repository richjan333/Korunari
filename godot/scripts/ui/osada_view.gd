extends UiWindow
## Panel Osada (O): zásoby a lidé; další záložky (Práce, Stavět, Obrana) přidá add_tab().

const ROLES := {"": "Volno", "volno": "Volno", "drevo": "Dřevo", "kuchyne": "Kuchyně", "zahrada": "Zahrada", "hlidka": "Hlídka", "sber": "Sběr", "lov": "Lov"}
const STATES := {"coming": "Na cestě", "waiting": "Čeká dole", "here": "V osadě", "left": "Mimo osadu", "away": "Na výpravě"}

## Záložky od jiných dílů: Callable() -> [název, Control]; volají se při každém otevření.
static var extra_tabs: Array[Callable] = []

var tabs: TabContainer

func _ready() -> void:
	dim(0.4)
	var col := centered("Osada", 1040)
	tabs = TabContainer.new()
	tabs.custom_minimum_size = Vector2(0, 520)
	tabs.get_tab_bar().focus_mode = Control.FOCUS_ALL
	col.add_child(tabs)
	add_tab("Zásoby", _stock_page())
	add_tab("Lidé", _people_page())
	for make in extra_tabs:
		if make.is_valid():
			var t: Array = make.call()
			add_tab(t[0], t[1])
	default_focus = tabs.get_tab_bar()
	super()

func add_tab(title: String, page: Control) -> void:
	page.name = title
	tabs.add_child(page)
	tabs.set_tab_title(tabs.get_tab_count() - 1, title)

func _page() -> ScrollContainer:
	var s := ScrollContainer.new()
	s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	s.follow_focus = true
	return s

func _cell(text: String, variation := "", width := 110.0, align := HORIZONTAL_ALIGNMENT_RIGHT) -> Label:
	var l := UiKit.label(text, variation)
	l.custom_minimum_size.x = width
	l.horizontal_alignment = align
	return l

func _stock_page() -> Control:
	var s := Hra.s
	var page := _page()
	var shelves := s.items_of("shelf")
	var cols: Array[Dictionary] = [s.bag]
	var names: Array[String] = ["Batoh"]
	for i in shelves.size():
		cols.append(shelves[i].item.data.get("goods", {}))
		var d: Dictionary = shelves[i].deck
		names.append("Regál %d · %s" % [i + 1, "dílna" if d.id == "p1" else "plošina %d" % (s.decks.find(d) + 1)])
	var grid := GridContainer.new()
	grid.columns = cols.size() + 2
	grid.add_theme_constant_override("h_separation", 18)
	grid.add_theme_constant_override("v_separation", 9)
	grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var first := _cell("Surovina", "MutedLabel", 220, HORIZONTAL_ALIGNMENT_LEFT)
	first.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grid.add_child(first)
	for n in names:
		grid.add_child(_cell(n, "MutedLabel", 130))
	grid.add_child(_cell("Celkem", "SubheadLabel", 110))
	var any := false
	for k: String in Balance.GOODS:
		var total := 0
		for c in cols:
			total += int(c.get(k, 0))
		if total <= 0:
			continue
		any = true
		grid.add_child(_cell(UiKit.good_name(k), "", 220, HORIZONTAL_ALIGNMENT_LEFT))
		for c in cols:
			var n := int(c.get(k, 0))
			grid.add_child(_cell(str(n) if n > 0 else "·", "" if n > 0 else "MutedLabel", 130))
		grid.add_child(_cell("%d %s" % [total, Balance.GOODS[k][1]], "StrongLabel", 110))
	var col := UiKit.vbox(14)
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	col.add_child(grid)
	if not any:
		col.add_child(UiKit.label("Zatím nemáš žádné zásoby.", "MutedLabel"))
	elif shelves.is_empty():
		col.add_child(UiKit.label("Regál ještě nestojí. Všechno neseš v batohu.", "MutedLabel"))
	page.add_child(col)
	return page

func _people_page() -> Control:
	var page := _page()
	var list := UiKit.vbox(8)
	list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	for p in Hra.s.people:
		var row := UiKit.panel("RowPanel")
		var h := UiKit.hbox(18)
		row.add_child(h)
		var nm := _cell(UiKit.person_name(p.id), "SubheadLabel", 180, HORIZONTAL_ALIGNMENT_LEFT)
		nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(nm)
		var role := str(p.get("role", ""))
		h.add_child(_cell(ROLES.get(role, role.capitalize()), "", 130, HORIZONTAL_ALIGNMENT_LEFT))
		var mood := float(p.get("mood", 50.0))
		h.add_child(_cell("Nálada", "MutedLabel", 60))
		var bar := ProgressBar.new()
		bar.show_percentage = false
		bar.custom_minimum_size = Vector2(160, 12)
		bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		bar.value = mood
		if mood < 40.0:
			bar.add_theme_stylebox_override("fill", UiTheme.box(UiTheme.DANGER, Color.TRANSPARENT, 0, 4))
		h.add_child(bar)
		h.add_child(_cell("%d %%" % roundi(mood), "StrongLabel", 56))
		var state := str(p.get("state", "here"))
		var text: String = STATES.get(state, state)
		if int(p.get("hungry", 0)) > 0 and state == "here":
			text = "Má hlad"
		h.add_child(_cell(text, "DangerLabel" if text == "Má hlad" else "MutedLabel", 130))
		list.add_child(row)
	if Hra.s.people.is_empty():
		list.add_child(UiKit.label("Zatím tu jsi sám.", "MutedLabel"))
	page.add_child(list)
	return page

func key(event: InputEventKey) -> bool:
	if event.physical_keycode == KEY_O:
		close()
		return true
	return false
