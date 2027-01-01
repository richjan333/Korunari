class_name Fire
## Ohniště, kotlík a vaření (kap. 9, 12), kroky dne 2 a vaření na kartě cíle.

const HEARTH_COST := {"kameny": 1, "klady": 1}
const BED_PLANKS := 4

## Hotové kusy daného druhu na hráčově plošině v dosahu: [{deck, item, center}], nejbližší první.
static func near_items(s: GameState, type: String) -> Array:
	var out := []
	var d := s.deck(s.player.deck)
	if d.is_empty():
		return out
	var pos: Vector3 = s.player.pos
	for it: Dictionary in d.items:
		if it.type == type and it.built:
			var c := GameState.item_center(d, it)
			if pos.distance_to(c) <= Balance.REACH:
				out.append({"deck": d, "item": it, "center": c})
	out.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return pos.distance_squared_to(a.center) < pos.distance_squared_to(b.center))
	return out

## Volné místo co nejblíž bodu near, na kterém zrovna nestojí hráč: {cell, rot} nebo {}.
static func spot_for(s: GameState, deck_id: String, type: String, near: Vector2) -> Dictionary:
	var d := s.deck(deck_id)
	if d.is_empty() or not d.built:
		return {}
	var size := Vector2i((d.rect.size / Balance.CELL).round())
	var me := Vector2(s.player.pos.x, s.player.pos.z)
	var best := {}
	var bd := INF
	for rot in 2:
		for x in size.x:
			for z in size.y:
				var cell := Vector2i(x, z)
				if Furniture.why_not(s, deck_id, type, cell, rot) != "":
					continue
				var under := false
				if s.player.deck == deck_id:
					for c in Furniture.cells(type, cell, rot):
						var r := Rect2(d.rect.position + Vector2(c) * Balance.CELL, Vector2.ONE * Balance.CELL)
						under = under or r.grow(Balance.BODY_RADIUS * 0.5).has_point(me)
				var dims := GameState.item_dims(type, rot)
				var mid: Vector2 = d.rect.position + (Vector2(cell) + Vector2(dims) * 0.5) * Balance.CELL
				var dist := mid.distance_to(near) + (100.0 if under else 0.0)
				if dist < bd - 1e-4:
					bd = dist
					best = {"cell": cell, "rot": rot}
	return best

static func tick(s: GameState, dt: float) -> void:
	if s.phase == "sleep":
		return
	var burn := dt / Balance.FUEL_TIME
	for d in s.decks:
		for it: Dictionary in d.items:
			if (it.type != "fire" and it.type != "cauldron") or not it.built:
				continue
			var fuel: float = it.data.fuel
			if fuel <= 0.0:
				continue
			# brambora se peče jen po dobu, kdy oheň skutečně hoří
			if it.data.has("roast") and it.data.roast < 1.0:
				var lit := minf(dt, fuel * Balance.FUEL_TIME) if s.phase == "day" else dt
				it.data.roast = minf(1.0, float(it.data.roast) + lit / Balance.ROAST_TIME)
				if it.data.roast >= 1.0 - 1e-6:
					it.data.roast = 1.0
					Hra.toast.emit("Brambora je upečená.")
					Hra.decks_changed.emit()
			if s.phase == "day": # palivo ubývá jen ve dne
				it.data.fuel = maxf(0.0, fuel - burn)
				if it.data.fuel <= 0.0:
					Hra.decks_changed.emit()

## Kotlík vaří, když má vlastní palivo nebo stojí těsně u hořícího ohniště.
static func cauldron_hot(d: Dictionary, it: Dictionary) -> bool:
	if it.data.fuel > 0.0:
		return true
	var mine := Furniture.cells(it.type, it.cell, it.rot)
	for f: Dictionary in d.items:
		if f.type == "fire" and f.built and f.data.fuel > 0.0:
			for c in Furniture.cells(f.type, f.cell, f.rot):
				for m in mine:
					if maxi(absi(c.x - m.x), absi(c.y - m.y)) <= 1:
						return true
	return false

