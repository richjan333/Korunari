class_name Work
## Fronta práce (kap. 10) a společné zásoby. Zakázka: {id, kind:"item"|"deck"|"roof", type, item, deck, title, cost, worker, note, wait}.
## Materiál se odečte až při dokončení; dřív se jen kontroluje.

const MAKE_TIME := 1.7
const MOUNT_TIME := 2.4
const DECK_TIME := 3.2
const ROOF_TIME := 2.05
## Kdo bere zakázky, v tomto pořadí.
const WORKERS: Array[String] = ["marta", "jirka"]
const FIRST_FIRE_COST := {"kameny": 1, "klady": 1}
const PILE_KEYS := {"klady": "logs", "prkna": "planks"}

# ---------------------------------------------------------------- zásoby

## Odkud se bere: dosažitelné regály, hromádky u kozlíku a nakonec batoh hráče.
## Zdroj: {kind:"shelf"|"pile"|"bag", store: Dictionary}
static func sources(s: GameState, deck: String) -> Array:
	var out: Array = []
	var piles: Array = []
	var known := {}
	for d in s.decks:
		if not d.built:
			continue
		for it: Dictionary in d.items:
			if not it.built or (it.type != "shelf" and it.type != "saw"):
				continue
			if not known.has(d.id):
				known[d.id] = Nav.reachable(s, deck, d.id)
			if not known[d.id]:
				continue
			if it.type == "saw":
				piles.append({"kind": "pile", "store": it.data})
			else:
				if not it.data.has("goods"):
					it.data.goods = {}
				out.append({"kind": "shelf", "store": it.data.goods})
	out.append_array(piles)
	out.append({"kind": "bag", "store": s.bag})
	return out

static func _key(src: Dictionary, good: String) -> String:
	return String(PILE_KEYS.get(good, "")) if src.kind == "pile" else good

static func amount(src: Dictionary, good: String) -> int:
	return int(src.store.get(_key(src, good), 0))

## Co z ceny chybí ve všech dosažitelných zdrojích: {klíč: počet}.
static func available(s: GameState, cost: Dictionary, deck := "p1") -> Dictionary:
	var out := {}
	if cost.is_empty():
		return out
	var from := sources(s, deck)
	for good: String in cost:
		var n := 0
		for src: Dictionary in from:
			n += amount(src, good)
		if n < int(cost[good]):
			out[good] = int(cost[good]) - n
	return out

## Vezme n kusů; všechno, nebo nic.
static func take(s: GameState, good: String, n: int, deck := "p1", with_bag := true) -> bool:
	var from := sources(s, deck).filter(func(src: Dictionary) -> bool: return with_bag or src.kind != "bag")
	var have := 0
	for src: Dictionary in from:
		have += amount(src, good)
	if have < n:
		return false
	for src: Dictionary in from:
		var k := mini(n, amount(src, good))
		if k > 0:
			src.store[_key(src, good)] = amount(src, good) - k
			n -= k
	Hra.bag_changed.emit()
	return true

static func pay(s: GameState, cost: Dictionary, deck := "p1") -> bool:
	if not available(s, cost, deck).is_empty():
		return false
	for good: String in cost:
		take(s, good, int(cost[good]), deck)
	return true

## Uloží do dosažitelného regálu, dřevo případně ke kozlíku, jinak hráči do batohu.
static func deposit(s: GameState, good: String, n: int, deck := "p1") -> void:
	var from := sources(s, deck)
	var to: Dictionary = from[-1]
	for src: Dictionary in from:
		if src.kind == "shelf" or (src.kind == "pile" and PILE_KEYS.has(good)):
			to = src
			break
	to.store[_key(to, good)] = amount(to, good) + n
	Hra.bag_changed.emit()

# ---------------------------------------------------------------- objednávky

static func _add(s: GameState, data: Dictionary) -> void:
	var o := {"id": s.new_id("o"), "worker": "", "note": "", "wait": 0.0, "type": "", "item": "", "cost": {}}
	o.merge(data, true)
	s.orders.append(o)
	Hra.decks_changed.emit()

static func order_item(s: GameState, type: String, deck_id: String, cell: Vector2i, rot: int) -> String:
	if type == "cauldron" and s.items_of("fire").is_empty():
		return "Kotlík dostaneš s prvním ohništěm."
	var why := Furniture.why_not(s, deck_id, type, cell, rot)
	if why != "":
		return why
	var id := Furniture.place(s, deck_id, type, cell, rot, false)
	_add(s, {"kind": "item", "type": type, "item": id, "deck": deck_id, "title": Balance.FURNITURE[type].name})
	return ""

static func order_deck(s: GameState, spec: Dictionary) -> String:
	var p := Decks.propose(s, spec)
	if not p.ok:
		return p.reason
	var d: Dictionary = p.deck
	d.id = s.new_id("p")
	s.decks.append(d)
	var size: Vector2 = (d.rect as Rect2).size
	_add(s, {"kind": "deck", "deck": d.id, "cost": p.cost, "title": ("Plošina %s×%s m" % [size.x, size.y]).replace(".0", "").replace(".", ",")})
	return ""

