class_name Marta
## Marta (kap. 9 a 10): přijde za kouřem, postaví kozlík, řeže klády a vyrobí dvě postele. Nikdy neodejde.

const ARRIVE_DAY := 2
const BUILD_TIME := 3.0
const SAW_TIME := 3.0
const NEAR := 1.8

## Kozlík, u kterého Marta pracuje: kozlíků může být víc. Přednost má dosažitelný, kde leží klády, pak nejbližší.
static func get_saw(s: GameState) -> Dictionary:
	var all := s.items_of("saw")
	if all.size() < 2:
		return {} if all.is_empty() else all[0]
	var p := s.person("marta")
	if p.is_empty():
		return all[0]
	var best := {}
	var best_d := INF
	for f in all:
		var d := (p.pos as Vector3).distance_to(GameState.item_center(f.deck, f.item))
		d += 0.0 if int(f.item.data.get("logs", 0)) > 0 else 100.0
		d += 0.0 if f.deck.id == p.deck or Nav.reachable(s, p.deck, f.deck.id) else 1000.0
		if d < best_d:
			best_d = d
			best = f
	return best

static func smoke(s: GameState) -> bool:
	return s.items_of("fire").any(func(f: Dictionary) -> bool: return float(f.item.data.get("fuel", 0.0)) > 0.0)

static func tick(s: GameState, dt: float) -> void:
	var p := s.person("marta")
	if p.is_empty():
		if s.day >= ARRIVE_DAY and s.phase == "day" and smoke(s):
			p = People.make("marta", People.forest_point(), "")
			p.state = "coming"
			s.people.append(p)
		return
	match String(p.state):
		"coming":
			if People.walk_to(s, p, "", People.ladder_foot(s), dt) == "there":
				p.state = "waiting"
				People.face(p, s.deck("p1").link.b)
				Hra.bubble.emit("marta", PeopleLines.MARTA_ARRIVE)
		"waiting":
			p.pose = "idle"
			People.face(p, s.player.pos)
		"left":
			if s.phase == "day" and s.day >= int(s.flags.get("marta_return", 0)):
				p.state = "coming"
		"here":
			if p.job.is_empty() and Story.sick(s).has("marta"):
				p.pose = "sit"
			elif s.phase == "day" and (p.job.is_empty() or p.job.get("by", "") == "marta"):
				_work(s, p, dt)

# ---------------------------------------------------------------- vlastní práce

static func _work(s: GameState, p: Dictionary, dt: float) -> void:
	var kind: String = p.job.get("kind", "")
	if kind == "build_saw":
		_build_saw(s, p, dt)
		return
	if kind == "beds":
		_build_beds(s, p, dt)
		return
	var saw := get_saw(s)
	if saw.is_empty():
		_start_saw(s, p)
		return
	var think: bool = s.time >= float(p.get("think_at", 0.0))
	if think:
		p.think_at = s.time + 0.5
		if _start_beds(s, p, saw):
			return
	if kind != "saw":
		p.pose = "idle"
		if not think or not _has_log(s, p.deck):
			return
		var at := Furniture.stand_point(s, saw.deck.id, saw.item.id)
		if at == Vector3.INF:
			return
		People.set_job(p, "marta", "saw", {"item": saw.item.id, "deck": saw.deck.id, "pos": at})
	_saw(s, p, dt)

static func _has_log(s: GameState, deck: String) -> bool:
	return Work.sources(s, deck).any(func(src: Dictionary) -> bool: return src.kind != "bag" and Work.amount(src, "klady") > 0)

static func _saw(s: GameState, p: Dictionary, dt: float) -> void:
	var j: Dictionary = p.job
	var f := s.find_item(j.item)
	if f.is_empty():
		People.end_job(p)
		return
	if People.walk_to(s, p, j.deck, j.pos, dt) != "there":
		return
	_face_log(p, f)
	p.pose = "saw"
	j.t += dt
	if j.t >= SAW_TIME - 0.0001:
		j.t -= SAW_TIME
		if Work.take(s, "klady", 1, p.deck, false):
			_store_planks(s, f.item, p.deck, 2)
		if not _has_log(s, p.deck):
			People.end_job(p)

