class_name Roles
## Role osadníků (kap. 13): viditelné denní práce, ranní pečení a obrana hlídek.

const ROLES: Array[String] = ["drevo", "kuchyne", "zahrada", "hlidka", "volno", "sber", "lov"]
const CHILD_ROLES: Array[String] = ["kuchyne", "zahrada", "volno"]
const SKILLED := {"drevo": ["jirka", "bohous"], "kuchyne": ["vera"], "zahrada": ["ruzena"], "hlidka": ["ota", "lenka"]}
const LOG_TIME := 2.2
const CARRY_LOGS := 2
const GARDEN_TIME := 3.0
const FORAGE_TIME := 8.0
const COOK_TIME := 6.0
const RAT_DIST := 4.2
const FORAGE := {"sber": ["korinky", Vector2(3.0, 9.0)], "lov": ["maso", Vector2(9.0, 10.5)]}
const HARVEST := 4

static func set_role(s: GameState, id: String, role: String) -> String:
	var p := s.person(id)
	if id == "marta":
		return "Marta si práci vybírá sama."
	if p.is_empty() or p.state != "here":
		return "Teď tu není."
	if not ROLES.has(role):
		return "Takovou práci neznám."
	if id == "kaja" and not CHILD_ROLES.has(role):
		return "Kája je dítě: jen kuchyně, zahrada nebo volno."
	if p.role != role:
		p.role = role
		if p.job.get("by", "") == "roles":
			People.interrupt(s, p)
	return ""

static func strength(_s: GameState, p: Dictionary) -> int:
	var n := 2
	if (SKILLED.get(p.role, []) as Array).has(p.id):
		n += 1
	if int(p.hungry) > 0 or float(p.mood) < 40.0:
		n -= 1
	return n

static func guard_points(s: GameState) -> int:
	var n := 0
	for p in People.here(s):
		if p.role == "hlidka":
			n += strength(s, p) - 1
	return mini(n, 2)

## Denní počitadlo, samo se ráno vynuluje.
static func _done(s: GameState, p: Dictionary) -> int:
	return int(p.get("done", 0)) if int(p.get("done_day", 0)) == s.day else 0

static func _add_done(s: GameState, p: Dictionary, n: int) -> void:
	p.done = _done(s, p) + n
	p.done_day = s.day

static func tick(s: GameState, dt: float) -> void:
	if s.phase != "day":
		return
	var sick := Story.sick(s)
	for p in s.people:
		if p.job.is_empty() and sick.has(p.id): # nemocný nepracuje
			p.pose = "sit"
			continue
		if p.state != "here" or p.id == "marta" or not (p.job.is_empty() or p.job.by == "roles"):
			continue
		if p.job.is_empty():
			if s.time < float(p.get("role_at", 0.0)) or not (p.get("climb", {}) as Dictionary).is_empty():
				continue
			p.role_at = s.time + 0.5
			if s.day_part() < Balance.EVENING_FIRE_AT:
				_start(s, p)
		if not p.job.is_empty():
			_run(s, p, dt)

static func _rat_near(s: GameState, at: Vector3) -> bool:
	for t in s.threats:
		if t.get("kind", "rat") == "rat" and t.has("pos") and (t.pos as Vector3).distance_to(at) < RAT_DIST:
			return true
	return false

## Nejbližší hromada s kládami bez krys; -1, když žádná.
static func _pile(s: GameState, from: Vector3) -> int:
	var best := -1
	var best_d := INF
	for i in s.piles.size():
		var q := WorldMap.LOG_PILES[i]
		var at := Vector3(q.x, 0, q.y)
		if s.piles[i] > 0 and not _rat_near(s, at) and from.distance_to(at) < best_d:
			best_d = from.distance_to(at)
			best = i
	return best

static func _pile_point(i: int) -> Vector3:
	var q := WorldMap.LOG_PILES[i]
	var at := q + q.direction_to(Vector2(-0.73, 0.28)) * 0.75
	return Vector3(at.x, 0, at.y)

## Kam se nosí náklad: ke kozlíku nebo k regálu, jinak k žebříku.
static func _drop(s: GameState, p: Dictionary, types: Array[String]) -> Dictionary:
	for type in types:
		for f in s.items_of(type):
			if Nav.reachable(s, p.deck, f.deck.id):
				var at := Furniture.stand_point(s, f.deck.id, f.item.id)
				if at != Vector3.INF:
					return {"item": f.item.id, "deck": f.deck.id, "pos": at}
	return {"item": "", "deck": "", "pos": People.ladder_foot(s)}

