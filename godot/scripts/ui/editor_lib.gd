class_name EditorLib
## Společné drobnosti editoru a oken osady: přístup k frontě práce, jména, ceny a štítky.

const FORMS := {"prkna": "prken", "klady": "klád", "hrebiky": "hřebíků", "srot": "šrotu", "soucastky": "součástek", "plachty": "plachet"}

static func work() -> Script:
	return UiKit.rules("work")

static func roles() -> Script:
	return UiKit.rules("roles")

static func deck_name(s: GameState, id: String) -> String:
	if id == "" or id == "ground":
		return "zem"
	# dílna je každá plošina s kozlíkem; než nějaký stojí, je to ta první
	var shops: Array[String] = []
	for e in s.items_of("saw"):
		if not shops.has(e.deck.id):
			shops.append(e.deck.id)
	if shops.is_empty():
		shops.append(GameState.workshop().id)
	if shops.has(id):
		return "dílna" if shops.size() == 1 else "dílna %d" % (shops.find(id) + 1)
	for i in s.decks.size():
		if s.decks[i].id == id:
			return "plošina %d" % (i + 1)
	return "plošina"

static func num(v: float) -> String:
	return String.num(snappedf(v, 0.01)).replace(".", ",")

static func cost_text(cost: Dictionary) -> String:
	if cost.is_empty():
		return "zdarma"
	var parts: Array[String] = []
	for k: String in cost:
		parts.append(Survival.amount(k, int(cost[k])))
	return ", ".join(parts)

## Kolik čeho je po ruce: s frontou práce i z regálů, jinak jen v batohu.
static func have(s: GameState, key: String) -> int:
	var w := work()
	if w and Hra.has_static(w, "available"):
		var probe := 1000000
		var lack_: Dictionary = w.call("available", s, {key: probe})
		return probe - int(lack_.get(key, 0))
	return s.count(key)

## „Chybí 2 prkna“ nebo "".
static func lack(s: GameState, cost: Dictionary) -> String:
	var w := work()
	if w and Hra.has_static(w, "available"):
		return GameState.missing_text(w.call("available", s, cost))
	return GameState.missing_text(s.missing(cost))

## Cena kusu tak, jak ji strhne fronta práce (sklad a první kusy zdarma).
static func item_cost(s: GameState, type: String) -> Dictionary:
	var w := work()
	if w and Hra.has_static(w, "cost_of"):
		return w.call("cost_of", s, {"kind": "item", "type": type})
	if int(s.stock.get(type, 0)) > 0:
		return {}
	return Balance.FURNITURE[type].cost

static func order_of_item(s: GameState, item_id: String) -> String:
	for o in s.orders:
		if o.get("item", "") == item_id:
			return o.id
	return ""

static func order_of_deck(s: GameState, deck_id: String, kind: String) -> String:
	for o in s.orders:
		if o.get("deck", "") == deck_id and o.get("kind", "") == kind:
			return o.id
	return ""

## Řádek surovin: „prkna 12/7“, chybějící červeně.
static func cost_row(s: GameState, cost: Dictionary) -> HFlowContainer:
	var row := HFlowContainer.new()
	row.add_theme_constant_override("h_separation", 8)
	row.add_theme_constant_override("v_separation", 6)
	row.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if cost.is_empty():
		row.add_child(UiKit.label("Zdarma", "StrongLabel"))
	for k: String in cost:
		var chip := UiKit.panel("ChipPanel", false)
		var h := UiKit.hbox(6)
		chip.add_child(h)
		var icon := UiKit.ICON_DIR + k + ".svg"
		if ResourceLoader.exists(icon):
			h.add_child(UiKit.icon(k, 20, UiTheme.AMBER))
		var n := have(s, k)
		var l := UiKit.label("%s %d  ·  máš %d" % [UiKit.good_name(k), int(cost[k]), n], "StrongLabel")
		l.add_theme_font_size_override("font_size", 15)
		if n < int(cost[k]):
			l.add_theme_color_override("font_color", UiTheme.DANGER)
		h.add_child(l)
		row.add_child(chip)
	return row

## Tlačítko editoru: nebere si klávesnici (šipky a mezerník patří pohledu a hře).
static func button(text: String, cb: Callable, variation := "", tip := "") -> Button:
	var b := UiKit.button(text, cb, variation)
	b.focus_mode = Control.FOCUS_NONE
	b.tooltip_text = tip
	b.add_theme_font_size_override("font_size", 16)
	return b

static func kind_name(type: String) -> String:
	return "Vodní kolo" if type == "kolo" else str(Balance.FURNITURE[type].name)
