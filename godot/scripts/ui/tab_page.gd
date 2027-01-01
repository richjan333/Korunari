extends ScrollContainer
## Základ záložky Osady: sloupec, který se po změně stavu postaví znovu.

var window: UiWindow
var list: VBoxContainer

func _ready() -> void:
	horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	follow_focus = true
	list = UiKit.vbox(8)
	list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	add_child(list)
	Hra.decks_changed.connect(refresh_later)
	Hra.bag_changed.connect(refresh_later)
	refresh()

func refresh_later() -> void:
	refresh.call_deferred()

func refresh() -> void:
	for c in list.get_children():
		list.remove_child(c)
		c.queue_free()
	fill()

func fill() -> void:
	pass

func note(text: String, variation := "MutedLabel") -> void:
	list.add_child(UiKit.label(text, variation, true))

## Řádek se zarámováním; vrací vodorovný obsah.
func row() -> HBoxContainer:
	var p := UiKit.panel("RowPanel")
	var h := UiKit.hbox(16)
	p.add_child(h)
	list.add_child(p)
	return h

func cell(text: String, variation := "", width := 110.0) -> Label:
	var l := UiKit.label(text, variation)
	l.custom_minimum_size.x = width
	return l

## Zavře Osadu a otevře stavění se zvoleným nástrojem.
func open_editor(tool: String) -> void:
	var hud: CanvasLayer = window.hud
	window.close()
	if hud:
		hud.call("open_editor", tool)
