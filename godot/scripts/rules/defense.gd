class_name Defense
## Obrana osady a noční nájezdy (kap. 15). Body prvků jsou v s.defense[key]; chybějící klíč = nepostaveno.

const PARTS := {
	"kuly": {"name": "Kůly", "points": 3, "cost": {"klady": 3}, "repair": {"klady": 1}},
	"poplach": {"name": "Plechovkový poplach", "points": 2, "cost": {"prkna": 1, "hrebiky": 2}, "repair": {"hrebiky": 1}},
	"zabrana": {"name": "Zábrana", "points": 3, "cost": {"prkna": 4, "hrebiky": 3}, "repair": {"prkna": 1}}}
## Místo od paty žebříku dílny: (do strany, od stěny). Cesta k žebříku zůstává volná.
const OFFSETS := {"kuly": Vector2(-1.7, 0.35), "poplach": Vector2(1.9, 0.1), "zabrana": Vector2(-1.1, 1.8)}
const UNLOCK_DAY := 5
const FIRST_RAID := 7
const EVERY := 3
const NOTICE := 2
const MAX_STRENGTH := 6
const GUARD_MAX := 2
const MOOD_LOSS := 8.0
const BUILD_TIME := 2.0
const FOODS: Array[String] = ["brambory", "korinky", "pecene", "maso", "konzervy"]
## Nejvyšší ztráta při průniku: skupina → kusy.
const MAX_LOSS := {"prkna": 4, "klady": 3, "jidlo": 2}

static func spot(s: GameState, key: String) -> Vector3:
	var link: Dictionary = s.deck(GameState.workshop().id).get("link", GameState.workshop().link)
	var a: Vector3 = link.a
	var out := Vector2(a.x - link.b.x, a.z - link.b.z)
	out = out.normalized() if out.length() > 0.001 else Vector2(0, 1)
	var side := Vector2(out.y, -out.x)
	var o: Vector2 = OFFSETS[key]
	var p := Vector2(a.x, a.z) + side * o.x + out * o.y
	return Vector3(p.x, 0, p.y)

static func guards(s: GameState) -> int:
	const ROLES := "res://scripts/rules/roles.gd"
	if ResourceLoader.exists(ROLES):
		return mini(GUARD_MAX, int(load(ROLES).guard_points(s)))
	return 0

static func points(s: GameState) -> int:
	var sum := guards(s) + Story.defense_bonus(s)
	for key: String in PARTS:
		sum += int(s.defense.get(key, 0))
	return sum

static func raid_day(day: int) -> bool:
	return day >= FIRST_RAID and (day - FIRST_RAID) % EVERY == 0

static func raid_strength(day: int) -> int:
	return mini(MAX_STRENGTH, 2 + (day - FIRST_RAID) / EVERY / 2) if raid_day(day) else 0

## Upozornění dva dny předem až do večera nájezdu, jinak "".
static func warning(s: GameState) -> String:
	for ahead in NOTICE + 1:
		var day := s.day + ahead
		if s.day >= UNLOCK_DAY and raid_day(day):
			var when: String = ["Dnes v noci", "Zítra v noci", "Za 2 dny v noci"][ahead]
			var have := points(s)
			var need := raid_strength(day)
			return "%s čekej nájezd (síla %d). Obrana %d. %s" % [when, need, have, "Stačí to." if have >= need else "Postav nebo oprav zábrany u žebříku."]
	return ""

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	if s.day < UNLOCK_DAY or s.phase != "day" or s.player.deck != "":
		return out
	var pos: Vector3 = s.player.pos
	for key: String in PARTS:
		var at := spot(s, key)
		if pos.distance_to(at) > Balance.REACH:
			continue
		var part: Dictionary = PARTS[key]
		var built: bool = s.defense.has(key)
		if built and int(s.defense[key]) >= int(part.points):
			continue
		var cost: Dictionary = part.repair if built else part.cost
		var label := "%s: %s (%s)" % ["Opravit" if built else "Postavit", part.name, _cost_text(cost)]
		# priorita klesá se vzdáleností, ať E míří na nejbližší prvek
		out.append(GameAction.make("defense_" + key, label, at, func(st: GameState) -> void: Defense.work(st, key), BUILD_TIME, GameState.missing_text(s.missing(cost)), 40 - int(pos.distance_to(at) * 5.0)))
	return out

## Postaví prvek, nebo mu vrátí jeden bod. Vrací false, když to nejde.
static func work(s: GameState, key: String) -> bool:
	var part: Dictionary = PARTS[key]
	var built: bool = s.defense.has(key)
	if s.day < UNLOCK_DAY or s.phase != "day" or (built and int(s.defense[key]) >= int(part.points)):
		return false
	if not s.pay(part.repair if built else part.cost):
		return false
	s.defense[key] = int(s.defense[key]) + 1 if built else int(part.points)
	Hra.bag_changed.emit()
	Hra.toast.emit("%s: %s. Obrana %d." % [part.name, "opraveno" if built else "hotovo", points(s)])
	return true

