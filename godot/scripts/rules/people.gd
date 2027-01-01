class_name People
## Lidé v osadě (kap. 13): chůze, příchody hostů, jídlo, nálada, večer u ohně a spánek.
## p.job.by říká, kdo člověka právě řídí: "people" (má přednost), "marta", "work", "roles".

const SPEED := 1.9
const SPEED_LOADED := 1.6
const REPLAN := 0.7
const MAX_PEOPLE := 10
const EAT_TIME := 8.0
const EVENING_TIME := 6.0
const CHAIR_TABLE := 2.5
const CHAT_EVERY := 25.0
const CHAT_EVENING := 6.0
const GUEST_FROM_DAY := 4
const FOOD_FROM_DAY := 4
const ORDER: Array[String] = ["jirka", "vera", "hruby", "bohous", "ruzena", "ota", "lenka", "tomas", "kaja"]
const INFO := {
	"jirka": {"name": "Jirka", "with": "Jirkou", "age": 34, "job": "dřevorubec", "trait": "málomluvný dříč", "role": "drevo",
		"intro": "Jirka. Dřevorubec. Můžu zůstat?", "lines": PeopleLines.JIRKA},
	"vera": {"name": "Věra", "with": "Věrou", "age": 71, "job": "kuchařka", "trait": "laskavá, komanduje", "role": "volno",
		"intro": "Vařím čtyřicet let. Pustíš mě nahoru, nebo budeš jíst studené?", "lines": PeopleLines.VERA},
	"hruby": {"name": "doktor Hrubý", "with": "doktorem Hrubým", "age": 58, "job": "lékař", "trait": "unavený, přesný", "role": "volno",
		"intro": "Jsem lékař. Dva dny jsem nespal. Máte místo?", "lines": PeopleLines.HRUBY},
	"bohous": {"name": "Bohouš", "with": "Bohoušem", "age": 49, "job": "tesař", "trait": "puntičkář na trámy", "role": "volno",
		"intro": "Tu plošinu jste tesali sami? Potřebujete tesaře.", "lines": PeopleLines.BOHOUS},
	"ruzena": {"name": "Růžena", "with": "Růženou", "age": 63, "job": "zahradnice", "trait": "trpělivá", "role": "volno",
		"intro": "Mám semínka v kapse a bolavé nohy. Vezmete mě?", "lines": PeopleLines.RUZENA},
	"ota": {"name": "Ota", "with": "Otou", "age": 41, "job": "hlídač", "trait": "ostražitý", "role": "volno",
		"intro": "Hlídal jsem sklad. Už není co. Můžu hlídat u vás.", "lines": PeopleLines.OTA},
	"lenka": {"name": "Lenka", "with": "Lenkou", "age": 29, "job": "stopařka", "trait": "tichá, všímavá", "role": "volno",
		"intro": "Šla jsem po vašich stopách. Dělá je každý. Vezmete mě?", "lines": PeopleLines.LENKA},
	"tomas": {"name": "Tomáš", "with": "Tomášem", "age": 22, "job": "student elektro", "trait": "hloubavý", "role": "volno",
		"intro": "Studoval jsem elektro. Skoro jsem to dodělal. Můžu k vám?", "lines": PeopleLines.TOMAS},
	"kaja": {"name": "Kája", "with": "Kájou", "age": 12, "job": "dítě", "trait": "zvědavost", "role": "volno",
		"intro": "Vy bydlíte na stromě? Můžu taky?", "lines": PeopleLines.KAJA}}

static var _sig := 0
static var _sig_time := -1.0
static var _sig_state := 0

# ---------------------------------------------------------------- základ

static func make(id: String, pos: Vector3, deck: String) -> Dictionary:
	return {"id": id, "pos": pos, "deck": deck, "yaw": 0.0, "pose": "idle", "carry": "", "role": String(INFO.get(id, {}).get("role", "volno")),
		"job": {}, "bed": "", "mood": 50.0, "hungry": 0, "ate": 0, "state": "here", "path": [], "joined": 0, "reason": ""}

