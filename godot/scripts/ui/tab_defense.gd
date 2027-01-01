extends "res://scripts/ui/tab_page.gd"
## Obrana: body, prvky u žebříku a příští nájezd (kap. 15).

static func next_raid(day: int) -> int:
	var d := maxi(day, Defense.FIRST_RAID)
	while not Defense.raid_day(d):
		d += 1
	return d

func fill() -> void:
	var s := Hra.s
	var have := Defense.points(s)
	var day := next_raid(s.day)
	var need := Defense.raid_strength(day)
	var head := UiKit.hbox(40)
	for pair: Array in [["Obrana osady", str(have)], ["Příští nájezd", "v noci dne %d" % day], ["Jeho síla", str(need)]]:
		var v := UiKit.vbox(0)
		v.add_child(UiKit.label(pair[0], "MutedLabel"))
		var l := UiKit.label(pair[1], "HeadingLabel")
		if pair[0] == "Obrana osady" and have < need:
			l.add_theme_color_override("font_color", UiTheme.DANGER)
		v.add_child(l)
		head.add_child(v)
	list.add_child(head)
	var warn := Defense.warning(s)
	if warn != "":
		note(warn, "DangerLabel" if have < need else "SubheadLabel")
	elif s.day < Defense.UNLOCK_DAY:
		note("Obranu půjde stavět ode dne %d." % Defense.UNLOCK_DAY)
	else:
		note("Prvky se stavějí a opravují ve dne na zemi u žebříku dílny.")
	for key: String in Defense.PARTS:
		var part: Dictionary = Defense.PARTS[key]
		var h := row()
		var name_ := cell(part.name, "StrongLabel", 220)
		name_.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(name_)
		var built: bool = s.defense.has(key)
		var points := int(s.defense.get(key, 0))
		var bar := ProgressBar.new()
		bar.show_percentage = false
		bar.custom_minimum_size = Vector2(160, 12)
		bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		bar.max_value = part.points
		bar.value = points
		h.add_child(bar)
		h.add_child(cell("%d / %d" % [points, part.points], "StrongLabel", 50))
		var text := "Nepostaveno · " + EditorLib.cost_text(part.cost)
		if built:
			text = "V pořádku" if points >= int(part.points) else "Oprava bodu: " + EditorLib.cost_text(part.repair)
		h.add_child(cell(text, "MutedLabel", 300))
	var h := row()
	var name_ := cell("Hlídky", "StrongLabel", 220)
	name_.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(name_)
	h.add_child(cell("%d / %d bodů" % [Defense.guards(s), Defense.GUARD_MAX], "StrongLabel", 100))
	h.add_child(cell("Roli Hlídka přidělíš v záložce Lidé.", "MutedLabel", 400))
