class_name Threats
## Nebezpečí (kap. 14): krysy ve dne, nakažení v noci. Oboje jen po zemi, na žebřík nevylezou.
## Položka s.threats: {id, kind: "rat"|"infected", pos, yaw, state: "idle"|"walk"|"run"|"bite"|"sniff"|"stun"|"flee",
##  hp, t (zbývající čas stavu), bite (do kousnutí), cd (prodleva), vel (odhození), path, stuck}
## Zabitá krysa má hp 0 a stav "stun"; po DEAD_TIME zmizí (čas na animaci). yaw = atan2(x, z).

const STEP := 1.0 / 60.0        ## pevný krok, ať výsledek nezávisí na FPS
const MAX_RATS := 2
const FIRST_RAT := 9.0
const NEXT_RAT := 16.0
const RAT_SPAWN := Vector2(10.0, 13.0)
const RAT_SPEED := 2.7
const RAT_HP := 2
const RAT_DAMAGE := 10.0
const SNIFF_TIME := 3.0
const GIVE_UP := 6.0            ## tak dlouho nanejvýš běží k žebříku, pak uteče
const FLEE_SPEED := 3.2
const FLEE_TIME := 5.0
const DEAD_TIME := 1.6

const INFECTED := 4
const INFECTED_SPEED := 1.05
const INFECTED_DAMAGE := 25.0
const INFECTED_SEE := 16.0      ## od téhle vzdálenosti jdou po hráči
const INFECTED_FAR := 24.0      ## dál už se přemístí blíž (mimo dohled)
const INFECTED_SPAWN := Vector2(9.0, 13.0)
const LINGER := 14.0            ## hráč nahoře: takhle blízcí se stahují pod žebřík

const BITE_REACH := 0.8
const FIRST_BITE := 0.35
const BITE_EVERY := 1.2
const SWING_REACH := 1.5
const STUN_TIME := 0.9
const INFECTED_STUN := 0.5
const KNOCK_SPEED := 5.0
const SWING_COOLDOWN := 0.5
const SWING_POSE := 0.35
const GAP := 0.55               ## rozestup nebezpečí mezi sebou

static func tick(s: GameState, dt: float) -> void:
	if s.phase == "sleep":
		return
	var acc: float = float(s.flags.get("threat_acc", 0.0)) + dt
	while acc >= STEP - 0.000001:
		acc -= STEP
		_step(s, STEP)
	s.flags["threat_acc"] = acc

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	if s.phase == "sleep" or s.player.deck != "":
		return out
	var pos: Vector3 = s.player.pos
	for t in s.threats:
		if t.hp > 0 and _dist(t.pos, pos) <= SWING_REACH:
			out.append(GameAction.make("swing", "Ohnat se klackem", t.pos, func(st: GameState) -> void: Threats.swing(st), 0.0, "", 60, "swing"))
			break
	return out

## Úder klackem (akce i mezerník). Vrací počet zasažených.
static func swing(s: GameState) -> int:
	if s.phase == "sleep" or s.player.deck != "" or float(s.flags.get("swing_t", 0.0)) > 0.0:
		return 0
	s.flags["swing_t"] = SWING_COOLDOWN
	s.player.pose = "swing"
	var pos: Vector3 = s.player.pos
	var hits := 0
	for t in s.threats:
		if t.hp <= 0 or _dist(t.pos, pos) > SWING_REACH:
			continue
		hits += 1
		var away := _flat(t.pos) - _flat(pos)
		away = away.normalized() if away.length() > 0.001 else Vector2.from_angle(float(s.player.yaw))
		t.vel = away * KNOCK_SPEED
		t.state = "stun"
		t.bite = FIRST_BITE
		if t.kind == "rat":
			t.hp -= 1
			t.t = STUN_TIME if t.hp > 0 else DEAD_TIME
		else:
			t.t = INFECTED_STUN
	return hits

