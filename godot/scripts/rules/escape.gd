class_name Escape
## První den: útěk lesem (kap. 8, K30). Stav je celý v s.flags.utek (prostá data) a v s.threats, takže jde uložit.
## Dokud active(s), nesmí běžet krysy a nakažení z Threats: pronásledovatele řídí jen tenhle modul.
## Fáze (utek.stage): run → planks → build → climb → search → night → (spánek) → den 2.

const STEP := 1.0 / 60.0          ## pevný krok, ať výsledek nezávisí na FPS
const DAY_PART := 0.48            ## zlaté pozdní odpoledne; čas stojí (a je před „Ukončit den dříve“)

const CHASER_SPEED := 1.55
const RAT_SPEED := 2.45
const CATCH_UP := 4.5             ## když jsou dál než CATCH_FROM, přidají, ať zůstane tlak
const CATCH_FROM := 15.0
const PATROL_SPEED := 2.4
const BITE_EVERY := 1.3           ## kousnutí nejvýš jednou za tohle, od všech dohromady
const FIRST_BITE := 0.35
const BITE_REACH := 0.8
const RAT_DAMAGE := 10.0
const INFECTED_DAMAGE := 25.0

const SECTIONS := 5
const BEHIND := 6.0               ## o kolik metrů za hráčem pronásledovatelé začínají (krysy o metr blíž)
const ON_PATH := 5.0              ## do téhle vzdálenosti od stezky se počítá postup úsekem

## Padlý strom přes druhý úsek stezky (osa kmene na zemi) a poloměr překážky i s tělem.
const LOG_A := Vector2(-18.64, 15.29)
const LOG_B := Vector2(-18.21, 20.07)
const LOG_R := 0.57
const LOG_OVER := 0.75            ## kam se za kmenem doskočí (od osy)
const LOG_TIME := 1.4

const HIDE_REACH := 1.15
const PATROL_SIGHT := 6.0
const PATROL_MAX := 9.0
const PATROL_HALF := 7.0          ## hlídka jde z tolika metrů od stezky na tolik na druhé straně
const BACK_OFF := 7.0             ## když se schováš, pronásledovatelé tě ztratí a drží se dál

const CLEARING_R := 4.5
const PLANKS_AT := Vector2(-4.2, 3.8)
const PLANK_SPOTS: Array[Vector2] = [Vector2(-0.75, -0.25), Vector2(-0.05, -0.7), Vector2(0.65, -0.3), Vector2(-0.55, 0.55), Vector2(0.2, 0.2), Vector2(0.75, 0.6)]
const PLANK_REACH := 0.9
const PLANK_TIME := 0.22
const PLANKS := 6
const BUILD_TIME := 1.5
const SEARCH_TIME := 5.0
const SEARCH_LIMIT := 12.0        ## i kdyby k žebříku nedošli, po této době to vzdají

const INTRO: Array[String] = [
	"Začalo to nenápadně. Horečka z vody a z krys.\nNikdo kvůli ní ani nezavřel školy.",
	"Pak město ztichlo. Silnice se ucpaly a autobusy zůstaly stát s otevřenými dveřmi.",
	"Nakažení nespí. Po dvou nocích přestali mluvit a pak poznávat lidi, které měli rádi.",
	"Z ústavu v lese do poslední chvíle vysílalo rádio. Pořád dokola opakovalo čísla.",
	"Kdo zůstal dole, nepřežil.",
	"„Dole už není bezpečno.“"]

const LINE_START := "Utíkej! Po značené stezce k mýtině."
const LINE_LOG := "Padlý strom! Přelézt, nebo oběhnout?"
const LINE_OVER := "Zůstali za kmenem. Neumí lézt!"
const LINE_PATROL := "Jdou naproti! Za označený kmen a ani se nehnout."
const LINE_PASSED := "Přešli. Teď!"
const LINE_SEEN := "Vidí mě! Běž!"
const LINE_CLEARING := "Tady mě ztratili. Potřebuju prkna."
const LINE_CAUGHT := "Chytili tě. Zpátky na začátek úseku."
const LINE_UP := "Jsou zpátky. Nahoru za mnou nepolezou."
const LINE_GONE := "Odešli. Můžu spát."

