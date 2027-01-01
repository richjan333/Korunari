extends "res://scripts/ui/tab_page.gd"
## Rozcestník do stavění.

const ITEMS := [["nabytek", "Nábytek", "Postele, regál, stůl, záhonek, lampy…"], ["plosina", "Nová plošina", "Další patro v korunách, spojené žebříkem nebo lávkou."],
	["strecha", "Střecha", "Plachta proti dešti."], ["kabely", "Kabely", "Propojit zdroje, baterie a lampy."], ["bourat", "Bourat", "Zbourat plošinu, na které nic nezávisí."]]

var buttons := {}

func fill() -> void:
	note("Ve stavění stojí čas. Stejně ho otevřeš i klávesou B.")
	for item: Array in ITEMS:
		var h := row()
		var b := UiKit.button(item[1], open_editor.bind(item[0]), "PrimaryButton" if item[0] == "nabytek" else "")
		b.custom_minimum_size.x = 220
		buttons[item[0]] = b
		h.add_child(b)
		h.add_child(UiKit.label(item[2], "MutedLabel"))
