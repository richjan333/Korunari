extends "res://scripts/ui/tab_page.gd"
## Fronta práce: pořadí, kdo na čem dělá, co chybí, zrušit a posunout výš.

var cancel_buttons := {}
var up_buttons := {}

func fill() -> void:
	cancel_buttons.clear()
	up_buttons.clear()
	var work := EditorLib.work()
	if work == null:
		note("Fronta práce zatím není k dispozici.")
		return
	var orders: Array = work.call("list", Hra.s)
	if orders.is_empty():
		note("Fronta je prázdná. Objednávky vznikají ve stavění (klávesa B).")
		return
	note("Materiál se odečte až při dokončení. Když na první práci chybí, udělá se první možná.")
	for i in orders.size():
		var o: Dictionary = orders[i]
		var h := row()
		h.add_child(cell("%d." % (i + 1), "SubheadLabel", 34))
		var v := UiKit.vbox(2)
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		v.add_child(UiKit.label(str(o.title), "StrongLabel"))
		if str(o.missing) != "":
			v.add_child(UiKit.label(str(o.missing), "DangerLabel", true))
		h.add_child(v)
		var who := str(o.worker)
		h.add_child(cell(str(o.status).left(1).to_upper() + str(o.status).substr(1) + ("" if who == "" else " · " + UiKit.person_name(who)), "MutedLabel", 220))
		var up := UiKit.button("Posunout výš", func() -> void: _do("move_up", o.id))
		up.disabled = i == 0
		up_buttons[o.id] = up
		h.add_child(up)
		var x := UiKit.button("Zrušit", func() -> void: _do("cancel", o.id))
		cancel_buttons[o.id] = x
		h.add_child(x)

func _do(fn: String, id: String) -> void:
	EditorLib.work().call(fn, Hra.s, id)
	Hra.decks_changed.emit()
	refresh_later()
