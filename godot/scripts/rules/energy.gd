class_name Energy
## Vodní kolo, kabely a elektrické ostrovy (kap. 16). Uzly: "kolo" a id postavených elektrických kusů.
## Jas lamp 0..1 je v s.flags["lamp:<id>"], náboj baterií v item.data.charge.

const WHEEL_COST := {"dynamo": 1, "prkna": 4, "hrebiky": 3}
const WHEEL_TIME := 2.4
const WHEEL_POWER := 3.0
const SOLAR_POWER := 2.0
const SOLAR_RAIN := 1.0
const TURBINE_CYCLE: Array[int] = [0, 1, 2, 3, 2, 1, 1, 0, 2, 3]
const LAMP_DEMAND := 1.0
const CAPACITY := 120.0
const MAX_RATE := 2.0
const CABLE_SLACK := 1.06
const CABLE_MAX := 24
## Výška svorky nad palubou (u kola nad zemí).
const ANCHOR_Y := {"lamp": 1.6, "solar": 0.6, "turbine": 1.8, "battery": 0.4, "kolo": 1.1}
const SOURCES: Array[String] = ["kolo", "solar", "turbine"]

static func unlocked(s: GameState) -> bool:
	return bool(s.flags.get("kolo", false))

static func wheel_pos() -> Vector3:
	var p: Vector2 = WorldMap.SITES.kolo
	return Vector3(p.x, 0, p.y)

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	var at := wheel_pos()
	if unlocked(s) or s.phase == "sleep" or s.player.deck != "" or (s.player.pos as Vector3).distance_to(at) > Balance.REACH:
		return out
	out.append(GameAction.make("wheel", "Postavit vodní kolo", at, func(st: GameState) -> void: Energy.build_wheel(st), WHEEL_TIME, GameState.missing_text(s.missing(WHEEL_COST)), 40))
	return out

static func build_wheel(s: GameState) -> bool:
	if unlocked(s) or not s.pay(WHEEL_COST):
		return false
	s.flags["kolo"] = true
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()
	Hra.toast.emit("Vodní kolo se točí. Můžeš stavět elektřinu.")
	return true

## Typ uzlu: "kolo", typ elektrického kusu, nebo "".
static func _kind(s: GameState, id: String) -> String:
	if id == "kolo":
		return "kolo" if unlocked(s) else ""
	var f := s.find_item(id)
	if f.is_empty() or not f.item.built or not Balance.FURNITURE[f.item.type].get("electric", false):
		return ""
	return f.item.type

## Kotevní bod kabelu; Vector3.ZERO, když uzel není.
static func anchor(s: GameState, id: String) -> Vector3:
	if id == "kolo":
		return wheel_pos() + Vector3(0, ANCHOR_Y.kolo, 0)
	var f := s.find_item(id)
	if f.is_empty():
		return Vector3.ZERO
	return GameState.item_center(f.deck, f.item) + Vector3(0, ANCHOR_Y.get(f.item.type, 0.5), 0)

## Metry kabelu mezi dvěma uzly.
static func wire_length(s: GameState, a: String, b: String) -> int:
	return ceili(anchor(s, a).distance_to(anchor(s, b)) * CABLE_SLACK - 0.0001)

static func why_not_wire(s: GameState, a: String, b: String) -> String:
	if not unlocked(s):
		return "Nejdřív postav vodní kolo."
	var ka := _kind(s, a)
	var kb := _kind(s, b)
	if a == b or ka == "" or kb == "":
		return "Tohle nejde zapojit."
	for w in s.wires:
		if (w.a == a and w.b == b) or (w.a == b and w.b == a):
			return "Už jsou propojené."
	if SOURCES.has(ka) and SOURCES.has(kb):
		return "Dva zdroje nelze spojit přímo."
	var length := wire_length(s, a, b)
	if length > CABLE_MAX:
		return "Je to moc daleko: kabel může mít nejvýš %d m." % CABLE_MAX
	return GameState.missing_text(s.missing({"kabel": length}))

## Natáhne kabel; vrací důvod, proč to nejde, nebo "".
static func connect_wire(s: GameState, a: String, b: String) -> String:
	var why := why_not_wire(s, a, b)
	if why != "":
		return why
	var length := wire_length(s, a, b)
	s.pay({"kabel": length})
	s.wires.append({"a": a, "b": b, "len": length})
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()
	return ""

static func disconnect_wire(s: GameState, a: String, b: String) -> void:
	for i in range(s.wires.size() - 1, -1, -1):
		var w: Dictionary = s.wires[i]
		if (w.a == a and w.b == b) or (w.a == b and w.b == a):
			s.add("kabel", int(w.len))
			s.wires.remove_at(i)
			Hra.bag_changed.emit()
			Hra.decks_changed.emit()