static func name_of(id: String) -> String:
	if id == "marta":
		return "Marta"
	if id == "player":
		return "Ty"
	return String(INFO.get(id, {}).get("name", id))

static func with_name(id: String) -> String:
	return "Martou" if id == "marta" else String(INFO.get(id, {}).get("with", id))

static func capacity(s: GameState) -> int:
	return mini(MAX_PEOPLE, 2 + 2 * s.items_of("bunk").size())

## Hráč a všichni, kdo v osadě bydlí.
static func count_here(s: GameState) -> int:
	return 1 + here(s).size()

static func here(s: GameState) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for p in s.people:
		if p.state == "here":
			out.append(p)
	return out

static func mood_avg(s: GameState) -> float:
	var all := here(s)
	if all.is_empty():
		return 50.0
	var sum := 0.0
	for p in all:
		sum += float(p.mood)
	return sum / all.size()

static func add_mood(p: Dictionary, v: float) -> void:
	p.mood = clampf(float(p.mood) + v, 0.0, 100.0)

## Pata žebříku do dílny: tady se čeká na puštění nahoru.
static func ladder_foot(s: GameState) -> Vector3:
	var a: Vector3 = s.deck("p1").link.a
	return a + Vector3(0, 0, 0.25)

static func forest_point() -> Vector3:
	var p: Vector2 = WorldMap.SITES.host
	return Vector3(p.x, 0, p.y)

static func player_near(s: GameState, deck: String, pos: Vector3, reach := 1.8) -> bool:
	return String(s.player.deck) == deck and (s.player.pos as Vector3).distance_to(pos) <= reach

## Hráč u čekajícího: dole vedle něj, nebo nahoře u žebříku.
static func player_can_talk(s: GameState, p: Dictionary) -> bool:
	return player_near(s, p.deck, p.pos) or player_near(s, "p1", s.deck("p1").link.b)

static func face(p: Dictionary, at: Vector3) -> void:
	var d: Vector3 = at - p.pos
	if absf(d.x) + absf(d.z) > 0.001:
		p.yaw = atan2(d.x, d.z)

# ---------------------------------------------------------------- práce člověka

static func set_job(p: Dictionary, by: String, kind: String, extra := {}) -> Dictionary:
	var job := {"by": by, "kind": kind, "t": 0.0, "step": ""}
	job.merge(extra, true)
	p.job = job
	return job

static func end_job(p: Dictionary) -> void:
	p.job = {}
	p.carry = ""
	p.pose = "idle"

## Přeruší rozdělanou práci: nesené klády neztratí, zakázku vrátí do fronty.
static func interrupt(s: GameState, p: Dictionary) -> void:
	var logs := int(p.job.get("logs", 0))
	if logs > 0:
		Work.deposit(s, "klady", logs, p.deck)
	for o in s.orders:
		if o.worker == p.id:
			o.worker = ""
	end_job(p)

# ---------------------------------------------------------------- chůze

## Otisk světa: když se změní, cesta se hledá znovu.
static func _world_sig(s: GameState) -> int:
	if _sig_time == s.time and _sig_state == s.get_instance_id():
		return _sig
	var parts: Array = []
	for d in s.decks:
		parts.append(d.id)
		parts.append(d.built)
		for it: Dictionary in d.items:
			if it.built:
				parts.append_array([it.id, it.cell, it.rot])
		parts.append(Story.boxes(s, d.id))
	_sig = parts.hash()
	_sig_time = s.time
	_sig_state = s.get_instance_id()
	return _sig

static func _flat(a: Vector3, b: Vector3) -> float:
	return Vector2(a.x, a.z).distance_to(Vector2(b.x, b.z))