static func _start(s: GameState, p: Dictionary) -> void:
	match String(p.role):
		"drevo":
			if s.day_part() < Balance.WARN_AT and _done(s, p) < strength(s, p) * 2:
				var i := _pile(s, p.pos)
				if i >= 0:
					People.set_job(p, "roles", "wood", {"step": "go", "pile": i, "logs": 0, "deck": "", "pos": _pile_point(i)})
		"zahrada":
			if _done(s, p) < strength(s, p):
				_start_garden(s, p)
		"kuchyne":
			if int(p.get("cooked_day", 0)) == s.day and int(p.get("stirred_day", 0)) != s.day:
				for type: String in ["cauldron", "fire"]:
					var at := _drop(s, p, [type])
					if at.item != "":
						People.set_job(p, "roles", "cook", at)
						return
		"sber", "lov":
			var spot: Vector2 = FORAGE[p.role][1]
			var at := Vector3(spot.x, 0, spot.y)
			if s.day_part() < Balance.WARN_AT and _done(s, p) < 1 and not _rat_near(s, at):
				People.set_job(p, "roles", "forage", {"step": "go", "deck": "", "pos": at, "food": FORAGE[p.role][0]})
		"hlidka":
			var at := Nav.mouth_point(s, "p1", s.deck("p1").link.b)
			if p.deck != "p1" or (p.pos as Vector3).distance_to(at) > 1.0:
				People.set_job(p, "roles", "guard", {"deck": "p1", "pos": at})

## Co záhonek potřebuje: "harvest" | "plant" | "water" | "".
static func _garden_task(s: GameState, p: Dictionary, data: Dictionary) -> String:
	if not data.get("planted", false):
		var has_seed := Work.available(s, {"osivo": 1}, p.deck).is_empty() or Work.available(s, {"brambory": 1}, p.deck).is_empty()
		return "plant" if has_seed else ""
	if float(data.get("grow", 0.0)) >= 1.0:
		return "harvest"
	if not data.get("watered", false) and (Work.available(s, {"voda": 1}, p.deck).is_empty() or _collector(s) != null):
		return "water"
	return ""

static func _collector(s: GameState) -> Variant:
	for f in s.items_of("collector"):
		if int(f.item.data.get("water", 0)) > 0:
			return f.item
	return null

static func _start_garden(s: GameState, p: Dictionary) -> void:
	for wanted: String in ["harvest", "plant", "water"]:
		for f in s.items_of("planter"):
			if s.people.any(func(o: Dictionary) -> bool: return o.job.get("item", "") == f.item.id):
				continue
			if _garden_task(s, p, f.item.data) != wanted or not Nav.reachable(s, p.deck, f.deck.id):
				continue
			var at := Furniture.stand_point(s, f.deck.id, f.item.id)
			if at != Vector3.INF:
				People.set_job(p, "roles", "garden", {"task": wanted, "item": f.item.id, "deck": f.deck.id, "pos": at})
				return

static func _run(s: GameState, p: Dictionary, dt: float) -> void:
	var j: Dictionary = p.job
	# krysy: s nákladem domů, bez něj zpátky k žebříku
	if (j.kind == "wood" or j.kind == "forage") and j.step == "go" and p.deck == "" and _rat_near(s, p.pos):
		if int(j.get("logs", 0)) > 0:
			_go_home(s, p, ["saw", "shelf"])
		else:
			People.set_job(p, "roles", "guard", {"deck": "", "pos": People.ladder_foot(s)})
			j = p.job
	var r := People.walk_to(s, p, j.deck, j.pos, dt)
	if r == "no_path":
		People.interrupt(s, p)
		p.role_at = s.time + 5.0
		return
	if r != "there":
		return
	match String(j.kind):
		"wood":
			_wood(s, p, dt)
		"garden":
			_garden(s, p, dt)
		"forage":
			_forage(s, p, dt)
		"cook":
			p.pose = "table"
			j.t += dt
			if j.t >= COOK_TIME:
				p.stirred_day = s.day
				People.end_job(p)
		"guard":
			People.end_job(p)