static var _hide := Vector2.INF

# ---------------------------------------------------------------- nová hra a stav

static func active(s: GameState) -> bool:
	return s.flags.has("utek")

static func state(s: GameState) -> Dictionary:
	return s.flags.get("utek", {})

static func new_game() -> GameState:
	var s := GameState.fresh()
	s.day = 1
	s.phase = "day"
	s.clock = s.day_length() * DAY_PART
	s.decks[0].built = false          # dílna je zatím jen místo, kde se bude stavět
	s.flags["utek"] = {"intro": true, "stage": "run", "sec": 0, "acc": 0.0, "bite_cd": 0.0, "patrol": "idle", "patrol_t": 0.0,
		"search_t": 0.0, "wait_t": 0.0, "planks": range(PLANKS), "pick_t": 0.0, "prev": Vector2.ZERO, "said": {}}
	_place_player(s, 0)
	_spawn_pursuers(s, -BEHIND)
	return s

## Přeskočí nebo dokončí úvodní obrazy; od té chvíle se běží.
static func end_intro(s: GameState) -> void:
	if not active(s) or not s.flags.utek.intro:
		return
	s.flags.utek.intro = false
	_say(s, "start", LINE_START)

static func sprinting(s: GameState) -> bool:
	return active(s) and s.flags.utek.stage == "run"

## Rychlost hráče během útěku (kap. 6: sprint jen tady).
static func speed(s: GameState) -> float:
	return Balance.SPRINT_SPEED if sprinting(s) else Balance.WALK_SPEED

# ---------------------------------------------------------------- stezka

static func path_length(upto := -1) -> float:
	var n := WorldMap.ESCAPE.size() - 1 if upto < 0 else upto
	var out := 0.0
	for i in n:
		out += WorldMap.ESCAPE[i].distance_to(WorldMap.ESCAPE[i + 1])
	return out

## Bod na stezce po along metrech od startu (záporné = za startem).
static func point_at(along: float) -> Vector2:
	var p := WorldMap.ESCAPE
	if along < 0.0:
		return p[0] + p[0].direction_to(p[1]) * along
	for i in p.size() - 1:
		var l := p[i].distance_to(p[i + 1])
		if along <= l:
			return p[i].lerp(p[i + 1], along / l)
		along -= l
	return p[p.size() - 1]

## Průmět na stezku: {dist: vzdálenost od ní, along: ušlé metry, seg: index úsečky}.
static func progress(at: Vector2) -> Dictionary:
	var best := {"dist": INF, "along": 0.0, "seg": 0}
	var walked := 0.0
	for i in WorldMap.ESCAPE.size() - 1:
		var a := WorldMap.ESCAPE[i]
		var b := WorldMap.ESCAPE[i + 1]
		var q := Geometry2D.get_closest_point_to_segment(at, a, b)
		var d := q.distance_to(at)
		if d < best.dist:
			best = {"dist": d, "along": walked + a.distance_to(q), "seg": i}
		walked += a.distance_to(b)
	return best

## Začátek úseku 0…SECTIONS-1 (poslední úsek zahrnuje zbytek stezky).
static func section_start(sec: int) -> Vector2:
	return WorldMap.ESCAPE[clampi(sec, 0, SECTIONS - 1)]

## Označený kmen u třetího ohybu, za který se schovává před hlídkou: skutečný strom kus od stezky.
static func hide_tree() -> Vector2:
	if _hide != Vector2.INF:
		return _hide
	var want := WorldMap.ESCAPE[3].lerp(WorldMap.ESCAPE[4], 0.45)
	var best := INF
	for t in WorldMap.trees():
		var p: Vector2 = t.pos
		var off: float = progress(p).dist
		if off < 1.7 or off > 4.0 or not WorldMap.BOUNDS.grow(-1.0).has_point(p) or t.kind == "mlady":
			continue
		if p.distance_to(want) < best:
			best = p.distance_to(want)
			_hide = p
	return _hide

static func hidden(s: GameState) -> bool:
	return s.player.deck == "" and _flat(s.player.pos).distance_to(hide_tree()) <= HIDE_REACH