## Dojde pěšky (po zemi, žebřících, plošinách a lávkách) k cíli: "going" | "there" | "no_path".
static func walk_to(s: GameState, p: Dictionary, deck: String, pos: Vector3, dt: float) -> String:
	if not (p.get("climb", {}) as Dictionary).is_empty():
		_follow(s, p, dt)
		return "going"
	var goal: Dictionary = p.get("goal", {})
	var same: bool = not goal.is_empty() and goal.deck == deck and (goal.pos as Vector3).distance_to(pos) < 0.1
	if same and goal.done and p.deck == deck and (p.pos as Vector3).distance_to(goal.end) < 0.45:
		return "there"
	if p.deck == deck and (p.pos as Vector3).distance_to(pos) < 0.2:
		p.path = []
		p.goal = {"deck": deck, "pos": pos, "done": true, "end": p.pos}
		return "there"
	var sig := _world_sig(s)
	if not same or (p.path as Array).is_empty() or int(p.get("sig", 0)) != sig:
		if s.time - float(p.get("plan_at", -10.0)) < REPLAN - 0.0001:
			p.pose = "carry" if p.carry != "" else "idle"
			return "no_path" if same and p.get("lost", false) else "going"
		p.plan_at = s.time
		p.sig = sig
		p.goal = {"deck": deck, "pos": pos, "done": false, "end": p.pos}
		p.path = Nav.find_path(s, p.deck, p.pos, deck, pos)
		if (p.path as Array).is_empty():
			# cíl je uvnitř překážky a blíž to nejde
			if p.deck == deck and _flat(p.pos, pos) < 0.8:
				p.goal.done = true
				p.lost = false
				return "there"
			p.lost = true
			p.pose = "idle"
			if s.time >= float(p.get("lost_said", -100.0)) + 30.0:
				p.lost_said = s.time
				Hra.bubble.emit(p.id, "Tam se nedostanu. Chybí cesta.")
			return "no_path"
		p.lost = false
	_follow(s, p, dt)
	if (p.path as Array).is_empty() and (p.get("climb", {}) as Dictionary).is_empty():
		p.goal.done = true
		p.goal.end = p.pos
		return "there"
	return "going"

## Projde po cestě tolik, kolik se za dt stihne.
static func _follow(s: GameState, p: Dictionary, dt: float) -> void:
	var left := dt
	while left > 0.00001:
		var climb: Dictionary = p.get("climb", {})
		if not climb.is_empty():
			var time := float(climb.get("time", Balance.CLIMB_TIME))
			var use := minf(left, time - float(climb.t))
			climb.t += use
			left -= use
			p.pos = (climb.from as Vector3).lerp(climb.to, climb.t / time)
			p.pose = "climb"
			if climb.t >= time - 0.00001:
				p.pos = climb.to
				p.deck = climb.deck
				p.climb = {}
			continue
		if (p.path as Array).is_empty():
			break
		var step: Dictionary = p.path[0]
		if step.kind == "ladder":
			face(p, step.pos)
			p.climb = {"from": p.pos, "to": step.pos, "deck": step.deck, "t": 0.0, "time": Balance.climb_time(step.pos.y - p.pos.y)}
			# skutečné konce žebříku pro animaci
			var best := INF
			for l in Nav.ladders_near(s, p.deck, p.pos, 2.0):
				var far := (l.to as Vector3).distance_to(step.pos)
				if l.to_deck == step.deck and far < best:
					best = far
					p.climb.merge({"a": l.from, "b": l.end}, true)
			p.path.pop_front()
			continue
		var speed := SPEED if p.carry == "" else SPEED_LOADED
		var target: Vector3 = step.pos
		var dist := _flat(p.pos, target)
		face(p, target)
		p.deck = step.deck
		p.pose = "carry" if p.carry != "" else "idle"
		if dist <= speed * left:
			left -= dist / speed
			p.pos = target
			p.path.pop_front()
		else:
			var q := Vector2(p.pos.x, p.pos.z).move_toward(Vector2(target.x, target.z), speed * left)
			p.pos = Vector3(q.x, Nav.height(s, step.deck, q), q.y)
			left = 0.0

