extends UiWindow
## Panel Osada (O): zásoby, lidé, práce, stavění, obrana a energie; další záložky přidá add_tab().

const ROLES := {"": "Volno", "volno": "Volno", "drevo": "Dřevo", "kuchyne": "Kuchyně", "zahrada": "Zahrada", "hlidka": "Hlídka", "sber": "Sběr", "lov": "Lov"}
const STATES := {"coming": "Na cestě", "waiting": "Čeká dole", "here": "V osadě", "left": "Mimo osadu", "away": "Na výpravě"}

## Záložky od jiných dílů: Callable() -> [název, Control]; volají se při každém otevření.
static var extra_tabs: Array[Callable] = []

var tabs: TabContainer
var _stock: ScrollContainer
var shelves_open := false     ## víc regálů je sečtených v jednom sloupci, dokud je hráč nerozbalí

func _ready() -> void:
	dim(0.4)
	var col := centered("Osada", 1040)
	tabs = TabContainer.new()
	tabs.custom_minimum_size = Vector2(0, 520)
	tabs.get_tab_bar().focus_mode = Control.FOCUS_ALL
	col.add_child(tabs)
	_stock = _page()
	_fill_stock()
	add_tab("Zásoby", _stock)
	_add_page("Lidé", "tab_people")
	_add_page("Práce", "tab_work")
	_add_page("Stavět", "tab_build")
	_add_page("Obrana", "tab_defense")
	_add_page("Energie", "tab_energy")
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

func _add_page(title: String, script: String) -> void:
	var page: Control = load("res://scripts/ui/%s.gd" % script).new()
	page.set("window", self)
	add_tab(title, page)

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

func toggle_shelves() -> void:
	shelves_open = not shelves_open
	_fill_stock()

func _fill_stock() -> void:
	for c in _stock.get_children():
		if c is HScrollBar or c is VScrollBar:
			continue
		_stock.remove_child(c)
		c.queue_free()
	var s := Hra.s
	var shelves := s.items_of("shelf")
	var cols: Array[Dictionary] = [s.bag]
	var names: Array[String] = ["Batoh"]
	var merged := shelves.size() > 1 and not shelves_open
	if merged:
		var sum := {}
		for e in shelves:
			var goods: Dictionary = e.item.data.get("goods", {})
			for k: String in goods:
				sum[k] = int(sum.get(k, 0)) + int(goods[k])
		cols.append(sum)
		names.append("Regály (%d)" % shelves.size())
	else:
		for i in shelves.size():
			cols.append(shelves[i].item.data.get("goods", {}))
			var d: Dictionary = shelves[i].deck
			names.append("Regál %d · %s" % [i + 1, "dílna" if d.id == "p1" else "plošina %d" % (s.decks.find(d) + 1)])
	var width := 130.0 if cols.size() <= 3 else 110.0
	var grid := GridContainer.new()
	grid.columns = cols.size() + 2
	grid.add_theme_constant_override("h_separation", 18)
	grid.add_theme_constant_override("v_separation", 9)
	grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var first := _cell("Surovina", "MutedLabel", 220, HORIZONTAL_ALIGNMENT_LEFT)
	first.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grid.add_child(first)
	for n in names:
		grid.add_child(_cell(n, "MutedLabel", width))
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
			grid.add_child(_cell(str(n) if n > 0 else "·", "" if n > 0 else "MutedLabel", width))
		grid.add_child(_cell("%d %s" % [total, Balance.GOODS[k][1]], "StrongLabel", 110))
	var col := UiKit.vbox(14)
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if shelves.size() > 1:
		var b := UiKit.button("Rozbalit regály" if merged else "Sečíst regály", toggle_shelves)
		b.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
		col.add_child(b)
	col.add_child(grid)
	if not any:
		col.add_child(UiKit.label("Zatím nemáš žádné zásoby.", "MutedLabel"))
	elif shelves.is_empty():
		col.add_child(UiKit.label("Regál ještě nestojí. Všechno neseš v batohu.", "MutedLabel"))
	_stock.add_child(col)

func key(event: InputEventKey) -> bool:
	if event.physical_keycode == KEY_O:
		close()
		return true
	return false
