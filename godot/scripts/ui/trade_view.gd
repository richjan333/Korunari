extends UiWindow
## Obchodník (kap. 16): dnešní výměny, co dáš, co dostaneš, kolik zbývá a proč to nejde.

var buttons := {}             ## id nabídky → tlačítko
var _list: VBoxContainer
var _note: Label

func _ready() -> void:
	dim(0.4)
	var col := centered("Pocestný obchodník", 900)
	col.add_child(UiKit.label("Měnou jsou suroviny. Platíš z batohu, co vyměníš, přijde do batohu. Do soumraku stojí pod dílnou.", "MutedLabel", true))
	_list = UiKit.vbox(8)
	col.add_child(_list)
	_note = UiKit.label("", "SubheadLabel")
	col.add_child(_note)
	_fill()
	super()

func trade(id: String) -> void:
	var offer := {}
	for o in Trader.offers(Hra.s):
		if o.id == id:
			offer = o
	var why := Trader.trade(Hra.s, id)
	_note.text = why if why != "" else "Vyměněno: dostal jsi %s." % EditorLib.cost_text(offer.get("get", {}))
	_fill()
	focus_first.call_deferred()

func _side(title: String, goods: Dictionary, paying: bool) -> VBoxContainer:
	var v := UiKit.vbox(3)
	v.custom_minimum_size.x = 240
	v.add_child(UiKit.label(title, "MutedLabel"))
	for k: String in goods:
		var h := UiKit.hbox(8)
		if ResourceLoader.exists(UiKit.ICON_DIR + k + ".svg"):
			h.add_child(UiKit.icon(k, 24, UiTheme.AMBER))
		h.add_child(UiKit.label(Survival.amount(k, int(goods[k])), "StrongLabel"))
		v.add_child(h)
		var have := UiKit.label("máš %d" % Hra.s.count(k), "MutedLabel")
		if paying and Hra.s.count(k) < int(goods[k]):
			have.add_theme_color_override("font_color", UiTheme.DANGER)
		v.add_child(have)
	return v

func _fill() -> void:
	buttons.clear()
	for c in _list.get_children():
		_list.remove_child(c)
		c.queue_free()
	var offers := Trader.offers(Hra.s)
	if offers.is_empty():
		_list.add_child(UiKit.label("Obchodník tu teď není.", "MutedLabel"))
	for o in offers:
		var row := UiKit.panel("RowPanel")
		var h := UiKit.hbox(18)
		row.add_child(h)
		h.add_child(_side("Dáš", o.give, true))
		var arrow := UiKit.label("›", "SubheadLabel")
		arrow.add_theme_font_size_override("font_size", 34)
		h.add_child(arrow)
		h.add_child(_side("Dostaneš", o.get, false))
		var v := UiKit.vbox(4)
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		v.alignment = BoxContainer.ALIGNMENT_CENTER
		var b := UiKit.button("Vyměnit", trade.bind(o.id), "PrimaryButton")
		b.disabled = o.reason != ""
		buttons[o.id] = b
		v.add_child(b)
		var left := UiKit.label("Dnes ještě %d×" % o.left, "MutedLabel")
		left.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(left)
		if o.reason != "":
			var why := UiKit.label(o.reason, "DangerLabel", true)
			why.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			v.add_child(why)
		h.add_child(v)
		_list.add_child(row)