## Ráno po dni N vyhodnotí noc N (ta, která právě skončila) a ohlásí blížící se nájezd.
static func morning(s: GameState, report: Array[String]) -> void:
	var night := s.day - 1
	if raid_day(night) and int(s.flags.get("raid_done", 0)) < night:
		s.flags["raid_done"] = night
		_raid(s, raid_strength(night), report)
	var w := warning(s)
	if w != "":
		report.append(w)

static func _raid(s: GameState, strength: int, report: Array[String]) -> void:
	var have := points(s)
	if have >= strength:
		var hit := _wear(s, 2 if strength > 4 else 1)
		report.append("Nájezd v noci obrana zastavila (obrana %d, síla %d). %s" % [have, strength, hit])
		return
	var lost := _rob(s, strength - have)
	for p in s.people:
		if not ["coming", "waiting", "left"].has(p.get("state", "here")):
			p.mood = maxf(0.0, float(p.get("mood", 50.0)) - MOOD_LOSS)
	var hit := _wear(s, 1)
	var what := "Nic cenného nenašli." if lost.is_empty() else "Zmizelo: %s." % _loss_text(lost)
	var mood := "" if s.people.is_empty() else " Nálada všech klesla o %d." % int(MOOD_LOSS)
	report.append("V noci prorazil nájezd (obrana %d, síla %d). %s%s %s Nikomu se nic nestalo." % [have, strength, what, mood, hit])

## Opotřebení: ubere body nejzachovalejšímu prvku a popíše to.
static func _wear(s: GameState, n: int) -> String:
	var best := ""
	for key: String in PARTS:
		if int(s.defense.get(key, 0)) > int(s.defense.get(best, 0)):
			best = key
	if best == "":
		return ""
	var took := mini(n, int(s.defense[best]))
	s.defense[best] = int(s.defense[best]) - took
	return "%s: ubyl %s." % [PARTS[best].name, "1 bod" if took == 1 else "%d body" % took]

## Vezme zásoby z regálů a pak z batohu; z každého druhu nejvýš polovinu.
static func _rob(s: GameState, diff: int) -> Dictionary:
	var shelves: Array[Dictionary] = []
	for f in s.items_of("shelf"):
		shelves.append(f.item.data.goods)
	var stores: Array[Dictionary] = shelves.duplicate()
	stores.append(s.bag)
	var out := {}
	for group: String in MAX_LOSS:
		var keys: Array = FOODS if group == "jidlo" else [group]
		var total := 0
		for store in stores:
			for k in keys:
				total += int(store.get(k, 0))
		var left := mini(mini(diff, int(MAX_LOSS[group])), total / 2)
		if left > 0:
			out[group] = left
		for k in keys:
			for store in stores:
				var n := mini(left, int(store.get(k, 0)))
				if n > 0:
					store[k] = int(store[k]) - n
					left -= n
	if not out.is_empty():
		Hra.bag_changed.emit()
	return out

static func _plural(n: int, one: String, few: String, many: String) -> String:
	return "%d %s" % [n, one if n == 1 else few if n < 5 else many]

static func _loss_text(lost: Dictionary) -> String:
	var parts: Array[String] = []
	if lost.has("prkna"):
		parts.append(_plural(lost.prkna, "prkno", "prkna", "prken"))
	if lost.has("klady"):
		parts.append(_plural(lost.klady, "kláda", "klády", "klád"))
	if lost.has("jidlo"):
		parts.append(_plural(lost.jidlo, "porce jídla", "porce jídla", "porcí jídla"))
	return ", ".join(parts)

static func _cost_text(cost: Dictionary) -> String:
	var parts: Array[String] = []
	for k: String in cost:
		var n := int(cost[k])
		match k:
			"klady": parts.append(_plural(n, "kláda", "klády", "klád"))
			"prkna": parts.append(_plural(n, "prkno", "prkna", "prken"))
			"hrebiky": parts.append(_plural(n, "hřebík", "hřebíky", "hřebíků"))
	return ", ".join(parts)

static func goal(s: GameState) -> Dictionary:
	if s.phase != "day" or not raid_day(s.day):
		return {}
	var need := raid_strength(s.day)
	if points(s) >= need:
		return {}
	var target := "kuly"
	for key: String in PARTS:
		if int(s.defense.get(key, 0)) < int(PARTS[key].points):
			target = key
			break
	return {"order": 80, "title": "Posil obranu", "text": "Dnes v noci přijde nájezd (síla %d, obrana %d). Postav nebo oprav zábrany u žebříku." % [need, points(s)], "at": spot(s, target)}
