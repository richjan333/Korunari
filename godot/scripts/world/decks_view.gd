class_name DecksView
extends Node3D
## Vzhled všech plošin a nábytku. Přestaví jen to, co se změnilo; stavy kusů a ohně obnovuje 4× za sekundu.

const REFRESH := 0.25
const ROOF_FADE := 0.74        ## hráč stojí na plošině: plachty všude stejně prořídnou
const UPPER_FADE := 0.82       ## patro nad hlavou hráče
const UPPER_REACH := 1.2
const FADE_SPEED := 5.0

var _decks := {}               # id → {node, sig, items: {id: {node, sig}}, fade, roof_fade}
var _t := 0.0
var _dirty := {}          # id plošiny → přestavět sloučený stín

func _ready() -> void:
	Hra.state_loaded.connect(_reset)
	Hra.decks_changed.connect(sync)
	if Hra.s:
		sync()

func _reset() -> void:
	for id: String in _decks:
		var n: Node3D = _decks[id].node
		remove_child(n)
		n.queue_free()
	_decks.clear()
	sync()

func deck_node(id: String) -> Node3D:
	return _decks[id].node if _decks.has(id) else null

func item_node(id: String) -> Node3D:
	for d: Dictionary in _decks.values():
		if d.items.has(id):
			return d.items[id].node
	return null

static func _deck_sig(s: GameState, d: Dictionary) -> String:
	return var_to_str([d.rect, d.y, d.trees, d.get("braces", []), d.get("link", {}), d.roof, d.built, DeckBuilder.access_points(s, d)])

func sync() -> void:
	var s := Hra.s
	if s == null:
		return
	var seen := {}
	for d in s.decks:
		var id: String = d.id
		seen[id] = true
		var sig := _deck_sig(s, d)
		if not _decks.has(id) or _decks[id].sig != sig:
			if _decks.has(id):
				remove_child(_decks[id].node)
				_decks[id].node.queue_free()
			var node := DeckBuilder.build(s, d)
			var items := Node3D.new()
			items.name = "Items"
			node.add_child(items)
			add_child(node)
			_decks[id] = {"node": node, "sig": sig, "items": {}, "fade": -1.0, "roof_fade": -1.0}
			_dirty[id] = true
		_sync_items(d)
	for id: String in _decks.keys():
		if not seen.has(id):
			remove_child(_decks[id].node)
			_decks[id].node.queue_free()
			_decks.erase(id)
	_refresh()
	_fade(1.0)
	for id: String in _dirty:
		if _decks.has(id):
			Batch.shadow_proxy(_decks[id].node, ["Roof"])
	_dirty.clear()

func _sync_items(d: Dictionary) -> void:
	var entry: Dictionary = _decks[d.id]
	var items: Dictionary = entry.items
	var parent := (entry.node as Node3D).get_node("Items")
	var seen := {}
	for it: Dictionary in d.items:
		seen[it.id] = true
		var built: bool = it.built and d.built
		var sig := var_to_str([it.type, it.cell, it.rot, built])
		if items.has(it.id) and items[it.id].sig == sig:
			continue
		if items.has(it.id):
			parent.remove_child(items[it.id].node)
			items[it.id].node.queue_free()
		var node := FurnitureModels.create(it.type)
		node.name = str(it.id)
		node.position = GameState.item_center(d, it)
		node.rotation.y = -int(it.rot) * PI / 2.0
		parent.add_child(node)
		if built:
			FurnitureModels.refresh(node, it)
		else:
			FurnitureModels.make_ghost(node)
		items[it.id] = {"node": node, "sig": sig}
		entry.fade = -1.0
		_dirty[d.id] = true
	for id: String in items.keys():
		if not seen.has(id):
			parent.remove_child(items[id].node)
			items[id].node.queue_free()
			items.erase(id)
			_dirty[d.id] = true

func _refresh() -> void:
	var s := Hra.s
	for d in s.decks:
		if not _decks.has(d.id):
			continue
		var items: Dictionary = _decks[d.id].items
		for it: Dictionary in d.items:
			if not (it.built and d.built) or not items.has(it.id):
				continue
			var node: Node3D = items[it.id].node
			FurnitureModels.refresh(node, it)
			if it.type == "lamp":
				FurnitureModels.set_lamp(node, float(s.flags.get("lamp:" + str(it.id), 0.0)))
			# nově vzniklé díly (zásoby, rostliny) dostanou stejné zprůhlednění jako zbytek
			if _decks[d.id].fade > 0.0:
				StavbyMat.set_fade(node, _decks[d.id].fade)

## Patro nad hráčem, které by ho zakrývalo.
static func covers_player(d: Dictionary, player: Dictionary) -> bool:
	var p: Vector3 = player.pos
	return d.y > p.y + 1.0 and (d.rect as Rect2).grow(UPPER_REACH).has_point(Vector2(p.x, p.z))

func _fade(step: float) -> void:
	var s := Hra.s
	var on_deck: bool = s.player.deck != ""
	for d in s.decks:
		if not _decks.has(d.id):
			continue
		var e: Dictionary = _decks[d.id]
		var want := UPPER_FADE if covers_player(d, s.player) else 0.0
		var roof_want := maxf(want, ROOF_FADE if on_deck else 0.0)
		var k: float = want if e.fade < 0.0 else move_toward(e.fade, want, step * FADE_SPEED)
		var rk: float = roof_want if e.roof_fade < 0.0 else move_toward(e.roof_fade, roof_want, step * FADE_SPEED)
		if k == e.fade and rk == e.roof_fade:
			continue
		e.fade = k
		e.roof_fade = rk
		var node: Node3D = e.node
		for c in node.get_children():
			if c.name == "Roof":
				StavbyMat.set_fade(c, rk)
				# lana, tyče a lem zůstávají čitelnější než látka
				for part in c.get_children():
					if not str(part.name).begins_with("Tarp"):
						StavbyMat.set_fade(part, rk * 0.5)
			elif not c.get_meta("keep", false):
				StavbyMat.set_fade(c, k)

func _process(dt: float) -> void:
	if Hra.s == null:
		return
	_t += dt
	if _t >= REFRESH:
		_t = 0.0
		_refresh()
	_fade(dt)