## Lehké odtlačení těch, kdo stojí v sobě.
static func _push_apart(s: GameState, dt: float) -> void:
	var all := here(s)
	for i in all.size():
		var a := all[i]
		for j in range(i + 1, all.size()):
			var b := all[j]
			if a.deck != b.deck or _flat(a.pos, b.pos) >= 0.34:
				continue
			var away := Vector2(b.pos.x - a.pos.x, b.pos.z - a.pos.z).normalized()
			if away == Vector2.ZERO:
				away = Vector2.RIGHT
			# hýbe se jen ten, kdo nic nedělá
			if (b.job as Dictionary).is_empty():
				_nudge(s, b, away * 0.4 * dt)
			elif (a.job as Dictionary).is_empty():
				_nudge(s, a, -away * 0.4 * dt)

static func _nudge(s: GameState, p: Dictionary, d: Vector2) -> void:
	if not (p.get("climb", {}) as Dictionary).is_empty():
		return
	var q := Vector2(p.pos.x, p.pos.z) + d
	if Nav.can_stand(s, p.deck, q):
		p.pos = Vector3(q.x, Nav.height(s, p.deck, q), q.y)

# ---------------------------------------------------------------- lůžka

## Volná lůžka: [[id palandy, 0|1]]
static func free_beds(s: GameState) -> Array:
	var out: Array = []
	for f in s.items_of("bunk"):
		var beds: Array = f.item.data.get("beds", ["", ""])
		for i in beds.size():
			if beds[i] == "" or s.person(beds[i]).is_empty():
				out.append([f.item.id, i])
	return out

static func _take_bed(s: GameState, p: Dictionary) -> bool:
	var free := free_beds(s)
	if free.is_empty():
		return false
	var it: Dictionary = s.find_item(free[0][0]).item
	it.data.beds[free[0][1]] = p.id
	p.bed = it.id
	return true

static func _free_bed(s: GameState, p: Dictionary) -> void:
	for f in s.items_of("bunk"):
		var beds: Array = f.item.data.get("beds", [])
		for i in beds.size():
			if beds[i] == p.id:
				beds[i] = ""
	p.bed = ""

## Kus, ve kterém člověk spí: {deck, item} nebo {}.
static func bed_of(s: GameState, p: Dictionary) -> Dictionary:
	if p.bed != "":
		var f := s.find_item(p.bed)
		if not f.is_empty():
			return f
	for f in s.items_of("cot"):
		if f.item.data.get("owner", "") == p.id:
			return f
	return {}

# ---------------------------------------------------------------- krok

static func tick(s: GameState, dt: float) -> void:
	for p: Dictionary in s.people.duplicate():
		match String(p.state):
			"coming":
				if p.id != "marta":
					_come(s, p, dt)
			"waiting":
				if p.id != "marta":
					p.pose = "idle"
					face(p, s.player.pos)
					if s.phase != "day": # za tmy nečeká, zkusí to zítra
						_leave(s, p, "dusk")
						s.flags["guest_skip_" + String(p.id)] = s.day + 1
			"away":
				_walk_out(s, p, dt)
			"here":
				_tick_here(s, p, dt)
	_spawn_guest(s)
	_return_hungry(s)
	_chat(s)
	_push_apart(s, dt)

static func _come(s: GameState, p: Dictionary, dt: float) -> void:
	if walk_to(s, p, "", ladder_foot(s), dt) != "there":
		return
	if p.reason == "return":
		p.state = "here"
		p.reason = ""
		p.joined = s.day
		Hra.bubble.emit(p.id, "Prý je tu zase z čeho jíst.")
		set_job(p, "people", "goto", {"deck": "p1", "pos": Nav.mouth_point(s, "p1", s.deck("p1").link.b)})
	else:
		p.state = "waiting"
		face(p, s.deck("p1").link.b)
		Hra.bubble.emit(p.id, INFO[p.id].intro)

static func _leave(s: GameState, p: Dictionary, reason: String) -> void:
	interrupt(s, p)
	_free_bed(s, p)
	p.state = "away"
	p.reason = reason

static func _walk_out(s: GameState, p: Dictionary, dt: float) -> void:
	if walk_to(s, p, "", forest_point(), dt) != "there":
		return
	if p.reason == "rejected" or p.reason == "dusk":
		s.people.erase(p)
	else:
		p.state = "left"