## Je u bodu živá krysa? (sběr klád se při ní přeruší)
static func rat_near(s: GameState, pos: Vector3, r: float) -> bool:
	return s.threats.any(func(t: Dictionary) -> bool: return t.kind == "rat" and t.hp > 0 and _dist(t.pos, pos) < r)

static func _step(s: GameState, h: float) -> void:
	var swing_t: float = s.flags.get("swing_t", 0.0)
	if swing_t > 0.0:
		swing_t -= h
		s.flags["swing_t"] = swing_t
		if swing_t <= SWING_COOLDOWN - SWING_POSE and s.player.pose == "swing":
			s.player.pose = ""
	var ground: bool = s.player.deck == ""
	if ground:
		s.flags["last_ground"] = s.player.pos
	var night: bool = s.phase == "night"
	for i in range(s.threats.size() - 1, -1, -1): # ve dne nejsou nakažení, v noci krysy
		if (s.threats[i].kind == "rat") == night:
			s.threats.remove_at(i)
	if night:
		while s.threats.size() < INFECTED:
			_spawn_infected(s)
	else:
		_spawn_rats(s, h, ground)
	for i in range(s.threats.size() - 1, -1, -1):
		var t: Dictionary = s.threats[i]
		t.cd = maxf(0.0, float(t.cd) - h)
		if t.state == "stun":
			_stunned(s, t, h)
		elif t.kind == "rat":
			_rat(s, t, h, ground)
		else:
			_infected(s, t, i, h, ground)
		if t.get("gone", false):
			s.threats.remove_at(i)
		else:
			_separate(s, t)

static func _stunned(s: GameState, t: Dictionary, h: float) -> void:
	var vel: Vector2 = t.vel
	if vel.length() > 0.05:
		t.pos = Nav.move(s, "", t.pos, vel * h).pos
		t.vel = vel * (1.0 - 8.0 * h)
	t.t -= h
	if t.t > 0.0:
		return
	if t.hp <= 0:
		t["gone"] = true
	else:
		t.state = "run"
		t.t = 0.0

# ---------------------------------------------------------------- krysy

static func _spawn_rats(s: GameState, h: float, ground: bool) -> void:
	if s.day < 2 or not ground:
		s.flags["rat_t"] = FIRST_RAT
		return
	if s.threats.filter(func(t: Dictionary) -> bool: return t.hp > 0).size() >= MAX_RATS:
		return
	var wait: float = float(s.flags.get("rat_t", FIRST_RAT)) - h
	if wait <= 0.0:
		var rng := _rng(s)
		var p := _ring_point(s, rng, s.player.pos, RAT_SPAWN)
		if p != Vector3.INF:
			s.threats.append(_new(s, "rat", p, RAT_HP, "run"))
			wait = NEXT_RAT
	s.flags["rat_t"] = wait

static func _rat(s: GameState, t: Dictionary, h: float, ground: bool) -> void:
	var under: Vector3 = s.flags.get("last_ground", s.player.pos)
	if t.state == "flee":
		var away := _flat(t.pos) - _flat(under)
		away = away.normalized() if away.length() > 0.001 else Vector2.RIGHT
		_go(s, t, _flat(t.pos) + away * 3.0, FLEE_SPEED, h)
		t.t -= h
		if t.t <= 0.0:
			t["gone"] = true
		return
	if not ground: # hráč vylezl: dočmuchá pod žebřík a uteče
		if t.state == "sniff":
			t.t -= h
			if t.t <= 0.0:
				_flee(t)
			return
		t.state = "run"
		t.t += h
		if _dist(t.pos, under) <= BITE_REACH:
			t.state = "sniff"
			t.t = SNIFF_TIME
		elif t.t > GIVE_UP:
			_flee(t)
		else:
			_go(s, t, _flat(under), RAT_SPEED, h)
		return
	t.t = 0.0
	_chase(s, t, h, RAT_SPEED, RAT_DAMAGE, "Kousla tě krysa.")

