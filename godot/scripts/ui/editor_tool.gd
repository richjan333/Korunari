class_name EditorTool
extends RefCounted
## Základ nástroje editoru. Polohy jsou v souřadnicích obrazu (jako u událostí myši).

var ed: EditorMode

func title() -> String:
	return ""

## Obsah levého panelu.
func build_panel(_col: VBoxContainer) -> void:
	pass

## Tlačítka dole uprostřed (potvrzení, akce s vybraným).
func build_strip(_row: HBoxContainer) -> void:
	pass

func hover(_pos: Vector2) -> void:
	pass

func press(_pos: Vector2) -> void:
	pass

func release(_pos: Vector2) -> void:
	pass

func key(_code: Key) -> bool:
	return false

## Zruší rozpracované; true = bylo co rušit.
func cancel() -> bool:
	return false

## Kreslí zvýraznění do scény.
func draw(_world: EditorScene) -> void:
	pass

## Popisek u kurzoru: [text, v pořádku].
func tip() -> Array:
	return ["", true]