static func _tick_here(s: GameState, p: Dictionary, dt: float) -> void:
	if p.id != "marta" and (p.bed == "" or s.find_item(p.bed).is_empty()):
		p.bed = ""
		_take_bed(s, p)
	var kind: String = p.job.get("kind", "")
	if s.phase != "day":
		_sleep(s, p, dt)
		return
	if kind == "sleep":
		_wake(p)
		kind = ""
	if s.day_part() >= Balance.EVENING_FIRE_AT:
		if kind == "evening" or _start_evening(s, p):
			_evening(s, p, dt)
			return
	elif kind == "evening":
		end_job(p)
		kind = ""
	if kind == "eat" or _start_eating(s, p):
		_eat(s, p, dt)
	elif kind == "goto":
		if walk_to(s, p, p.job.deck, p.job.pos, dt) != "going":
			end_job(p)
	elif (p.job as Dictionary).is_empty():
		if not (p.get("climb", {}) as Dictionary).is_empty():
			_follow(s, p, dt) # dolézt žebřík
		else:
			p.pose = "idle"
			if player_near(s, p.deck, p.pos, 2.2): # kdo nic nedělá, otočí se k hráči
				face(p, s.player.pos)

# ---------------------------------------------------------------- spánek

static func _sleep(s: GameState, p: Dictionary, dt: float) -> void:
	if p.job.get("kind", "") != "sleep":
		interrupt(s, p)
		var job := set_job(p, "people", "sleep", {"item": "", "deck": p.deck, "pos": p.pos})
		var bed := bed_of(s, p)
		if not bed.is_empty():
			var at := Furniture.stand_point(s, bed.deck.id, bed.item.id)
			if at != Vector3.INF:
				job.item = bed.item.id
				job.deck = bed.deck.id
				job.pos = at
	var j: Dictionary = p.job
	if j.step == "lying":
		return
	if j.item != "" and not s.find_item(j.item).is_empty():
		var r := walk_to(s, p, j.deck, j.pos, dt)
		if r == "going":
			return
		if r == "there":
			var f := s.find_item(j.item)
			j.step = "lying"
			j.stand = p.pos
			p.pos = GameState.item_center(f.deck, f.item)
			p.yaw = PI * 0.5 * int(f.item.rot)
			p.pose = "sleep"
			return
	p.pose = "sit" # bez postele sedí, kde je

static func _wake(p: Dictionary) -> void:
	if p.job.get("step", "") == "lying":
		p.pos = p.job.stand
	end_job(p)

# ---------------------------------------------------------------- večer u ohně

static func _start_evening(s: GameState, p: Dictionary) -> bool:
	if s.time < float(p.get("evening_at", 0.0)):
		return false
	p.evening_at = s.time + 0.5
	var best := {}
	var best_d := INF
	for f in s.items_of("fire"):
		if not Nav.reachable(s, p.deck, f.deck.id):
			continue
		var lit: bool = float(f.item.data.get("fuel", 0.0)) > 0.0
		# hořící má přednost před vyhaslým
		var d: float = (p.pos as Vector3).distance_to(GameState.item_center(f.deck, f.item)) + (0.0 if lit else 100.0)
		if d < best_d:
			best_d = d
			best = f
	if best.is_empty():
		return false
	if best_d >= 100.0 and not Work.available(s, {"klady": 1}, p.deck).is_empty():
		return false
	var seat := _circle_seat(s, best)
	if seat == Vector3.INF:
		return false
	interrupt(s, p)
	set_job(p, "people", "evening", {"fire": best.item.id, "deck": best.deck.id, "pos": seat})
	return true

## Volné místo v kruhu kolem ohniště.
static func _circle_seat(s: GameState, f: Dictionary) -> Vector3:
	var d: Dictionary = f.deck
	var mid := GameState.item_center(d, f.item)
	var taken: Array[Vector3] = []
	for p in s.people:
		if p.job.get("kind", "") == "evening":
			taken.append(p.job.pos)
	for radius: float in [0.85, 1.15, 1.5, 1.9]:
		for i in 12:
			var a := TAU * i / 12.0
			var q := Vector2(mid.x + cos(a) * radius, mid.z + sin(a) * radius)
			var at := Vector3(q.x, d.y, q.y)
			if Nav.can_stand(s, d.id, q) and not taken.any(func(t: Vector3) -> bool: return t.distance_to(at) < 0.42):
				return at
	return Vector3.INF

