extends UiWindow
## Celá mapa (klávesa M).

var goal := {}

func _ready() -> void:
	dim(0.5)
	var col := centered("Mapa", 1000)
	var map: Control = load("res://scripts/ui/minimap.gd").new()
	map.set("big", true)
	map.set("goal", goal)
	map.custom_minimum_size = Vector2(932, 648)
	col.add_child(map)
	col.add_child(UiKit.label("Bílá šipka jsi ty  ·  tyrkysově lidé  ·  jantarový kosočtverec je cíl  ·  sever nahoře", "MutedLabel"))
	super()

func key(event: InputEventKey) -> bool:
	if event.physical_keycode == KEY_M:
		close()
		return true
	return false