static func _flee(t: Dictionary) -> void:
	t.state = "flee"
	t.t = FLEE_TIME

# ---------------------------------------------------------------- nakažení

static func _spawn_infected(s: GameState) -> void:
	var rng := _rng(s)
	var focus: Vector3 = s.player.pos if s.player.deck == "" else _ladder_foot(s, s.player.pos)
	var p := _ring_point(s, rng, focus, INFECTED_SPAWN)
	if p == Vector3.INF: # krajní případ: kdekoli u mýtiny
		p = Nav.mouth_point(s, "", Vector3(rng.randf_range(-8, 10), 0, rng.randf_range(6, 14)))
	s.threats.append(_new(s, "infected", p, 1, "idle"))

static func _infected(s: GameState, t: Dictionary, i: int, h: float, ground: bool) -> void:
	var pos: Vector3 = s.player.pos
	var dist := _dist(t.pos, pos)
	if ground and dist > INFECTED_FAR:
		var p := _ring_point(s, _rng(s), pos, INFECTED_SPAWN)
		if p != Vector3.INF:
			t.pos = p
			t.path = []
		return
	if ground and dist < INFECTED_SEE:
		_chase(s, t, h, INFECTED_SPEED, INFECTED_DAMAGE, "Dostal tě nakažený.")
		return
	if not ground:
		var foot := _ladder_foot(s, pos)
		if _dist(t.pos, foot) < LINGER:
			var spot := _flat(foot) + Vector2.from_angle(TAU * i / INFECTED + 0.4) * 0.9
			if _flat(t.pos).distance_to(spot) > 0.35:
				t.state = "walk"
				_go(s, t, spot, INFECTED_SPEED, h)
			else:
				t.state = "idle"
				t.yaw = atan2(foot.x - t.pos.x, foot.z - t.pos.z)
			return
	_wander(s, t, h)

static func _wander(s: GameState, t: Dictionary, h: float) -> void:
	if t.state != "walk":
		t.t -= h
		if t.state == "idle" and t.t > 0.0:
			return
		var rng := _rng(s)
		var near := WorldMap.trees().filter(func(tr: Dictionary) -> bool: return (tr.pos as Vector2).distance_to(_flat(t.pos)) < 9.0 and WorldMap.BOUNDS.has_point(tr.pos))
		var goal := _flat(t.pos) + Vector2.from_angle(rng.randf() * TAU) * 4.0
		if not near.is_empty():
			var tr: Dictionary = near[rng.randi() % near.size()]
			goal = (tr.pos as Vector2) + Vector2.from_angle(rng.randf() * TAU) * (float(tr.r) + 0.9)
		t["goal"] = goal.clamp(WorldMap.BOUNDS.position, WorldMap.BOUNDS.end)
		t.state = "walk"
		t.t = 12.0
	t.t -= h
	_go(s, t, t.get("goal", _flat(t.pos)), INFECTED_SPEED, h)
	if t.t <= 0.0 or _flat(t.pos).distance_to(t.get("goal", _flat(t.pos))) < 0.5:
		t.state = "idle"
		t.t = _rng(s).randf_range(1.0, 3.0)

# ---------------------------------------------------------------- společné

## Honí hráče a kouše: první kousnutí FIRST_BITE po doběhnutí, potom jednou za BITE_EVERY.
static func _chase(s: GameState, t: Dictionary, h: float, speed: float, damage: float, why: String) -> void:
	var dist := _dist(t.pos, s.player.pos)
	var reach := BITE_REACH + (0.15 if t.state == "bite" else 0.0)
	if dist > reach:
		t.state = "run"
		_go(s, t, _flat(s.player.pos), speed, h)
		return
	if t.state != "bite":
		t.state = "bite"
		t.bite = maxf(FIRST_BITE, float(t.cd))
	var d := _flat(s.player.pos) - _flat(t.pos)
	t.yaw = atan2(d.x, d.y)
	t.bite -= h
	if t.bite <= 0.000001 and s.player.health > 0.0:
		t.bite = BITE_EVERY
		t.cd = BITE_EVERY
		_hurt(s, damage, why)