static func build_hearth(s: GameState) -> void:
	if s.flags.has("ohniste"):
		return
	var deck: String = s.player.deck
	var spot := spot_for(s, deck, "fire", Vector2(s.player.pos.x, s.player.pos.z))
	if spot.is_empty() or not s.pay(HEARTH_COST):
		return
	var id := Furniture.place(s, deck, "fire", spot.cell, spot.rot)
	var hearth := s.find_item(id)
	hearth.item.data.fuel = 1.0
	s.flags["ohniste"] = true
	s.flags["fire_built"] = true # další ohniště z fronty už za plnou cenu
	s.flags["cauldron_built"] = true
	var c := GameState.item_center(hearth.deck, hearth.item)
	var pot := spot_for(s, deck, "cauldron", Vector2(c.x, c.z))
	if pot.is_empty():
		s.stock["cauldron"] = int(s.stock.get("cauldron", 0)) + 1
	else:
		Furniture.place(s, deck, "cauldron", pot.cell, pot.rot)
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()
	Hra.toast.emit("Oheň hoří. K ohništi patří i kotlík.")

static func add_fuel(s: GameState, item_id: String) -> void:
	var e := s.find_item(item_id)
	if e.is_empty() or e.item.data.fuel >= Balance.FUEL_ADD_BELOW or not s.pay({"klady": 1}):
		return
	e.item.data.fuel = 1.0
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()

static func start_roast(s: GameState, item_id: String) -> void:
	var e := s.find_item(item_id)
	if e.is_empty() or e.item.data.has("roast") or e.item.data.fuel <= 0.0 or not s.pay({"brambory": 1}):
		return
	e.item.data["roast"] = 0.0
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()

static func take_roast(s: GameState, item_id: String) -> void:
	var e := s.find_item(item_id)
	if e.is_empty() or e.item.data.get("roast", 0.0) < 1.0:
		return
	e.item.data.erase("roast")
	s.add("pecene", 1)
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()

static func cook(s: GameState, item_id: String) -> void:
	var e := s.find_item(item_id)
	if e.is_empty() or not cauldron_hot(e.deck, e.item) or not s.pay({"brambory": 1}):
		return
	s.add("pecene", 1)
	Hra.bag_changed.emit()

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	if s.phase == "sleep":
		return out
	if not s.deck(s.player.deck).is_empty() and not s.flags.has("ohniste"):
		var reason := Survival.lack(s, HEARTH_COST)
		var spot := spot_for(s, s.player.deck, "fire", Vector2(s.player.pos.x, s.player.pos.z))
		if reason == "" and spot.is_empty():
			reason = "Na téhle plošině není místo."
		out.append(GameAction.make("hearth", "Postavit ohniště", s.player.pos, func(st: GameState) -> void: Fire.build_hearth(st), Balance.HEARTH_TIME, reason, 38, "build"))
	for type: String in ["fire", "cauldron"]:
		for e in near_items(s, type):
			var id: String = e.item.id
			var data: Dictionary = e.item.data
			if data.fuel < Balance.FUEL_ADD_BELOW:
				var label := "Přiložit do ohniště" if type == "fire" else "Přiložit pod kotlík"
				out.append(GameAction.make("fuel:" + id, label, e.center, func(st: GameState) -> void: Fire.add_fuel(st, id), 0.0, Survival.lack(s, {"klady": 1}), 30 if data.fuel > 0.0 else 42))
			if type == "cauldron":
				if s.count("brambory") > 0:
					var cold := "" if cauldron_hot(e.deck, e.item) else "Pod kotlíkem nehoří."
					out.append(GameAction.make("cook:" + id, "Uvařit bramboru", e.center, func(st: GameState) -> void: Fire.cook(st, id), 0.0, cold, 40))
			elif data.has("roast"):
				var raw := "Brambora se ještě peče." if data.roast < 1.0 else ""
				out.append(GameAction.make("take_roast:" + id, "Vzít pečenou bramboru", e.center, func(st: GameState) -> void: Fire.take_roast(st, id), 0.0, raw, 45 if raw == "" else 25))
			elif s.count("brambory") > 0:
				var out_fire := "" if data.fuel > 0.0 else "Oheň vyhasl."
				out.append(GameAction.make("roast:" + id, "Upéct bramboru", e.center, func(st: GameState) -> void: Fire.start_roast(st, id), 0.0, out_fire, 39))
	return out