static func _evening(s: GameState, p: Dictionary, dt: float) -> void:
	var j: Dictionary = p.job
	var f := s.find_item(j.fire)
	if f.is_empty():
		end_job(p)
		return
	if walk_to(s, p, j.deck, j.pos, dt) != "there":
		return
	face(p, GameState.item_center(f.deck, f.item))
	if float(f.item.data.get("fuel", 0.0)) <= 0.0:
		if not Work.pay(s, {"klady": 1}, p.deck):
			p.pose = "idle"
			return
		f.item.data.fuel = 1.0
		Hra.bubble.emit(p.id, "Přiložím. Ať je na co koukat.")
	p.pose = "sitTalk" if int(s.time / 4.0 + s.people.find(p)) % 3 == 0 else "sit"
	j.t += dt
	if j.t >= EVENING_TIME and int(p.get("evening_day", 0)) != s.day:
		p.evening_day = s.day
		add_mood(p, 6.0)

# ---------------------------------------------------------------- jídlo

## Hotové porce ve všech regálech.
static func portions(s: GameState) -> int:
	var n := 0
	for f in s.items_of("shelf"):
		var goods: Dictionary = f.item.data.get("goods", {})
		for k in Balance.PORTIONS:
			n += int(goods.get(k, 0))
	return n

## Regál s porcí podle pořadí jídel, na který se dá dojít: {deck, item, food} nebo {}.
static func _food_shelf(s: GameState, deck: String) -> Dictionary:
	for k in Balance.PORTIONS:
		for f in s.items_of("shelf"):
			if int(f.item.data.get("goods", {}).get(k, 0)) > 0 and Nav.reachable(s, deck, f.deck.id):
				return {"deck": f.deck, "item": f.item, "food": k}
	return {}

static func _start_eating(s: GameState, p: Dictionary) -> bool:
	if s.day < FOOD_FROM_DAY or int(p.ate) == s.day or s.day_part() >= Balance.EVENING_FIRE_AT:
		return false
	# rozestup, ať nejdou všichni naráz
	if s.clock < s.day_length() * (0.2 + 0.025 * s.people.find(p)) or s.time < float(p.get("food_at", 0.0)):
		return false
	p.food_at = s.time + 1.0
	if p.carry != "" or p.job.get("hold", false):
		return false
	var f := _food_shelf(s, p.deck)
	if f.is_empty():
		return false
	var at := Furniture.stand_point(s, f.deck.id, f.item.id)
	if at == Vector3.INF:
		return false
	interrupt(s, p)
	set_job(p, "people", "eat", {"step": "fetch", "shelf": f.item.id, "deck": f.deck.id, "pos": at})
	return true

## Židle do 2,5 m od stolu, na které nikdo nejí: {deck, pos, table} nebo {}.
static func _seat(s: GameState, deck: String) -> Dictionary:
	for c in s.items_of("chair"):
		var at := GameState.item_center(c.deck, c.item)
		if not Nav.reachable(s, deck, c.deck.id) or s.people.any(func(o: Dictionary) -> bool: return o.job.get("seat", "") == c.item.id):
			continue
		for t: Dictionary in c.deck.items:
			if t.type == "table" and t.built and at.distance_to(GameState.item_center(c.deck, t)) <= CHAIR_TABLE:
				return {"id": c.item.id, "deck": c.deck.id, "pos": at, "table": GameState.item_center(c.deck, t)}
	return {}