# ---------------------------------------------------------------- padlý strom

## Nepustí posun z from do to skrz padlý kmen; vrací opravený cíl.
static func block(from: Vector2, to: Vector2) -> Vector2:
	var axis := LOG_B - LOG_A
	var n := axis.orthogonal().normalized()
	var side := signf((from - LOG_A).dot(n))
	if side == 0.0:
		side = 1.0
	var q := Geometry2D.get_closest_point_to_segment(to, LOG_A, LOG_B)
	var crossed: bool = Geometry2D.segment_intersects_segment(from, to, LOG_A, LOG_B) != null
	if not crossed and to.distance_to(q) >= LOG_R:
		return to
	var t := (to - LOG_A).dot(axis) / axis.length_squared()
	if crossed or (t > 0.0 and t < 1.0): # podél kmene se klouže po své straně
		return LOG_A + axis * clampf((to - LOG_A).dot(axis) / axis.length_squared(), 0.0, 1.0) + n * side * LOG_R
	var out := to - q
	return q + (out.normalized() if out.length() > 0.001 else n * side) * LOG_R

static func log_near(s: GameState) -> bool:
	var p := _flat(s.player.pos)
	var q := Geometry2D.get_closest_point_to_segment(p, LOG_A, LOG_B)
	return s.player.deck == "" and p.distance_to(q) <= LOG_R + 0.5

static func climb_log(s: GameState) -> void:
	if not active(s) or not log_near(s):
		return
	var p := _flat(s.player.pos)
	var n := (LOG_B - LOG_A).orthogonal().normalized()
	var side := signf((p - LOG_A).dot(n))
	var q := Geometry2D.get_closest_point_to_segment(p, LOG_A, LOG_B) - n * (side if side != 0.0 else 1.0) * LOG_OVER
	var land := Nav.mouth_point(s, "", Vector3(q.x, 0, q.y))
	s.player.pos = land
	s.flags.utek.prev = _flat(land)
	_say(s, "over", LINE_OVER)

# ---------------------------------------------------------------- průběh

static func tick(s: GameState, dt: float) -> void:
	if not active(s) or s.phase == "sleep":
		return
	var u: Dictionary = s.flags.utek
	if s.phase == "day":
		s.clock = s.day_length() * DAY_PART
	if u.intro:
		return
	_block_player(s)
	u.acc = float(u.acc) + dt
	while u.acc >= STEP - 0.000001:
		u.acc -= STEP
		_step(s, u, STEP)
		if not active(s):
			return

static func _block_player(s: GameState) -> void:
	var u: Dictionary = s.flags.utek
	if s.player.deck != "":
		return
	var now := _flat(s.player.pos)
	var ok := block(u.prev, now)
	if ok != now:
		s.player.pos = Vector3(ok.x, 0, ok.y)
	u.prev = ok

static func _step(s: GameState, u: Dictionary, h: float) -> void:
	u.bite_cd = maxf(0.0, float(u.bite_cd) - h)
	match u.stage:
		"run":
			_run(s, u, h)
		"planks":
			_pick(s, u, h)
		"climb":
			if s.player.deck == "p1":
				_start_search(s, u)
		"search":
			_search(s, u, h)
	_move_all(s, u, h)

static func _run(s: GameState, u: Dictionary, h: float) -> void:
	var at := _flat(s.player.pos)
	var pr := progress(at)
	if pr.dist <= ON_PATH:
		var sec := mini(int(pr.seg), SECTIONS - 1)
		if sec > u.sec:
			u.sec = sec
	if at.distance_to(Geometry2D.get_closest_point_to_segment(at, LOG_A, LOG_B)) < 5.0:
		_say(s, "log", LINE_LOG)
	_patrol(s, u, pr, h)
	if at.distance_to(WorldMap.ESCAPE[WorldMap.ESCAPE.size() - 1]) <= CLEARING_R:
		u.stage = "planks"
		for t in s.threats: # ztratili stopu: odejdou
			t["role"] = "leave"
			t["leave"] = 4.0
		_say(s, "clearing", LINE_CLEARING)