static func order_roof(s: GameState, deck_id: String) -> String:
	var why := Decks.roof_why_not(s, deck_id)
	if why != "":
		return why
	if s.orders.any(func(o: Dictionary) -> bool: return o.kind == "roof" and o.deck == deck_id):
		return "Střecha už je objednaná."
	_add(s, {"kind": "roof", "deck": deck_id, "title": "Střecha"})
	return ""

static func _order(s: GameState, id: String) -> Dictionary:
	for o in s.orders:
		if o.id == id:
			return o
	return {}

static func _release(s: GameState, o: Dictionary) -> void:
	var p := s.person(o.worker)
	o.worker = ""
	if not p.is_empty() and p.job.get("order", "") == o.id:
		People.end_job(p)

static func cancel(s: GameState, order_id: String) -> void:
	var o := _order(s, order_id)
	if o.is_empty():
		return
	_release(s, o)
	if o.kind == "item":
		var f := s.find_item(o.item)
		if not f.is_empty() and not f.item.built:
			Furniture.remove(s, o.item)
	elif o.kind == "deck":
		var d := s.deck(o.deck)
		if not d.is_empty() and not d.built:
			s.decks.erase(d)
	s.orders.erase(o)
	Hra.decks_changed.emit()

static func move_up(s: GameState, order_id: String) -> void:
	var i := s.orders.find(_order(s, order_id))
	if i > 0:
		var o := s.orders[i]
		s.orders[i] = s.orders[i - 1]
		s.orders[i - 1] = o
		Hra.decks_changed.emit()

## Cena v okamžiku dokončení; první kusy a sklad podle kap. 12.
static func cost_of(s: GameState, o: Dictionary) -> Dictionary:
	if o.kind == "deck":
		return o.cost
	if o.kind == "roof":
		return Decks.roof_cost(s, o.deck)
	var type: String = o.type
	if int(s.stock.get(type, 0)) > 0:
		return {}
	var first: bool = not s.flags.get(type + "_built", false) and s.items_of(type).is_empty()
	if first and type == "fire":
		return FIRST_FIRE_COST
	if first and type == "saw":
		return {}
	var cost: Dictionary = (Balance.FURNITURE[type].cost as Dictionary).duplicate()
	if first and type == "planter":
		cost.hlina = 1
	return cost

static func list(s: GameState) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for o in s.orders:
		var missing := ""
		if o.worker == "":
			missing = GameState.missing_text(available(s, cost_of(s, o)))
			if missing == "":
				missing = o.note
		out.append({"id": o.id, "title": o.title, "status": "čeká" if o.worker == "" else "pracuje se", "worker": o.worker, "missing": missing})
	return out

# ---------------------------------------------------------------- práce

static func tick(s: GameState, dt: float) -> void:
	if s.orders.is_empty():
		return
	_prune(s)
	if s.phase != "day": # v noci se nepracuje
		for o in s.orders:
			if o.worker != "":
				_release(s, o)
		return
	var sick := Story.sick(s)
	for id in WORKERS:
		var p := s.person(id)
		if p.is_empty() or p.state != "here" or (sick.has(id) and p.job.is_empty()):
			continue
		if p.job.get("by", "") == "work":
			_run(s, p, dt)
		elif _free(s, p):
			_claim(s, p)
			if p.job.get("by", "") == "work":
				_run(s, p, dt)

## Smí si vzít zakázku? Vlastní řezání nebo roli smí nechat, jídlo, večer a náklad ne.
static func _free(s: GameState, p: Dictionary) -> bool:
	if s.time < float(p.get("assign_at", 0.0)) or p.carry != "" or not (p.get("climb", {}) as Dictionary).is_empty():
		return false
	var job: Dictionary = p.job
	return job.is_empty() or (job.by != "people" and not job.get("hold", false) and int(job.get("logs", 0)) == 0)

## Zakázky, jejichž cíl zmizel, se zahodí.
static func _prune(s: GameState) -> void:
	for o: Dictionary in s.orders.duplicate():
		var gone := false
		match String(o.kind):
			"item":
				var f := s.find_item(o.item)
				gone = f.is_empty() or f.item.built
			"deck":
				var d := s.deck(o.deck)
				gone = d.is_empty() or d.built
			"roof":
				var d := s.deck(o.deck)
				gone = d.is_empty() or d.roof
		if gone:
			_release(s, o)
			s.orders.erase(o)
			Hra.decks_changed.emit()
		elif o.worker != "":
			var p := s.person(o.worker)
			if p.is_empty() or p.job.get("order", "") != o.id:
				o.worker = ""