## Výkon zdroje ve W; item = kus nábytku, nebo {type: "kolo"}.
static func production(s: GameState, item: Dictionary) -> float:
	match item.get("type", ""):
		"kolo":
			return WHEEL_POWER if unlocked(s) else 0.0
		"solar":
			return 0.0 if s.phase != "day" else SOLAR_RAIN if s.rain > 0.3 else SOLAR_POWER
		"turbine":
			return float(TURBINE_CYCLE[(s.day * 3 + floori(s.time / 30.0)) % TURBINE_CYCLE.size()])
	return 0.0

## Souvislé skupiny uzlů: [{nodes, supply, demand, charge, level}]; level = jas lamp právě teď.
static func islands(s: GameState) -> Array[Dictionary]:
	var items := {}
	if unlocked(s):
		items["kolo"] = {"type": "kolo"}
	for d in s.decks:
		for it: Dictionary in d.items:
			if it.built and Balance.FURNITURE[it.type].get("electric", false):
				items[it.id] = it
	var next := {}
	for id: String in items:
		next[id] = []
	for w in s.wires:
		if next.has(w.a) and next.has(w.b):
			next[w.a].append(w.b)
			next[w.b].append(w.a)
	var out: Array[Dictionary] = []
	var seen := {}
	for start: String in items:
		if seen.has(start):
			continue
		var nodes: Array[String] = [start]
		seen[start] = true
		var i := 0
		while i < nodes.size():
			for n: String in next[nodes[i]]:
				if not seen.has(n):
					seen[n] = true
					nodes.append(n)
			i += 1
		var supply := 0.0
		var demand := 0.0
		var charge := 0.0
		var spare := 0.0 # co teď umí dodat baterie
		for id in nodes:
			var it: Dictionary = items[id]
			supply += production(s, it)
			if it.type == "lamp":
				demand += LAMP_DEMAND
			elif it.type == "battery":
				var c: float = it.data.get("charge", 0.0)
				charge += c
				if c > 0.0:
					spare += MAX_RATE
		var level := minf(1.0, (supply + spare) / demand) if demand > 0.0 else 1.0
		out.append({"nodes": nodes, "supply": supply, "demand": demand, "charge": charge, "level": level})
	return out

static func tick(s: GameState, dt: float) -> void:
	if s.phase == "sleep" or dt <= 0.0:
		return
	var lamps := {}
	for isl in islands(s):
		var batteries: Array[Dictionary] = []
		var lamp_ids: Array[String] = []
		for id: String in isl.nodes:
			var f := s.find_item(id)
			if f.is_empty():
				continue
			if f.item.type == "battery":
				batteries.append(f.item.data)
			elif f.item.type == "lamp":
				lamp_ids.append(id)
		var balance: float = (isl.supply - isl.demand) * dt
		var got := 0.0
		if balance > 0.0:
			_share(batteries, balance, dt, 1.0)
		elif balance < 0.0:
			got = _share(batteries, -balance, dt, -1.0)
		var level := 0.0
		if isl.demand > 0.0:
			level = clampf((isl.supply + got / dt) / isl.demand, 0.0, 1.0)
		for id in lamp_ids:
			lamps["lamp:" + id] = level
	for key: String in s.flags.keys():
		if key.begins_with("lamp:") and not lamps.has(key):
			s.flags.erase(key)
	s.flags.merge(lamps, true)

## Rozdělí energii mezi baterie (sign 1 nabíjí, -1 vybíjí); vrací, kolik se přesunulo.
static func _share(batteries: Array[Dictionary], amount: float, dt: float, sign_: float) -> float:
	var room := func(b: Dictionary) -> float:
		var c: float = b.get("charge", 0.0)
		return CAPACITY - c if sign_ > 0.0 else c
	# od nejmenší rezervy, ať se podíl nevyužitý plnou baterií přesune na ostatní
	var order := batteries.duplicate()
	order.sort_custom(func(x: Dictionary, y: Dictionary) -> bool: return room.call(x) < room.call(y))
	var moved := 0.0
	for i in order.size():
		var b: Dictionary = order[i]
		var take := minf(minf((amount - moved) / (order.size() - i), MAX_RATE * dt), room.call(b))
		b["charge"] = clampf(float(b.get("charge", 0.0)) + sign_ * take, 0.0, CAPACITY)
		moved += take
	return moved

static func goal(s: GameState) -> Dictionary:
	if unlocked(s) or s.count("dynamo") <= 0:
		return {}
	return {"order": 112, "title": "Vodní kolo", "text": "Postav u potoka vodní kolo: alternátor, 4 prkna a 3 hřebíky.", "at": wheel_pos()}