static func _patrol(s: GameState, u: Dictionary, pr: Dictionary, h: float) -> void:
	var cross := WorldMap.ESCAPE[4]
	var n := WorldMap.ESCAPE[3].direction_to(cross).orthogonal()
	if u.patrol == "idle" and pr.dist <= ON_PATH + 3.0 and pr.along >= path_length(3) - 1.0 and pr.along < path_length(4):
		u.patrol = "go"
		u.patrol_t = 0.0
		for i in 2:
			var from := cross + n * (PATROL_HALF + i * 0.9)
			var t := _new(s, "infected", _stand(s, from), "patrol")
			t["goal"] = cross - n * (PATROL_HALF + i * 0.9)
			s.threats.append(t)
		_say(s, "patrol", LINE_PATROL)
	if u.patrol != "go":
		return
	u.patrol_t = float(u.patrol_t) + h
	var walkers := s.threats.filter(func(t: Dictionary) -> bool: return t.role == "patrol")
	var safe := hidden(s)
	for t in walkers:
		if not safe and _flat(t.pos).distance_to(_flat(s.player.pos)) <= PATROL_SIGHT:
			u.patrol = "done"
			for w in walkers:
				w.role = "chase"
			_say(s, "seen", LINE_SEEN)
			return
	var arrived := walkers.all(func(t: Dictionary) -> bool: return _flat(t.pos).distance_to(t.goal) < 1.0)
	if arrived or u.patrol_t >= PATROL_MAX:
		u.patrol = "done"
		for w in walkers:
			w.role = "leave"
			w["leave"] = 2.0
		_say(s, "passed", LINE_PASSED)

static func _pick(s: GameState, u: Dictionary, h: float) -> void:
	var at := _flat(s.player.pos)
	var best := -1
	var bd := PLANK_REACH
	for i: int in u.planks:
		var d := at.distance_to(PLANKS_AT + PLANK_SPOTS[i])
		if d <= bd:
			bd = d
			best = i
	if best < 0 or s.player.deck != "":
		u.pick_t = 0.0
		return
	u.pick_t = float(u.pick_t) + h
	if u.pick_t >= PLANK_TIME - 0.000001:
		u.pick_t = 0.0
		(u.planks as Array).erase(best)
		s.add("prkna", 1)
		Hra.bag_changed.emit()
	if (u.planks as Array).is_empty():
		u.stage = "build"

static func build(s: GameState) -> void:
	if not active(s) or s.flags.utek.stage != "build" or not s.pay({"prkna": PLANKS}):
		return
	s.deck("p1").built = true
	s.flags.utek.stage = "climb"
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()
	Hra.toast.emit("Plošina drží. Vylez nahoru.")

static func _start_search(s: GameState, u: Dictionary) -> void:
	u.stage = "search"
	u.search_t = 0.0
	u.wait_t = 0.0
	s.threats.clear()
	var end := path_length()
	for i in 2:
		s.threats.append(_new(s, "infected", _stand(s, point_at(end - 7.0 - i * 1.2)), "search"))
	s.threats.append(_new(s, "rat", _stand(s, point_at(end - 5.5)), "search"))
	_say(s, "up", LINE_UP)

static func _search(s: GameState, u: Dictionary, h: float) -> void:
	var foot := _flat(s.deck("p1").link.a)
	var seekers := s.threats.filter(func(t: Dictionary) -> bool: return t.role == "search")
	if not seekers.is_empty():
		u.wait_t = float(u.wait_t) + h
		if seekers.any(func(t: Dictionary) -> bool: return _flat(t.pos).distance_to(foot) < 2.0):
			u.search_t = float(u.search_t) + h
		if u.search_t >= SEARCH_TIME or u.wait_t >= SEARCH_LIMIT:
			for t in seekers:
				t.role = "leave"
				t["leave"] = 4.0
	elif s.threats.is_empty() and s.player.deck == "p1":
		u.stage = "night"
		s.clock = s.day_length()
		s.phase = "night"
		Hra.toast.emit(LINE_GONE)
		Hra.night_started.emit()
		Saves.auto_save(s)