static func goal(s: GameState) -> Dictionary:
	var shop := Day.deck_center(s.deck("p1"))
	var day2 := _day2_goal(s, shop)
	return day2 if not day2.is_empty() else _cook_goal(s, shop)

static func _g(order: int, title: String, text: String, at: Vector3) -> Dictionary:
	return {"order": order, "title": title, "text": text, "at": at}

## Položka 6: kameny → ohniště → (Marta) → plachta → střecha → postele.
static func _day2_goal(s: GameState, shop: Vector3) -> Dictionary:
	if not s.flags.has("ohniste"):
		if s.count("kameny") < 1:
			return _g(61, "Oheň", "Seber dole kameny na ohniště.", Gather.site_pos(s, "kameny"))
		if s.count("klady") < 1:
			return _g(61, "Oheň", "Vezmi kládu z hromady.", Gather.pile_pos(s))
		return _g(62, "Oheň", "Postav na dílně ohniště.", shop)
	var roof: bool = s.deck("p1").roof
	if not roof:
		if s.count("plachty") < 1:
			if Survival.stored(s, "plachty") > 0:
				var e: Dictionary = s.items_of("shelf")[0]
				return _g(64, "Střecha", "Vezmi plachtu z regálu.", GameState.item_center(e.deck, e.item))
			if Gather.available(s, "plachta").ok:
				return _g(64, "Střecha", "Najdi v lese plachtu.", Gather.site_pos(s, "plachta"))
		elif s.count("klady") < 2:
			return _g(65, "Střecha", "Na střechu vezmi 2 klády.", Gather.pile_pos(s))
		else:
			return _g(65, "Střecha", "Zastřeš dílnu.", shop)
	if Day.player_cot(s).is_empty():
		var text := "Postele: Marta je vyrobí ze 4 prken."
		if Survival.total(s, "prkna") < BED_PLANKS:
			text = "Na postele jsou potřeba 4 prkna."
		if s.flags.get("beds_done", false): # Marta už postele vyrobila: další si hráč objedná sám
			text = "Postel máš ve skladu: postav ji přes Stavění (B)." if int(s.stock.get("cot", 0)) > 0 else "Nemáš postel: objednej ji přes Stavění (B)."
		return _g(66, "Postel", text, shop)
	return {}

## Položka 7: v regálech je méně hotových porcí než lidí.
static func _cook_goal(s: GameState, shop: Vector3) -> Dictionary:
	var people := 0
	for p in s.people:
		if p.get("state", "") == "here":
			people += 1
	var portions := 0
	var bag_portions := 0
	for k in Balance.PORTIONS:
		portions += Survival.stored(s, k)
		bag_portions += s.count(k)
	var shelves := s.items_of("shelf")
	if portions >= people:
		return {}
	if bag_portions > 0 and not shelves.is_empty():
		return _g(72, "Jídlo pro ostatní", "Ulož porce do regálu.", GameState.item_center(shelves[0].deck, shelves[0].item))
	var fires := s.items_of("fire")
	if fires.is_empty():
		return {}
	if s.count("brambory") > 0:
		return _g(70, "Jídlo pro ostatní", "Upeč bramboru.", GameState.item_center(fires[0].deck, fires[0].item))
	if Survival.stored(s, "brambory") > 0:
		return _g(71, "Jídlo pro ostatní", "Vezmi brambory z regálu a upeč je.", shop)
	return {}
