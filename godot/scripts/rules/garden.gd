class_name Garden
## Záhonek a sběrač vody (kap. 9, 12).

const GROW_TIME := 240.0
const WATERED_RATE := 2.2
const HARVEST := 4
const WATER_MAX := 3
const RAIN_ROOF := 3
const RAIN_OPEN := 2
const PLANTER_COST := {"prkna": 2, "hlina": 1}
const COLLECTOR_COST := {"sud": 1, "prkna": 2}
const PLANTER_TIME := 1.5
const COLLECTOR_TIME := 1.8
const PICK_TIME := 0.8

## Vzhled růstu: 0 zasazeno (i prázdný), 1, 2, 3 = zralé.
static func stage(item: Dictionary) -> int:
	if not item.data.get("planted", false):
		return 0
	return clampi(int(float(item.data.grow) * 3.0 + 1e-6), 0, 3)

static func tick(s: GameState, dt: float) -> void:
	if s.phase != "day":
		return
	for e in s.items_of("planter"):
		var data: Dictionary = e.item.data
		if not data.planted or data.grow >= 1.0:
			continue
		var before := stage(e.item)
		data.grow = minf(1.0, float(data.grow) + dt / GROW_TIME * (WATERED_RATE if data.watered else 1.0))
		if data.grow >= 1.0 - 1e-6:
			data.grow = 1.0
		if stage(e.item) != before:
			Hra.decks_changed.emit()

## Zalití platí do rána.
static func morning(s: GameState, _report: Array[String]) -> void:
	for e in s.items_of("planter"):
		e.item.data.watered = false

## Ranní déšť; vrací, kolik vody celkem přibylo.
static func fill_collectors(s: GameState) -> int:
	var got := 0
	for e in s.items_of("collector"):
		var before: int = e.item.data.water
		e.item.data.water = mini(WATER_MAX, before + (RAIN_ROOF if Decks.covered(s, e.deck.id, e.item) else RAIN_OPEN))
		got += int(e.item.data.water) - before
	return got

static func _build(s: GameState, type: String, cost: Dictionary) -> bool:
	var deck: String = s.player.deck
	var spot := Fire.spot_for(s, deck, type, Vector2(s.player.pos.x, s.player.pos.z))
	if spot.is_empty() or not s.pay(cost):
		return false
	Furniture.place(s, deck, type, spot.cell, spot.rot)
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()
	return true

## První záhonek; bez osiva i brambory k němu patří jedno osivo.
static func build_planter(s: GameState) -> void:
	if not s.items_of("planter", false).is_empty() or not _build(s, "planter", PLANTER_COST):
		return
	if Survival.total(s, "osivo") == 0 and Survival.total(s, "brambory") == 0:
		s.add("osivo", 1)
		Hra.bag_changed.emit()
		Hra.toast.emit("V hlíně bylo jedno osivo.")

static func build_collector(s: GameState) -> void:
	_build(s, "collector", COLLECTOR_COST)

static func plant(s: GameState, item_id: String, key: String) -> void:
	var e := s.find_item(item_id)
	if e.is_empty() or e.item.data.planted or not s.pay({key: 1}):
		return
	e.item.data.planted = true
	e.item.data.grow = 0.0
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()

static func water(s: GameState, item_id: String) -> void:
	var e := s.find_item(item_id)
	if e.is_empty() or e.item.data.watered or not e.item.data.planted or not s.pay({"voda": 1}):
		return
	e.item.data.watered = true
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()

static func harvest(s: GameState, item_id: String) -> void:
	var e := s.find_item(item_id)
	if e.is_empty() or not e.item.data.planted or e.item.data.grow < 1.0:
		return
	e.item.data.planted = false
	e.item.data.grow = 0.0
	s.add("brambory", HARVEST)
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()

