class_name GameState
extends RefCounted
## Celý stav hry jako prostá data (kap. 4). Ukládá se všechno, co je tady; vzhled si nic nepamatuje.
## Slovníky obsahují jen hodnoty, které umí FileAccess.store_var (čísla, text, Vector, Rect2, pole, slovníky).

var version := 1
var day := 2
var phase := "day"            ## "day" | "night" | "sleep"
var clock := 0.0              ## s od rána; v noci stojí na délce dne
var time := 0.0               ## s hry celkem (mihotání, periodické děje)
var fast := false
var rain := 0.0               ## 0..1, plynule
## Hráč. deck: "" = zem, jinak id plošiny, na lávce id plošiny, které lávka patří, s předponou "b:".
var player := {"pos": Vector3(0.6, 0, 2.2), "deck": "", "yaw": 0.0, "health": 100.0, "food": 90.0, "fatigue": 0.0, "used": {}, "pose": ""}
var bag := {}                 ## batoh: klíč z Balance.GOODS → počet
var stock := {}               ## nábytek ve skladu: typ → počet
## Plošina: {id, tree:String, trees:Array[String], y:float, rect:Rect2 (x, z), braces:Array[Vector2] rohy, link:{kind:"ladder"|"bridge",
##  from:"ground"|id, a:Vector3 dole/na from, b:Vector3 na této plošině}, roof:bool, built:bool, items:Array[item]}
## Item: {id, type:String (Balance.FURNITURE), cell:Vector2i levý zadní roh, rot:int 0..3, built:bool, data:Dictionary}
##  data podle typu: fire/cauldron {fuel:0..1}, shelf {goods:{}}, planter {planted:bool, grow:0..1, watered:bool},
##  collector {water:int}, battery {charge:float}, cot {owner:"player"|"marta"}, bunk {beds:[id, id]}
var decks: Array[Dictionary] = []
var orders: Array[Dictionary] = []   ## fronta práce: {id, kind, …, worker:String, step:String, t:float}
var wires: Array[Dictionary] = []    ## {a:item id, b:item id, len:int}; "kolo" = vodní kolo
## Člověk: {id, pos:Vector3, deck:String, yaw:float, pose:String (klip), carry:String, role:String, job:Dictionary, bed:item id,
##  mood:float, hungry:int, ate:int den, state:"coming"|"waiting"|"here"|"left"|"away", path:Array}
var people: Array[Dictionary] = []
var piles: Array[int] = [6, 6, 6, 6, 6, 6]
var taken := {}               ## místo → den posledního sebrání
var flags := {}               ## jednorázové události a cíle: jméno → true / číslo
var defense := {}             ## prvek → body
var threats: Array[Dictionary] = []  ## krysy a nakažení (neukládá se nutně, ale smí)
var story := {}
var next_id := 1

func new_id(prefix: String) -> String:
	next_id += 1
	return "%s%d" % [prefix, next_id]

func day_length() -> float:
	return Balance.FAST_DAY_LENGTH if fast else Balance.DAY2_LENGTH if day <= 2 else Balance.DAY_LENGTH

## Podíl uplynulého dne 0..1.
func day_part() -> float:
	return clampf(clock / day_length(), 0.0, 1.0)

func is_day() -> bool:
	return phase == "day"

func deck(id: String) -> Dictionary:
	for d in decks:
		if d.id == id:
			return d
	return {}

func person(id: String) -> Dictionary:
	for p in people:
		if p.id == id:
			return p
	return {}

func count(key: String) -> int:
	return int(bag.get(key, 0))

func add(key: String, n: int) -> void:
	bag[key] = count(key) + n
	assert(bag[key] >= 0, "záporné zásoby: " + key)

## Nejdřív zkontroluje vše, potom odečte vše. Vrací false a nic nemění, když něco chybí.
func pay(cost: Dictionary) -> bool:
	if not missing(cost).is_empty():
		return false
	for k: String in cost:
		add(k, -int(cost[k]))
	return true

## Co v batohu chybí: {klíč: počet}.
func missing(cost: Dictionary) -> Dictionary:
	var out := {}
	for k: String in cost:
		if count(k) < int(cost[k]):
			out[k] = int(cost[k]) - count(k)
	return out

## "Chybí 2 prkna, 1 kláda" nebo "".
static func missing_text(m: Dictionary) -> String:
	if m.is_empty():
		return ""
	var parts: Array[String] = []
	for k: String in m:
		parts.append("%s %d %s" % [Balance.GOODS[k][0].to_lower(), m[k], Balance.GOODS[k][1]])
	return "Chybí " + ", ".join(parts)

## Jeden kus vybavení i s plošinou: {deck, item} nebo {}.
func find_item(item_id: String) -> Dictionary:
	for d in decks:
		for it: Dictionary in d.items:
			if it.id == item_id:
				return {"deck": d, "item": it}
	return {}

func items_of(type: String, built_only := true) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for d in decks:
		for it: Dictionary in d.items:
			if it.type == type and (it.built or not built_only):
				out.append({"deck": d, "item": it})
	return out

## Rozměr kusu v buňkách po otočení.
static func item_dims(type: String, rot: int) -> Vector2i:
	var c: Vector2i = Balance.FURNITURE[type].cells
	return Vector2i(c.y, c.x) if rot % 2 else c

## Střed kusu ve světě (na palubě).
static func item_center(d: Dictionary, it: Dictionary) -> Vector3:
	var c := item_dims(it.type, it.rot)
	return Vector3(d.rect.position.x + (it.cell.x + c.x * 0.5) * Balance.CELL, d.y, d.rect.position.y + (it.cell.y + c.y * 0.5) * Balance.CELL)

## Dílna: první plošina (kap. 2). Hlavní smrk prochází jejím rohem, žebřík ze země.
static func workshop() -> Dictionary:
	return {"id": "p1", "tree": "t0", "trees": ["t0"], "y": 3.2, "rect": Rect2(-3.48, -3.32, 3.0, 3.0), "braces": [Vector2(-0.48, -0.32)], "link": {"kind": "ladder", "from": "ground", "a": Vector3(-0.73, 0, 0.28), "b": Vector3(-0.73, 3.2, -0.32)}, "roof": false, "built": true, "items": []}

## Nová hra přímo ve dni 2 (přeskočený útěk): dílna stojí, ostatní čeká na hráče.
static func fresh() -> GameState:
	var s := GameState.new()
	s.decks.append(workshop())
	return s

const _SKIP := ["RefCounted", "script"]

func to_dict() -> Dictionary:
	var out := {}
	for p in get_property_list():
		if p.usage & PROPERTY_USAGE_SCRIPT_VARIABLE:
			var v: Variant = get(p.name)
			out[p.name] = v.duplicate(true) if v is Dictionary or v is Array else v
	return out

static func from_dict(d: Dictionary) -> GameState:
	var s := GameState.new()
	for p in s.get_property_list():
		if p.usage & PROPERTY_USAGE_SCRIPT_VARIABLE and d.has(p.name):
			var v: Variant = d[p.name]
			if v is Array:
				(s.get(p.name) as Array).assign(v.duplicate(true))
			elif v is Dictionary:
				s.set(p.name, v.duplicate(true))
			elif typeof(v) == typeof(s.get(p.name)):
				s.set(p.name, v)
	return s
