extends UiWindow
## Jídlo z batohu (klávesa J).

var _rows: VBoxContainer
var _status: Label

func _ready() -> void:
	dim(0.4)
	var col := centered("Jídlo z batohu", 640)
	_status = UiKit.label("", "MutedLabel")
	col.add_child(_status)
	_rows = UiKit.vbox(8)
	col.add_child(_rows)
	_fill()
	super()

func _fill() -> void:
	for c in _rows.get_children():
		_rows.remove_child(c)
		c.queue_free()
	var s := Hra.s
	var food := float(s.player.food)
	_status.text = "Sytost %d %%" % roundi(food)
	var can := UiKit.rules_with(["survival"], "eat")
	for k in UiKit.FOOD_KEYS:
		if s.count(k) <= 0:
			continue
		var gain: float = Balance.FOOD[k][0]
		var limit: float = Balance.FOOD[k][1]
		var row := UiKit.panel("RowPanel")
		var h := UiKit.hbox(14)
		row.add_child(h)
		var texts := UiKit.vbox(0)
		texts.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		texts.add_child(UiKit.label("%s  × %d" % [UiKit.good_name(k), s.count(k)], "StrongLabel"))
		var info := "+%d sytosti" % int(gain)
		if limit < 100.0:
			info += "  ·  jen pod %d %%" % int(limit)
		var reason := ""
		if can == null:
			reason = "Jíst zatím nejde."
		elif food >= limit:
			reason = "Ještě nemáš hlad."
		texts.add_child(UiKit.label(info if reason.is_empty() else info + "  ·  " + reason, "MutedLabel"))
		h.add_child(texts)
		var b := UiKit.button("Sníst", _eat.bind(k), "PrimaryButton")
		b.disabled = not reason.is_empty()
		b.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		h.add_child(b)
		_rows.add_child(row)
	if _rows.get_child_count() == 0:
		_rows.add_child(UiKit.label("V batohu není nic k jídlu.", "MutedLabel"))

func _eat(k: String) -> void:
	var m := UiKit.rules_with(["survival"], "eat")
	if m:
		m.call("eat", Hra.s, k)
		Hra.bag_changed.emit()
	_fill()
	focus_first.call_deferred()

func key(event: InputEventKey) -> bool:
	if event.physical_keycode == KEY_J:
		close()
		return true
	return false