## Čelem kolmo ke kládě (pila jde přes ni); z konce kozlíku aspoň k jeho středu.
static func _face_log(p: Dictionary, f: Dictionary) -> void:
	var c := GameState.item_center(f.deck, f.item)
	var along_x := int(f.item.rot) % 2 == 0
	var off: float = c.z - p.pos.z if along_x else c.x - p.pos.x
	if absf(off) < 0.2:
		People.face(p, c)
	else:
		p.yaw = atan2(0.0, off) if along_x else atan2(off, 0.0)

## Hotová prkna jdou do regálu, jinak na hromádku u kozlíku.
static func _store_planks(s: GameState, saw: Dictionary, deck: String, n: int) -> void:
	for src in Work.sources(s, deck):
		if src.kind == "shelf":
			src.store.prkna = int(src.store.get("prkna", 0)) + n
			Hra.bag_changed.emit()
			return
	saw.data.planks = int(saw.data.get("planks", 0)) + n
	Hra.decks_changed.emit()

static func _spot(s: GameState, type: String) -> Dictionary:
	for d in s.decks:
		if d.built:
			var spot := Furniture.free_spot(s, d.id, type)
			if not spot.is_empty():
				spot.deck = d.id
				return spot
	return {}

## Kozlík zdarma jen poprvé; další už je zakázka.
static func _start_saw(s: GameState, p: Dictionary) -> void:
	if s.flags.get("saw_built", false) or s.orders.any(func(o: Dictionary) -> bool: return o.get("type", "") == "saw") or s.time < float(p.get("think_at", 0.0)):
		p.pose = "idle"
		return
	p.think_at = s.time + 1.0
	var pending := s.items_of("saw", false)
	var id := ""
	var deck := ""
	if pending.is_empty():
		var spot := _spot(s, "saw")
		if spot.is_empty():
			return
		deck = spot.deck
		id = Furniture.place(s, deck, "saw", spot.cell, spot.rot, false)
		Hra.decks_changed.emit()
	else:
		id = pending[0].item.id
		deck = pending[0].deck.id
	var at := Furniture.stand_point(s, deck, id)
	if at == Vector3.INF:
		return
	People.set_job(p, "marta", "build_saw", {"item": id, "deck": deck, "pos": at, "hold": true})

static func _build_saw(s: GameState, p: Dictionary, dt: float) -> void:
	var j: Dictionary = p.job
	var f := s.find_item(j.item)
	if f.is_empty():
		People.end_job(p)
		return
	if People.walk_to(s, p, j.deck, j.pos, dt) != "there":
		return
	People.face(p, GameState.item_center(f.deck, f.item))
	p.pose = "hammer"
	j.t += dt
	if j.t >= BUILD_TIME - 0.0001:
		if Furniture.why_not(s, f.deck.id, f.item.type, f.item.cell, f.item.rot, f.item.id) != "":
			return # někdo stojí tak, že by ho kozlík zavřel: počká se
		f.item.built = true
		s.flags["saw_built"] = true
		People.end_job(p)
		Hra.decks_changed.emit()
		Hra.bubble.emit("marta", "Kozlík stojí. Teď klády.")

static func _missing_cots(s: GameState) -> int:
	return maxi(0, 2 - s.items_of("cot", false).size())

static func _start_beds(s: GameState, p: Dictionary, saw: Dictionary) -> bool:
	if s.flags.get("beds_done", false):
		return false
	var need := _missing_cots(s)
	if need == 0:
		s.flags["beds_done"] = s.items_of("cot").size() >= 2
		return false
	if not Work.available(s, {"prkna": 2 * need}, p.deck).is_empty() or _spot(s, "cot").is_empty():
		return false
	var at := Furniture.stand_point(s, saw.deck.id, saw.item.id)
	if at == Vector3.INF:
		return false
	People.set_job(p, "marta", "beds", {"deck": saw.deck.id, "pos": at, "hold": true})
	return true

static func _build_beds(s: GameState, p: Dictionary, dt: float) -> void:
	var j: Dictionary = p.job
	if People.walk_to(s, p, j.deck, j.pos, dt) != "there":
		return
	p.pose = "hammer"
	j.t += dt
	if j.t < BUILD_TIME - 0.0001:
		return
	People.end_job(p)
	for i in _missing_cots(s):
		var spot := _spot(s, "cot")
		if spot.is_empty() or not Work.pay(s, {"prkna": 2}, p.deck):
			return
		var id := Furniture.place(s, spot.deck, "cot", spot.cell, spot.rot)
		var owned := s.items_of("cot").any(func(f: Dictionary) -> bool: return f.item.id != id and f.item.data.get("owner", "") == "player")
		s.find_item(id).item.data.owner = "marta" if owned else "player"
	s.flags["beds_done"] = true
	Hra.decks_changed.emit()
	Hra.bubble.emit("marta", "Dvě postele. Ta bez třísek je moje.")