# ---------------------------------------------------------------- pronásledovatelé

static func _new(s: GameState, kind: String, pos: Vector3, role: String) -> Dictionary:
	var t := Threats._new(s, kind, pos, Threats.RAT_HP if kind == "rat" else 1, "run")
	t["role"] = role
	return t

static func _spawn_pursuers(s: GameState, along: float) -> void:
	var dir := point_at(along).direction_to(point_at(along + 1.0))
	var side := dir.orthogonal()
	for i in 2:
		var off := -0.7 if i == 0 else 0.7
		s.threats.append(_new(s, "infected", _stand(s, point_at(along - i * 0.6) + side * off), "chase"))
		s.threats.append(_new(s, "rat", _stand(s, point_at(along + 1.0 + i * 0.4) + side * off * 1.8), "chase"))

## Volné místo na zemi co nejblíž bodu.
static func _stand(s: GameState, p: Vector2) -> Vector3:
	p = p.clamp(WorldMap.BOUNDS.position + Vector2.ONE * 0.2, WorldMap.BOUNDS.end - Vector2.ONE * 0.2)
	return Nav.mouth_point(s, "", Vector3(p.x, 0, p.y))

static func _move_all(s: GameState, u: Dictionary, h: float) -> void:
	var player := _flat(s.player.pos)
	var ground: bool = s.player.deck == "" and s.player.pose != "climb"
	var lost: bool = u.patrol == "go" and hidden(s)
	for i in range(s.threats.size() - 1, -1, -1):
		var t: Dictionary = s.threats[i]
		var here := _flat(t.pos)
		var pace: float = RAT_SPEED if t.kind == "rat" else CHASER_SPEED
		match t.role:
			"leave":
				t.leave = float(t.leave) - h
				var away: Vector2 = t.get("goal", point_at(maxf(0.0, progress(here).along - 6.0)))
				_walk(s, t, away, pace, h)
				if t.leave <= 0.0:
					s.threats.remove_at(i)
			"patrol":
				_walk(s, t, t.goal, PATROL_SPEED, h)
			"search":
				var foot := _flat(s.deck("p1").link.a)
				if ground:
					_chase(s, u, t, h, pace)
				else:
					var spot := foot + Vector2.from_angle(1.3 + i * 1.9) * 0.9
					_walk(s, t, spot, pace, h)
			_:
				var far := here.distance_to(player)
				if lost: # ztratili tě z očí: drží se opodál
					if far < BACK_OFF:
						_walk(s, t, here + player.direction_to(here) * 2.0, pace, h)
					else:
						t.state = "idle"
				elif ground:
					_chase(s, u, t, h, CATCH_UP if far > CATCH_FROM else pace)
				else:
					_walk(s, t, player, pace, h)
		if s.threats.is_empty():
			return
	if ground:
		_bite(s, u)

static func _chase(s: GameState, u: Dictionary, t: Dictionary, h: float, pace: float) -> void:
	var player := _flat(s.player.pos)
	var here := _flat(t.pos)
	var reach := BITE_REACH + (0.15 if t.state == "bite" else 0.0)
	if here.distance_to(player) > reach or block(here, player) != player:
		_walk(s, t, player, pace, h)
		return
	if t.state != "bite":
		t.state = "bite"
		t.bite = FIRST_BITE
	t.yaw = atan2(player.x - here.x, player.y - here.y)
	t.bite = float(t.bite) - h

## Nejvýš jedno kousnutí za BITE_EVERY. Když jsou u hráče nakažený i krysa, kouše nakažený:
## je vidět a hláška musí patřit jemu.
static func _bite(s: GameState, u: Dictionary) -> void:
	if u.bite_cd > 0.000001:
		return
	var biter := {}
	for t in s.threats:
		if t.state == "bite" and t.bite <= 0.000001 and (biter.is_empty() or biter.kind == "rat"):
			biter = t
	if biter.is_empty():
		return
	u.bite_cd = BITE_EVERY
	var rat: bool = biter.kind == "rat"
	_hurt(s, RAT_DAMAGE if rat else INFECTED_DAMAGE, "Kousla tě krysa." if rat else "Dostal tě nakažený.")

