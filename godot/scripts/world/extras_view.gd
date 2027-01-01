class_name ExtrasView
extends Node3D
## Vzhled věcí, které pravidla umějí a nikdo jiný je nekreslí: kabely, obrana u žebříku, obchodník,
## příběhové stavby a drobný život. Každá věc je „slot“ s podpisem: přestaví se, jen když se podpis změní.

const REFRESH := 0.25

var _slots := {}          # klíč → {sig:String, node:Node3D}
var life: ExtrasLife
var _t := 0.0

func _ready() -> void:
	life = ExtrasLife.new()
	life.name = "Life"
	add_child(life)
	Hra.state_loaded.connect(_reset)
	Hra.decks_changed.connect(sync)
	if Hra.s:
		sync()

func _reset() -> void:
	for key: String in _slots.keys():
		_drop(key)
	life.reset()
	sync()

func _drop(key: String) -> void:
	var n: Node3D = _slots[key].node
	remove_child(n)
	n.queue_free()
	_slots.erase(key)

## Uzel dané věci, nebo null. Klíče: "wire:a|b", "def:<prvek>", "trader", "prop:<druh>:<pořadí>".
func slot(key: String) -> Node3D:
	return _slots[key].node if _slots.has(key) else null

func keys(prefix := "") -> Array[String]:
	var out: Array[String] = []
	for k: String in _slots:
		if k.begins_with(prefix):
			out.append(k)
	return out

## Co má právě stát: klíč → [podpis, stavitel () -> Node3D].
static func wanted(s: GameState) -> Dictionary:
	var out := {}
	var layout := []
	for d in s.decks:
		layout.append([d.id, d.rect, d.y, d.built, d.trees])
	for w in s.wires:
		var a := Energy.anchor(s, w.a)
		var b := Energy.anchor(s, w.b)
		if a == Vector3.ZERO or b == Vector3.ZERO:
			continue
		out["wire:%s|%s" % [w.a, w.b]] = [var_to_str([a, b, layout]), func() -> Node3D: return ExtrasCables.build(s, w.a, w.b)]
	for key: String in Defense.PARTS:
		var built: bool = s.defense.has(key)
		if not built and s.day < Defense.UNLOCK_DAY:
			continue
		var pts := int(s.defense[key]) if built else -1
		var at := Defense.spot(s, key)
		var yaw := ExtrasDefense.facing(s)
		out["def:" + key] = [var_to_str([pts, at, yaw]), func() -> Node3D: return ExtrasDefense.build(key, pts, at, yaw)]
	if Trader.here(s):
		out["trader"] = ["tu", func() -> Node3D: return ExtrasProps.trader()]
	var count := {}
	for p in Story.props(s):
		var kind: String = p.kind
		var i: int = count.get(kind, 0)
		count[kind] = i + 1
		# ošetřovna si natočí lehátko do volné strany, proto v podpisu i nábytek dílny
		var free := ExtrasProps.free_side(s, p.deck, p.pos) if kind == "osetrovna" else 0
		out["prop:%s:%d" % [kind, i]] = [var_to_str([p.pos, p.deck, p.on, free]), func() -> Node3D: return ExtrasProps.build(p, free)]
	return out

func sync() -> void:
	var s := Hra.s
	if s == null:
		return
	var want := wanted(s)
	for key: String in _slots.keys():
		if not want.has(key) or want[key][0] != _slots[key].sig:
			_drop(key)
	for key: String in want:
		if _slots.has(key):
			continue
		var node: Node3D = want[key][1].call()
		node.name = key.validate_node_name()
		add_child(node)
		_slots[key] = {"sig": want[key][0], "node": node}
	_state(s)

## Drobné stavy bez přestavby: proud v kabelech a denní doba pro světla a zvířata.
func _state(s: GameState) -> void:
	var live := {}
	for isl in Energy.islands(s):
		if isl.demand > 0.0 and (isl.supply > 0.0 or isl.charge > 0.0):
			for id: String in isl.nodes:
				live[id] = true
	for w in s.wires:
		var n := slot("wire:%s|%s" % [w.a, w.b])
		if n:
			ExtrasCables.set_live(n, live.has(w.a))
	life.refresh(s)

func _process(dt: float) -> void:
	if Hra.s == null:
		return
	_t += dt
	if _t >= REFRESH:
		_t = 0.0
		sync()