static func _eat(s: GameState, p: Dictionary, dt: float) -> void:
	var j: Dictionary = p.job
	if j.step != "eat":
		var r := walk_to(s, p, j.deck, j.pos, dt)
		if r == "no_path":
			end_job(p)
		if r != "there":
			return
		if j.step == "fetch":
			_take_portion(s, p)
		else:
			j.step = "eat"
		return
	p.pose = "eat"
	if j.has("table"):
		face(p, j.table)
	j.t += dt
	if j.t >= EAT_TIME:
		end_job(p)

static func _take_portion(s: GameState, p: Dictionary) -> void:
	var j: Dictionary = p.job
	var f := s.find_item(j.shelf)
	var food := ""
	if not f.is_empty():
		for k in Balance.PORTIONS:
			if int(f.item.data.goods.get(k, 0)) > 0:
				food = k
				break
	if food == "":
		end_job(p)
		return
	f.item.data.goods[food] = int(f.item.data.goods[food]) - 1
	Hra.bag_changed.emit()
	p.ate = s.day
	add_mood(p, 5.0)
	var seat := _seat(s, p.deck)
	if seat.is_empty():
		add_mood(p, -5.0) # vestoje
		j.step = "eat"
		return
	j.step = "seat"
	j.seat = seat.id
	j.deck = seat.deck
	j.pos = seat.pos
	j.table = seat.table

# ---------------------------------------------------------------- hosté

static func guest(s: GameState) -> Dictionary:
	for p in s.people:
		if p.id != "marta" and (p.state == "coming" or p.state == "waiting") and p.reason != "return":
			return p
	return {}

static func _spawn_guest(s: GameState) -> void:
	if s.day < GUEST_FROM_DAY or s.phase != "day" or s.clock < 5.0 or s.day_part() > 0.55:
		return
	if s.day < int(s.flags.get("guest_next", 0)) or not guest(s).is_empty():
		return
	for id in ORDER:
		if not s.person(id).is_empty() or s.day < int(s.flags.get("guest_skip_" + id, 0)):
			continue
		var p := make(id, forest_point(), "")
		p.state = "coming"
		s.people.append(p)
		Hra.toast.emit("Někdo jde lesem k žebříku.")
		return

static func _return_hungry(s: GameState) -> void:
	if s.phase != "day" or s.day_part() > 0.55:
		return
	for p in s.people:
		if p.state == "left" and p.reason == "hunger" and not free_beds(s).is_empty() and portions(s) >= count_here(s) + 1:
			_take_bed(s, p)
			p.state = "coming"
			p.reason = "return"
			p.hungry = 0
			p.ate = s.day
			Hra.toast.emit("%s se vrací." % name_of(p.id))

static func accept_reason(s: GameState) -> String:
	if count_here(s) >= MAX_PEOPLE:
		return "Osada je plná."
	if free_beds(s).is_empty():
		return "Chybí volné lůžko (postav palandu)."
	return ""

static func accept(s: GameState, id: String) -> void:
	var p := s.person(id)
	if p.is_empty() or p.state != "waiting" or accept_reason(s) != "":
		return
	_take_bed(s, p)
	p.state = "here"
	p.joined = s.day
	s.flags["guest_next"] = s.day + 2
	set_job(p, "people", "goto", {"deck": "p1", "pos": Nav.mouth_point(s, "p1", s.deck("p1").link.b)})
	Hra.bubble.emit(id, "Díky. Nebudu překážet.")

static func reject(s: GameState, id: String) -> void:
	var p := s.person(id)
	if p.is_empty() or p.state != "waiting":
		return
	s.flags["guest_skip_" + id] = s.day + 2
	s.flags["guest_next"] = s.day + 1
	_leave(s, p, "rejected")
	Hra.bubble.emit(id, "Rozumím. Zkusím to jindy.")

static func talk(s: GameState, id: String) -> void:
	var p := s.person(id)
	if p.is_empty() or p.state != "waiting":
		return
	p.talked = true
	var info: Dictionary = INFO[id]
	Hra.dialog.emit({"who": id, "text": "%s\n(%d let, %s)" % [info.intro, info.age, info.job], "options": [
		{"label": "Přijmout", "run": func() -> void: accept(s, id), "reason": accept_reason(s)},
		{"label": "Odmítnout", "run": func() -> void: reject(s, id), "reason": ""}]})

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	var p := guest(s)
	if not p.is_empty() and p.state == "waiting" and player_can_talk(s, p):
		var id: String = p.id
		out.append(GameAction.make("talk_" + id, "Promluvit s " + with_name(id), p.pos,
			func(st: GameState) -> void: talk(st, id), 0.0, "", 60, "talk"))
	return out