## Krok k cíli; padlý strom obchází přes bližší konec.
static func _walk(s: GameState, t: Dictionary, target: Vector2, pace: float, h: float) -> void:
	var here := _flat(t.pos)
	if here.distance_to(target) < 0.3:
		t.state = "idle"
		return
	t.state = "run" if pace > 1.6 else "walk"
	var aim := _around(s, here, target)
	Threats._go(s, t, aim, pace, h)
	var ok := block(here, _flat(t.pos))
	t.pos = Vector3(ok.x, 0, ok.y)

## Kam jít, když v přímé cestě leží kmen: nejdřív roh u konce na své straně, potom protější.
static func _around(s: GameState, here: Vector2, target: Vector2) -> Vector2:
	var axis := LOG_A.direction_to(LOG_B)
	var from := LOG_A - axis * LOG_R
	var to := LOG_B + axis * LOG_R
	if Geometry2D.segment_intersects_segment(here, target, from, to) == null:
		return target
	var n := axis.orthogonal()
	var mine := n * (0.9 if (here - LOG_A).dot(n) > 0.0 else -0.9)
	var a := LOG_A - axis * 1.1
	var b := LOG_B + axis * 1.1
	var end := a if here.distance_to(a) + a.distance_to(target) < here.distance_to(b) + b.distance_to(target) else b
	var other := b if end == a else a
	if not (Nav.can_stand(s, "", end - mine) and Nav.can_stand(s, "", end + mine)): # u konce stojí strom: druhým koncem
		end = other
	if here.distance_to(end - mine) < 0.3 or Geometry2D.segment_intersects_segment(here, end - mine, from, to) == null:
		return end - mine
	return end + mine

# ---------------------------------------------------------------- zranění a návrat

static func _hurt(s: GameState, amount: float, why: String) -> void:
	s.player.health = maxf(0.0, float(s.player.health) - amount)
	Hra.hurt.emit(amount, why)
	if s.player.health <= 0.0:
		caught(s)

## Chycení: zpátky na začátek posledního úseku (kap. 8), ne na začátek hry.
static func caught(s: GameState) -> void:
	if not active(s):
		return
	var u: Dictionary = s.flags.utek
	Hra.cancel_action()
	s.player.health = 100.0
	u.bite_cd = BITE_EVERY
	u.patrol = "done" if u.sec > 3 else "idle"
	s.threats.clear()
	if u.stage == "run":
		_place_player(s, u.sec)
		_spawn_pursuers(s, path_length(u.sec) - BEHIND)
	else: # na mýtině a po stavbě: zpátky na poslední úsek, prkna i plošina zůstávají
		_place_player(s, SECTIONS - 1)
		if u.stage == "search":
			u.stage = "climb"
	Hra.toast.emit(LINE_CAUGHT)

static func _place_player(s: GameState, sec: int) -> void:
	var at := _stand(s, section_start(sec))
	var to := WorldMap.ESCAPE[sec + 1]
	s.player.pos = at
	s.player.deck = ""
	s.player.pose = ""
	s.player.erase("climb")
	s.player.yaw = atan2(to.x - at.x, to.y - at.z)
	s.flags.utek.prev = _flat(at)