## Krok k cíli; když se zasekne o kmeny, jde chvíli po nalezené cestě.
static func _go(s: GameState, t: Dictionary, target: Vector2, speed: float, h: float) -> void:
	var here := _flat(t.pos)
	var path: Array = t.path
	while not path.is_empty() and here.distance_to(path[0]) < 0.25:
		path.pop_front()
	var aim: Vector2 = target if path.is_empty() else path[0]
	var d := aim - here
	var dist := d.length()
	if dist < 0.01:
		return
	var step := minf(speed * h, dist)
	t.pos = Nav.move(s, "", t.pos, d / dist * step).pos
	t.yaw = atan2(d.x, d.y)
	if _flat(t.pos).distance_to(here) < step * 0.4:
		t.stuck += h
	else:
		t.stuck = maxf(0.0, float(t.stuck) - h * 0.5)
	if t.stuck > 0.3:
		t.stuck = 0.0
		var found: Array = []
		for p in Nav.find_path(s, "", t.pos, "", Vector3(target.x, 0, target.y)):
			found.append(_flat(p.pos))
		t.path = found.slice(0, 4)

static func _separate(s: GameState, t: Dictionary) -> void:
	for o in s.threats:
		if is_same(o, t):
			continue
		var d := _flat(t.pos) - _flat(o.pos)
		var l := d.length()
		if l < GAP and l > 0.001:
			t.pos = Nav.move(s, "", t.pos, d / l * (GAP - l) * 0.5).pos

static func _new(s: GameState, kind: String, pos: Vector3, hp: int, state: String) -> Dictionary:
	return {"id": s.new_id("r" if kind == "rat" else "z"), "kind": kind, "pos": pos, "yaw": 0.0, "state": state,
		"hp": hp, "t": 0.0, "bite": FIRST_BITE, "cd": 0.0, "vel": Vector2.ZERO, "path": [], "stuck": 0.0}

## Volné místo v mezikruží kolem středu, nebo Vector3.INF.
static func _ring_point(s: GameState, rng: RandomNumberGenerator, center: Vector3, ring: Vector2) -> Vector3:
	for i in 24:
		var p := _flat(center) + Vector2.from_angle(rng.randf() * TAU) * rng.randf_range(ring.x, ring.y)
		if Nav.can_stand(s, "", p):
			return Vector3(p.x, 0, p.y)
	return Vector3.INF

## Pata nejbližšího žebříku ze země.
static func _ladder_foot(s: GameState, near: Vector3) -> Vector3:
	var best := Vector3(near.x, 0, near.z)
	var best_d := INF
	for d in s.decks:
		if d.built and d.link.kind == "ladder" and d.link.from == "ground" and _dist(d.link.a, near) < best_d:
			best_d = _dist(d.link.a, near)
			best = d.link.a
	return best

## Náhoda odvozená ze stavu: stejná hra dopadne stejně.
static func _rng(s: GameState) -> RandomNumberGenerator:
	var n: int = int(s.flags.get("threat_n", 0)) + 1
	s.flags["threat_n"] = n
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("%d:%d" % [s.day, n])
	return rng

static func _hurt(s: GameState, amount: float, why: String) -> void:
	const SURVIVAL := "res://scripts/rules/survival.gd"
	if ResourceLoader.exists(SURVIVAL):
		load(SURVIVAL).hurt(s, amount, why)
		return
	s.player.health = maxf(0.0, float(s.player.health) - amount)
	Hra.hurt.emit(amount, why)

static func _flat(p: Vector3) -> Vector2:
	return Vector2(p.x, p.z)

static func _dist(a: Vector3, b: Vector3) -> float:
	return Vector2(a.x - b.x, a.z - b.z).length()