static func take_water(s: GameState, item_id: String) -> void:
	var e := s.find_item(item_id)
	if e.is_empty() or e.item.data.water < 1 or s.count("vedro") < 1 or s.count("voda") >= 1:
		return
	e.item.data.water -= 1
	s.add("voda", 1)
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	var deck: String = s.player.deck
	if s.phase == "sleep" or s.deck(deck).is_empty():
		return out
	var me := Vector2(s.player.pos.x, s.player.pos.z)
	if s.day >= 3 and s.items_of("planter", false).is_empty():
		var reason := Survival.lack(s, PLANTER_COST)
		if reason == "" and Fire.spot_for(s, deck, "planter", me).is_empty():
			reason = "Tady není místo."
		out.append(GameAction.make("build_planter", "Postavit záhonek", s.player.pos, func(st: GameState) -> void: Garden.build_planter(st), PLANTER_TIME, reason, 18, "build"))
	if s.count("sud") > 0:
		var reason := Survival.lack(s, COLLECTOR_COST)
		if reason == "" and Fire.spot_for(s, deck, "collector", me).is_empty():
			reason = "Tady není místo."
		out.append(GameAction.make("build_collector", "Postavit sběrač vody", s.player.pos, func(st: GameState) -> void: Garden.build_collector(st), COLLECTOR_TIME, reason, 17, "build"))
	for e in Fire.near_items(s, "planter"):
		var id: String = e.item.id
		var data: Dictionary = e.item.data
		if not data.planted:
			var any := false
			for key: String in ["osivo", "brambory"]:
				if s.count(key) > 0:
					any = true
					var label := "Zasadit osivo" if key == "osivo" else "Zasadit bramboru"
					out.append(GameAction.make("plant_%s:%s" % [key, id], label, e.center, func(st: GameState) -> void: Garden.plant(st, id, key), PICK_TIME, "", 37))
			if not any:
				out.append(GameAction.make("plant:" + id, "Zasadit", e.center, func(_st: GameState) -> void: pass, 0.0, "Chybí osivo nebo brambora", 16))
		elif data.grow >= 1.0:
			out.append(GameAction.make("harvest:" + id, "Sklidit brambory", e.center, func(st: GameState) -> void: Garden.harvest(st, id), PICK_TIME, "", 44, "gather"))
		elif not data.watered:
			var dry := "" if s.count("voda") > 0 else "Nemáš vodu."
			out.append(GameAction.make("water:" + id, "Zalít záhonek", e.center, func(st: GameState) -> void: Garden.water(st, id), PICK_TIME, dry, 36 if dry == "" else 16))
	for e in Fire.near_items(s, "collector"):
		var id: String = e.item.id
		var reason := ""
		if s.count("vedro") < 1:
			reason = "Chybí vědro."
		elif e.item.data.water < 1:
			reason = "Sběrač je prázdný."
		elif s.count("voda") >= 1:
			reason = "Vědro je plné."
		out.append(GameAction.make("take_water:" + id, "Nabrat vodu ze sběrače", e.center, func(st: GameState) -> void: Garden.take_water(st, id), PICK_TIME, reason, 34 if reason == "" else 11))
	return out

static func goal(s: GameState) -> Dictionary:
	if s.day < 3:
		return {}
	var shop := Day.deck_center(s.deck("p1"))
	if s.items_of("planter").is_empty():
		return {} if s.count("hlina") < 1 else {"order": 93, "title": "Záhonek", "text": "Postav záhonek (2 prkna a hlína).", "at": shop}
	if s.items_of("shelf").is_empty():
		return {"order": 94, "title": "Zásoby", "text": "Postav regál.", "at": shop}
	if s.day < 4:
		return {}
	if Gather.available(s, "sud").ok:
		return {"order": 95, "title": "Voda", "text": "Vezmi u potoka sud a vědro.", "at": Gather.site_pos(s, "sud")}
	if s.items_of("collector").is_empty() and s.flags.get("sud", false):
		var text := "Postav sběrač vody (sud a 2 prkna)."
		if int(s.stock.get("collector", 0)) > 0: # zbouraný sběrač čeká ve skladu, sud už v zásobách není
			text = "Sběrač vody máš ve skladu: postav ho přes Stavění (B)."
		return {"order": 96, "title": "Voda", "text": text, "at": shop}
	return {}