static func _go_home(s: GameState, p: Dictionary, types: Array[String]) -> void:
	var at := _drop(s, p, types)
	p.job.step = "home"
	p.job.merge(at, true)

static func _wood(s: GameState, p: Dictionary, dt: float) -> void:
	var j: Dictionary = p.job
	if j.step == "home":
		var f := s.find_item(j.item)
		if not f.is_empty() and f.item.type == "saw":
			f.item.data.logs = int(f.item.data.get("logs", 0)) + int(j.logs)
			Hra.decks_changed.emit()
		else:
			Work.deposit(s, "klady", int(j.logs), p.deck)
		_add_done(s, p, int(j.logs))
		People.end_job(p)
		return
	p.pose = "chop"
	j.t += dt
	if j.t < LOG_TIME - 0.0001:
		return
	j.t -= LOG_TIME
	var i := int(j.pile)
	if s.piles[i] > 0:
		s.piles[i] -= 1
		j.logs += 1
		p.carry = "log"
	if j.logs >= CARRY_LOGS or _done(s, p) + int(j.logs) >= strength(s, p) * 2:
		_go_home(s, p, ["saw", "shelf"])
	elif s.piles[i] <= 0:
		if j.logs > 0:
			_go_home(s, p, ["saw", "shelf"])
		else:
			People.end_job(p)

static func _garden(s: GameState, p: Dictionary, dt: float) -> void:
	var j: Dictionary = p.job
	var f := s.find_item(j.item)
	if f.is_empty() or _garden_task(s, p, f.item.data) != j.task:
		People.end_job(p)
		return
	People.face(p, GameState.item_center(f.deck, f.item))
	p.pose = j.task
	j.t += dt
	if j.t < GARDEN_TIME - 0.0001:
		return
	var data: Dictionary = f.item.data
	match String(j.task):
		"harvest":
			data.planted = false
			data.grow = 0.0
			data.watered = false
			Work.deposit(s, "brambory", HARVEST, p.deck)
		"plant":
			if not Work.take(s, "osivo", 1, p.deck):
				Work.take(s, "brambory", 1, p.deck)
			data.planted = true
			data.grow = 0.0
		"water":
			if not Work.take(s, "voda", 1, p.deck):
				var c: Dictionary = _collector(s)
				c.data.water = int(c.data.water) - 1
			data.watered = true
	_add_done(s, p, 1)
	People.end_job(p)
	Hra.decks_changed.emit()

static func _forage(s: GameState, p: Dictionary, dt: float) -> void:
	var j: Dictionary = p.job
	if j.step == "home":
		Work.deposit(s, j.food, 1, p.deck)
		People.end_job(p)
		return
	p.pose = "harvest"
	j.t += dt
	if j.t >= FORAGE_TIME - 0.0001:
		_add_done(s, p, 1)
		p.carry = "sack"
		_go_home(s, p, ["shelf"])

# ---------------------------------------------------------------- ráno

## Kuchyně upeče brambory z regálů za 1 kládu; jedna zůstane na sadbu.
static func morning(s: GameState, report: Array[String]) -> void:
	for p in People.here(s):
		var n := strength(s, p) if p.role == "kuchyne" else 1 if p.role == "volno" and p.id == "vera" else 0
		if n > 0:
			var made := _bake(s, p, n)
			if made > 0:
				p.cooked_day = s.day
				report.append("%s: upečené brambory %d ks." % [People.name_of(p.id).capitalize(), made])

static func _bake(s: GameState, p: Dictionary, n: int) -> int:
	var shelves := Work.sources(s, p.deck).filter(func(src: Dictionary) -> bool: return src.kind == "shelf")
	var raw := 0
	for src: Dictionary in shelves:
		raw += Work.amount(src, "brambory")
	n = mini(n, mini(raw - 1, People.count_here(s) - People.portions(s)))
	if n <= 0 or not Work.pay(s, {"klady": 1}, p.deck):
		return 0
	var left := n
	for src: Dictionary in shelves:
		var k := mini(left, Work.amount(src, "brambory"))
		if k > 0:
			src.store.brambory = Work.amount(src, "brambory") - k
			src.store.pecene = Work.amount(src, "pecene") + k
			left -= k
	return n