static func _claim(s: GameState, p: Dictionary) -> void:
	p.assign_at = s.time + 0.5
	var reserved := {} # materiál rozdělaných zakázek nepočítáme dvakrát
	for o in s.orders:
		if o.worker != "":
			var c := cost_of(s, o)
			for k: String in c:
				reserved[k] = int(reserved.get(k, 0)) + int(c[k])
	for o in s.orders:
		if o.worker != "" or s.time < float(o.wait):
			continue
		var cost := cost_of(s, o)
		var need := {}
		for k: String in cost:
			need[k] = int(cost[k]) + int(reserved.get(k, 0))
		if not available(s, need, p.deck).is_empty():
			continue
		o.note = _make_room(s, o)
		if o.note != "":
			continue
		var target := _target(s, o)
		if not Nav.reachable(s, p.deck, target.deck):
			o.note = "Není tam cesta."
			continue
		o.worker = p.id
		var job := {"order": o.id, "deck": target.deck, "pos": target.pos, "step": "mount" if o.kind != "item" else "make"}
		if o.kind == "item":
			job.bench = p.pos
			job.bench_deck = p.deck
			var saw := Marta.get_saw(s)
			if not saw.is_empty() and Nav.reachable(s, p.deck, saw.deck.id):
				var at := Furniture.stand_point(s, saw.deck.id, saw.item.id)
				if at != Vector3.INF:
					job.bench = at
					job.bench_deck = saw.deck.id
		People.set_job(p, "work", o.kind, job)
		return

## Zablokovaný kus přesune na nejbližší volné místo; vrací důvod, proč to nejde.
static func _make_room(s: GameState, o: Dictionary) -> String:
	if o.kind != "item":
		return ""
	var f := s.find_item(o.item)
	var it: Dictionary = f.item
	var d: Dictionary = f.deck
	if not d.built:
		return "Plošina ještě nestojí."
	if Furniture.why_not(s, d.id, it.type, it.cell, it.rot, it.id) == "":
		return ""
	var near: Vector2 = (d.rect as Rect2).position + Vector2(it.cell) * Balance.CELL
	var at: int = d.items.find(it)
	d.items.remove_at(at)
	var spot := Furniture.free_spot(s, d.id, it.type, near)
	d.items.insert(at, it)
	if spot.is_empty():
		return "Není tu pro to místo."
	Furniture.move_item(s, it.id, spot.cell, spot.rot)
	Hra.decks_changed.emit()
	return ""

## Kde se pracuje: {deck, pos}.
static func _target(s: GameState, o: Dictionary) -> Dictionary:
	var d := s.deck(o.deck)
	if o.kind == "deck": # staví se od paty žebříku nebo kraje lávky
		var from: String = "" if d.link.from == "ground" else d.link.from
		return {"deck": from, "pos": Nav.mouth_point(s, from, d.link.a)}
	if o.kind == "item":
		var at := Furniture.stand_point(s, o.deck, o.item)
		if at != Vector3.INF:
			return {"deck": o.deck, "pos": at}
	return {"deck": o.deck, "pos": Nav.mouth_point(s, o.deck, d.link.b)}

static func _run(s: GameState, p: Dictionary, dt: float) -> void:
	var j: Dictionary = p.job
	var o := _order(s, j.order)
	if o.is_empty() or o.worker != p.id:
		People.end_job(p)
		return
	var making: bool = j.step == "make"
	var r := People.walk_to(s, p, j.bench_deck if making else j.deck, j.bench if making else j.pos, dt)
	if r == "no_path":
		o.note = "Není tam cesta."
		o.wait = s.time + 5.0
		_release(s, o)
		return
	if r != "there":
		return
	if making:
		p.pose = "table"
		j.t += dt
		if j.t >= MAKE_TIME - 0.0001:
			j.step = "mount"
			j.t = 0.0
			p.carry = "planks"
		return
	p.carry = ""
	p.pose = "hammer"
	var f := s.find_item(o.item)
	if not f.is_empty():
		People.face(p, GameState.item_center(f.deck, f.item))
	j.t += dt
	var need := MOUNT_TIME if o.kind == "item" else DECK_TIME if o.kind == "deck" else ROOF_TIME
	if j.t >= need - 0.0001:
		_complete(s, p, o)

static func _complete(s: GameState, p: Dictionary, o: Dictionary) -> void:
	var why := _make_room(s, o)
	var cost := cost_of(s, o)
	if why != "" or not pay(s, cost, p.deck):
		o.note = why
		o.wait = s.time + 1.0
		_release(s, o)
		return
	match String(o.kind):
		"item":
			if int(s.stock.get(o.type, 0)) > 0:
				s.stock[o.type] = int(s.stock[o.type]) - 1
			s.find_item(o.item).item.built = true
			s.flags[String(o.type) + "_built"] = true
		"deck":
			s.deck(o.deck).built = true
		"roof":
			Decks.set_roof(s, o.deck)
	s.orders.erase(o)
	People.end_job(p)
	Hra.decks_changed.emit()