# ---------------------------------------------------------------- řeči

static func lines_of(id: String) -> Array:
	return PeopleLines.MARTA if id == "marta" else INFO.get(id, {}).get("lines", [])

static func _chat(s: GameState) -> void:
	if s.phase != "day" or s.time < float(s.flags.get("chat_at", 0.0)):
		return
	var evening := s.day_part() >= Balance.EVENING_FIRE_AT
	s.flags["chat_at"] = s.time + (CHAT_EVENING if evening else CHAT_EVERY)
	var pairs: Array[String] = []
	for a in here(s):
		if s.people.any(func(b: Dictionary) -> bool: return b.id != a.id and b.state == "here" and b.deck == a.deck and _flat(a.pos, b.pos) < 2.5):
			pairs.append(a.id)
	if pairs.is_empty():
		return
	var n := int(s.flags.get("chat_n", 0))
	s.flags["chat_n"] = n + 1
	var id := pairs[n % pairs.size()]
	var lines := lines_of(id)
	if not lines.is_empty():
		Hra.bubble.emit(id, lines[(n / pairs.size() + n) % lines.size()])

# ---------------------------------------------------------------- ráno a cíle

## Body 5 a 6 ranního výpočtu (kap. 7); volá se po zvýšení dne.
static func morning(s: GameState, report: Array[String]) -> void:
	var yesterday := s.day - 1
	for p in here(s):
		if yesterday < FOOD_FROM_DAY or int(p.joined) >= yesterday:
			continue
		if int(p.ate) == yesterday:
			p.hungry = 0
			continue
		p.hungry = int(p.hungry) + 1
		add_mood(p, -10.0)
		report.append("%s: včera bez jídla." % name_of(p.id))
		if p.hungry >= 3 and p.id != "marta":
			report.append("%s odchází. Tři dny o hladu stačily." % name_of(p.id))
			_leave(s, p, "hunger")
	for p in here(s):
		match String(p.id):
			"vera":
				s.player.food = minf(100.0, float(s.player.food) + 10.0)
				report.append("Věra ti schovala sousto: sytost +10.")
			"hruby":
				s.player.health = minf(100.0, float(s.player.health) + 15.0)
				report.append("Doktor Hrubý tě prohlédl: zdraví +15.")
			"bohous":
				Work.deposit(s, "prkna", 1, p.deck)
				report.append("Bohouš přitesal prkno.")
			"ruzena":
				var n := 0
				for f in s.items_of("planter"):
					if f.item.data.get("planted", false) and not f.item.data.get("watered", false):
						f.item.data.watered = true
						n += 1
				if n > 0:
					report.append("Růžena zalila záhonky.")

static func goal(s: GameState) -> Dictionary:
	var p := guest(s)
	if not p.is_empty() and p.state == "waiting":
		if free_beds(s).is_empty() and p.get("talked", false):
			return {"order": 101, "title": "Chybí lůžko", "text": "Postav palandu, ať má %s kde spát." % name_of(p.id), "at": p.pos}
		return {"order": 100, "title": "Host", "text": "Promluv s " + with_name(p.id) + ".", "at": p.pos}
	if s.day >= FOOD_FROM_DAY and here(s).size() > 0 and portions(s) < count_here(s):
		return {"order": 70, "title": "Jídlo", "text": "Uvař a ulož porce do regálu (%d z %d)." % [portions(s), count_here(s)], "at": ladder_foot(s)}
	for o in here(s):
		if o.id != "marta" and o.bed == "":
			return {"order": 101, "title": "Chybí lůžko", "text": "Postav palandu, %s nemá kde spát." % name_of(o.id), "at": o.pos}
	return {}