# ---------------------------------------------------------------- nabídka, ráno, cíl

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	if not active(s) or s.phase == "sleep" or s.flags.utek.intro or s.player.pose != "":
		return out
	var u: Dictionary = s.flags.utek
	var pos := _flat(s.player.pos)
	if log_near(s):
		var at := Geometry2D.get_closest_point_to_segment(pos, LOG_A, LOG_B)
		out.append(GameAction.make("utek_log", "Přelézt kmen (drž)", Vector3(at.x, 0, at.y), func(st: GameState) -> void: Escape.climb_log(st), LOG_TIME, "", 70))
	var tree := WorldMap.MAIN_TREE
	var foot: Vector3 = s.deck("p1").link.a
	if s.player.deck == "" and (u.stage == "planks" or u.stage == "build") and (pos.distance_to(tree) <= 0.6 + Balance.BODY_RADIUS + Balance.REACH or pos.distance_to(_flat(foot)) <= Balance.REACH):
		var lack := Survival.lack(s, {"prkna": PLANKS})
		out.append(GameAction.make("utek_build", "Postavit plošinu", Vector3(tree.x, 0, tree.y), func(st: GameState) -> void: Escape.build(st), BUILD_TIME, lack, 75, "build"))
	# bez modulu Climb (samostatný útěk) si žebřík obslouží sám
	if not ResourceLoader.exists("res://scripts/rules/climb.gd"):
		for l in Nav.ladders_near(s, s.player.deck, s.player.pos):
			var to: Vector3 = l.to
			var to_deck: String = l.to_deck
			var run := func(st: GameState) -> void:
				st.player.deck = to_deck
				st.player.pos = to
			out.append(GameAction.make("utek_ladder", "Vylézt nahoru" if l.up else "Slézt dolů", l.from, run, Balance.CLIMB_TIME, "", 50))
	return out

## Po spánku: den 2 ve stavu jako GameState.fresh() (dílna už stojí), bez postihů za noc.
static func morning(s: GameState, report: Array[String]) -> void:
	if not active(s):
		return
	var fresh := GameState.fresh()
	s.flags.erase("utek")
	s.flags["utek_hotovo"] = true
	s.threats.clear()
	s.bag = {}
	s.clock = 0.0
	var pos: Vector3 = s.player.pos
	var deck: String = s.player.deck
	s.player = fresh.player
	if deck == "p1":
		s.player.deck = deck
		s.player.pos = pos
	report.clear()
	report.append("Přečkal jsi první noc v korunách. Dole už není bezpečno.")

static func goal(s: GameState) -> Dictionary:
	if not active(s):
		return {}
	var u: Dictionary = s.flags.utek
	var shop := Day.deck_center(s.deck("p1"))
	var pos := _flat(s.player.pos)
	match u.stage:
		"run":
			if u.patrol == "go":
				var h := hide_tree()
				var text := "Ani se nehni, počkej, až přejdou." if hidden(s) else "Schovej se za označený kmen."
				return _goal("Hlídka", text, Vector3(h.x, 0, h.y))
			var pr := progress(pos)
			var i := mini(int(pr.seg) + 1, WorldMap.ESCAPE.size() - 1)
			# šipka nesmí zůstat pod nohama: u ohybu ukazuje už na další
			if pos.distance_to(WorldMap.ESCAPE[i]) < 2.0:
				i = mini(i + 1, WorldMap.ESCAPE.size() - 1)
			var next := WorldMap.ESCAPE[i]
			var text := "Běž po značené stezce k mýtině."
			if log_near(s) or (pos.distance_to(LOG_A.lerp(LOG_B, 0.5)) < 4.0 and pr.seg <= 1):
				text = "Přelez padlý strom (drž E), nebo ho oběhni."
			return _goal("Utíkej", text, Vector3(next.x, 0, next.y))
		"planks":
			var at := PLANKS_AT
			if not (u.planks as Array).is_empty():
				at = PLANKS_AT + PLANK_SPOTS[u.planks[0]]
			return _goal("Prkna", "Posbírej prkna (%d/%d)." % [PLANKS - (u.planks as Array).size(), PLANKS], Vector3(at.x, 0, at.y))
		"build":
			return _goal("Plošina", "Postav u velkého smrku plošinu.", s.deck("p1").link.a)
		"climb":
			return _goal("Nahoru", "Vylez po žebříku.", s.deck("p1").link.a)
		"search":
			return _goal("Ticho", "Zůstaň nahoře, dokud neodejdou.", shop)
		_:
			return _goal("Noc", "Jdi spát.", shop)

static func _goal(title: String, text: String, at: Vector3) -> Dictionary:
	return {"order": 10, "title": title, "text": text, "at": at}

## Řekne větu jen poprvé.
static func _say(s: GameState, key: String, text: String) -> void:
	var said: Dictionary = s.flags.utek.said
	if not said.has(key):
		said[key] = true
		Hra.toast.emit(text)

static func _flat(p: Vector3) -> Vector2:
	return Vector2(p.x, p.z)