# ---------------------------------------------------------------- hráč

static func let_up(s: GameState) -> void:
	var p := s.person("marta")
	if p.is_empty() or p.state != "waiting":
		return
	p.state = "here"
	p.joined = s.day
	People.set_job(p, "people", "goto", {"deck": "p1", "pos": Nav.mouth_point(s, "p1", s.deck("p1").link.b)})
	Hra.bubble.emit("marta", "Díky. Máš tu útulno. Skoro.")

static func postpone(s: GameState) -> void:
	var p := s.person("marta")
	if p.is_empty() or p.state != "waiting":
		return
	p.state = "away"
	p.reason = "later"
	s.flags["marta_return"] = s.day + 1
	Hra.bubble.emit("marta", "Dobře. Zítra to zkusím znovu.")

static func talk(s: GameState) -> void:
	Hra.dialog.emit({"who": "marta", "text": PeopleLines.MARTA_ARRIVE, "options": [
		{"label": "Pustit nahoru", "run": func() -> void: let_up(s), "reason": ""},
		{"label": "Dnes ne", "run": func() -> void: postpone(s), "reason": ""}]})

static func give_logs(s: GameState, id: String) -> void:
	var saw := s.find_item(id)
	var n := s.count("klady")
	if saw.is_empty() or n <= 0:
		return
	s.add("klady", -n)
	saw.item.data.logs = int(saw.item.data.get("logs", 0)) + n
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()

static func take_planks(s: GameState, id: String) -> void:
	var saw := s.find_item(id)
	var n := 0 if saw.is_empty() else int(saw.item.data.get("planks", 0))
	if n <= 0:
		return
	saw.item.data.planks = 0
	s.add("prkna", n)
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()

## Kozlík, který má hráč u sebe (nebo ten, u kterého stojí s Martou).
static func _saw_here(s: GameState, p: Dictionary) -> Dictionary:
	var best := {}
	var best_d := NEAR
	for f in s.items_of("saw"):
		var d := (s.player.pos as Vector3).distance_to(GameState.item_center(f.deck, f.item))
		if f.deck.id == s.player.deck and d <= best_d:
			best_d = d
			best = f
	return get_saw(s) if best.is_empty() and People.player_near(s, p.deck, p.pos, NEAR) else best

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	var p := s.person("marta")
	if p.is_empty():
		return out
	if p.state == "waiting" and People.player_can_talk(s, p):
		out.append(GameAction.make("marta_talk", "Promluvit s Martou", p.pos,
			func(st: GameState) -> void: talk(st), 0.0, "", 60, "talk"))
	if p.state != "here":
		return out
	var saw := _saw_here(s, p)
	if saw.is_empty():
		return out
	var at := GameState.item_center(saw.deck, saw.item)
	var id: String = saw.item.id
	if s.count("klady") > 0:
		out.append(GameAction.make("marta_logs", "Dát Martě klády (%d)" % s.count("klady"), at,
			func(st: GameState) -> void: give_logs(st, id), 0.0, "", 40))
	var planks := int(saw.item.data.get("planks", 0))
	if planks > 0:
		out.append(GameAction.make("marta_planks", "Vzít prkna (%d)" % planks, at,
			func(st: GameState) -> void: take_planks(st, id), 0.0, "", 41))
	return out

static func goal(s: GameState) -> Dictionary:
	var p := s.person("marta")
	if p.is_empty():
		return {}
	if p.state == "waiting":
		return {"order": 63, "title": "Marta", "text": "Dole čeká Marta. Pusť ji nahoru.", "at": p.pos}
	if p.state == "here" and not s.flags.get("beds_done", false):
		var saw := get_saw(s)
		var at: Vector3 = p.pos if saw.is_empty() else GameState.item_center(saw.deck, saw.item)
		return {"order": 66, "title": "Postele", "text": "Dej Martě klády. Ze 4 prken vyrobí dvě postele.", "at": at}
	return {}
