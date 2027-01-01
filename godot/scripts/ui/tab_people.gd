extends "res://scripts/ui/tab_page.gd"
## Lidé: role a úkoly s důvodem, proč něco nejde, síla, nálada a kde kdo je.

const Osada := preload("res://scripts/ui/osada_view.gd")
const CHOICES: Array[String] = ["volno", "drevo", "kuchyne", "zahrada", "hlidka", "sber", "lov"]
const CHILD: Array[String] = ["volno", "kuchyne", "zahrada"]

var pickers := {}             ## id člověka → OptionButton
var _errors := {}

## Proč člověku nejde práci měnit; "" = jde.
static func blocked(p: Dictionary) -> String:
	if p.id == "marta":
		return "Marta si práci vybírá sama."
	if p.get("state", "here") != "here":
		return "Teď tu není."
	return ""

func fill() -> void:
	pickers.clear()
	var s := Hra.s
	var roles := EditorLib.roles()
	if s.people.is_empty():
		note("Zatím tu jsi sám.")
		return
	if roles == null:
		note("Přidělování rolí zatím není k dispozici.")
	else:
		note("Role platí hned. Sběr přinese denně kořínky, lov maso.")
	for p in s.people:
		var h := row()
		var v := UiKit.vbox(2)
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		v.add_child(UiKit.label(UiKit.person_name(p.id), "SubheadLabel"))
		var why := blocked(p)
		var text := str(_errors.get(p.id, ""))
		if text == "":
			text = why if why != "" else "Kája je dítě: jen kuchyně, zahrada nebo volno." if p.id == "kaja" else ""
		if text != "":
			v.add_child(UiKit.label(text, "DangerLabel" if _errors.has(p.id) else "MutedLabel", true))
		h.add_child(v)
		var task := str(p.get("task", ""))
		var current := task if task != "" else str(p.get("role", ""))
		if current == "":
			current = "volno"
		if p.id == "marta":
			h.add_child(cell("Truhlářka", "", 170))
		else:
			var pick := OptionButton.new()
			pick.custom_minimum_size.x = 170
			for i in CHOICES.size():
				pick.add_item(Osada.ROLES[CHOICES[i]])
				if p.id == "kaja" and not CHILD.has(CHOICES[i]):
					pick.set_item_disabled(i, true)
			pick.select(maxi(0, CHOICES.find(current)))
			pick.disabled = roles == null or why != ""
			pick.tooltip_text = why
			pick.item_selected.connect(func(i: int) -> void: set_role(p.id, CHOICES[i]))
			pickers[p.id] = pick
			h.add_child(pick)
		var strength := ""
		if roles and Hra.has_static(roles, "strength") and p.id != "marta" and current != "volno":
			strength = "Síla %d" % int(roles.call("strength", s, p))
		h.add_child(cell(strength, "MutedLabel", 60))
		var mood := float(p.get("mood", 50.0))
		var bar := ProgressBar.new()
		bar.show_percentage = false
		bar.custom_minimum_size = Vector2(120, 12)
		bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		bar.value = mood
		bar.tooltip_text = "Nálada"
		if mood < 40.0:
			bar.add_theme_stylebox_override("fill", UiTheme.box(UiTheme.DANGER, Color.TRANSPARENT, 0, 4))
		h.add_child(bar)
		h.add_child(cell("%d %%" % roundi(mood), "StrongLabel", 52))
		var state := str(p.get("state", "here"))
		var where: String = Osada.STATES.get(state, state)
		if int(p.get("hungry", 0)) > 0 and state == "here":
			where = "Má hlad"
		h.add_child(cell(where, "DangerLabel" if where == "Má hlad" else "MutedLabel", 110))

func set_role(id: String, role: String) -> void:
	var roles := EditorLib.roles()
	if roles == null:
		return
	var why: String = roles.call("set_role", Hra.s, id, role)
	_errors.erase(id)
	if why != "":
		_errors[id] = why
	refresh_later()
