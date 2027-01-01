extends "res://scripts/ui/tab_page.gd"
## Energie: elektrické ostrovy s výrobou, spotřebou a nabitím.

const Wire := preload("res://scripts/ui/editor_wire.gd")

func fill() -> void:
	var s := Hra.s
	if not Energy.unlocked(s):
		note("Elektřina začíná vodním kolem u potoka: alternátor z dodávky, 4 prkna a 3 hřebíky.")
		return
	var b := UiKit.button("Natáhnout nebo odpojit kabely", open_editor.bind("kabely"))
	b.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	list.add_child(b)
	var n := 0
	for isl in Energy.islands(s):
		n += 1
		list.add_child(Wire.island_card(s, isl, n))
