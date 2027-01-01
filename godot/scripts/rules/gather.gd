class_name Gather
## Hromady klád, místa ve světě, výpravy a lesní nálezy (kap. 2, 5), zbylé cíle (kap. 19).

const PILE_FULL := 6
const PILE_TIME := 1.1
const PILE_REACH := 0.9
const RAT_BLOCK := 1.5
const SEARCH_FOOD := 6.0
const SEARCH_KEEP := 20.0
const EMERGENCY_FOOD_BELOW := 50.0
const EMERGENCY_FOOD := 45.0
const BERRY_FOOD := 10.0
const PICK_TIME := 0.8
const SEARCH_TIME := 2.0
const JUNK_PER_DAY := 2
const JUNK_SPOTS: Array[Vector2] = [Vector2(4.5, -6), Vector2(9.5, 1.5), Vector2(-9, 4), Vector2(-5, 9.5), Vector2(2.5, 10.5), Vector2(-12, -3), Vector2(7.5, 13),
	Vector2(-3, -10.5), Vector2(12.5, 6), Vector2(-14, 10), Vector2(0, 15.5), Vector2(10.5, -8), Vector2(-8, -8.5), Vector2(15, -2)]
## Místa: jméno → {label, at (klíč WorldMap.SITES), day, every (dny obnovy, 0 = jednou), cost (sytost), keep (musí zbýt), needs (příznak)}
const SITES := {
	"kameny": {"label": "Sebrat kameny", "day": 2, "every": 0},
	"plachta": {"label": "Sebrat plachtu", "day": 2, "every": 0},
	"taboriste": {"label": "Prohledat tábořiště", "day": 3, "every": 0},
	"hlina": {"label": "Nabrat hlínu", "day": 3, "every": 0},
	"potok_konzerva": {"label": "Vytáhnout naplavenou konzervu", "at": "potok", "day": 3, "every": 1},
	"potok_korinky": {"label": "Vykopat kořínky a sníst je", "at": "potok", "day": 3, "every": 1},
	"potok_osivo": {"label": "Najít náhradní osivo", "at": "potok", "day": 3, "every": 1},
	"potok_voda": {"label": "Nabrat vodu", "at": "potok", "day": 3, "every": -1},
	"sud": {"label": "Vzít sud a vědro", "at": "potok", "day": 4, "every": 0},
	"dynamo": {"label": "Vymontovat alternátor a vzít kabel", "at": "dodavka", "day": 4, "every": 0},
	"dodavka": {"label": "Rozebrat dodávku", "day": 2, "every": 0, "needs": "kolo"},
	"kulna": {"label": "Prohledat kůlnu", "day": 5, "every": 0},
	"plot": {"label": "Prohledat rezavý plot", "day": 3, "every": 1, "cost": 6, "keep": 20},
	"vozik": {"label": "Prohledat vrak vozíku", "day": 5, "every": 1, "cost": 6, "keep": 20, "needs": "kulna"},
	"pristresek": {"label": "Prohledat zřícený přístřešek", "day": 5, "every": 1, "cost": 6, "keep": 20, "needs": "kulna"},
	"boruvky": {"label": "Natrhat borůvky", "day": 3, "every": 2},
	"posed": {"label": "Prohledat posed", "day": 3, "every": 3, "cost": 6},
	"koryto": {"label": "Prohledat koryto", "day": 3, "every": 3, "cost": 6},
	"autobus": {"label": "Prohledat autobus", "day": 3, "every": 4, "cost": 8}}

static func tick(s: GameState, dt: float) -> void:
	if s.phase == "sleep":
		return
	var i := pile_near(s)
	if i < 0 or s.piles[i] <= 0 or rat_near(s):
		s.flags.erase("drevo_t")
		return
	var t := float(s.flags.get("drevo_t", 0.0)) + dt
	while t >= PILE_TIME - 1e-6 and s.piles[i] > 0:
		t -= PILE_TIME
		s.piles[i] -= 1
		s.add("klady", 1)
		Hra.bag_changed.emit()
	s.flags["drevo_t"] = t

static func _flat(p: Vector3) -> Vector2:
	return Vector2(p.x, p.z)

static func pile_near(s: GameState) -> int:
	if not (s.player.deck as String).is_empty():
		return -1
	for i in WorldMap.LOG_PILES.size():
		if _flat(s.player.pos).distance_to(WorldMap.LOG_PILES[i]) <= PILE_REACH:
			return i
	return -1

static func rat_near(s: GameState) -> bool:
	for t in s.threats:
		if t.get("kind", "") == "rat" and t.get("hp", 1) > 0 and _flat(t.pos).distance_to(_flat(s.player.pos)) < RAT_BLOCK:
			return true
	return false

## Nejbližší neprázdná hromada (pro ukazatel).
static func pile_pos(s: GameState) -> Vector3:
	var best := WorldMap.LOG_PILES[0]
	var bd := INF
	for i in WorldMap.LOG_PILES.size():
		var d := _flat(s.player.pos).distance_to(WorldMap.LOG_PILES[i])
		if s.piles[i] > 0 and d < bd:
			bd = d
			best = WorldMap.LOG_PILES[i]
	return Vector3(best.x, 0, best.y)

## Dnešní dvě místa s haraburdím (včetně už sebraných), stejná pro celý den.
static func _junk_today(s: GameState) -> Array[Vector2]:
	var out: Array[Vector2] = []
	if s.day < 3:
		return out
	var rng := RandomNumberGenerator.new()
	rng.seed = 7919 * s.day + 131
	var pool := JUNK_SPOTS.duplicate()
	while out.size() < JUNK_PER_DAY and not pool.is_empty():
		var p: Vector2 = pool.pop_at(rng.randi_range(0, pool.size() - 1))
		if Nav.can_stand(s, "", p):
			out.append(p)
	return out

## Dnešní nesebrané hromádky haraburdí.
static func junk_spots(s: GameState) -> Array[Vector2]:
	var out: Array[Vector2] = []
	var all := _junk_today(s)
	for i in all.size():
		if int(s.taken.get("junk:%d" % i, -1)) != s.day:
			out.append(all[i])
	return out

static func junk_amount(day: int, i: int) -> int:
	return 1 + (1 if (day + i) % 3 == 0 else 0)

static func site_pos(s: GameState, site: String) -> Vector3:
	var p := Vector2.ZERO
	if site.begins_with("junk:"):
		var all := _junk_today(s)
		var i := int(site.get_slice(":", 1))
		if i < all.size():
			p = all[i]
	else:
		p = WorldMap.SITES[SITES[site].get("at", site)]
	return Vector3(p.x, 0, p.y)

## {visible: místo je v nabídce světa, full: je tam co brát, ok: jde to teď, reason}
static func available(s: GameState, site: String) -> Dictionary:
	var out := {"visible": false, "full": false, "ok": false, "reason": ""}
	if site.begins_with("junk:"):
		var i := int(site.get_slice(":", 1))
		if i < _junk_today(s).size() and int(s.taken.get(site, -1)) != s.day:
			out.merge({"visible": true, "full": true, "ok": true}, true)
		return out
	var def: Dictionary = SITES[site]
	if s.day < def.day or (def.has("needs") and not s.flags.get(def.needs, false)):
		out.reason = "Zatím to nejde."
		return out
	var every: int = def.every
	if every == 0 and s.taken.has(site):
		out.reason = "Už je prázdno."
		return out
	out.visible = true
	if every > 0 and s.taken.has(site):
		var left: int = int(s.taken[site]) + every - s.day
		if left > 0:
			out.reason = "Dnes už tu nic není." if every == 1 else "Obnoví se %s." % ("zítra" if left == 1 else "za %d dny" % left)
			return out
	out.full = true
	out.reason = _blocked(s, site, def)
	out.ok = out.reason == ""
	return out

static func _blocked(s: GameState, site: String, def: Dictionary) -> String:
	var no_food := true
	for k: String in Balance.FOOD:
		no_food = no_food and Survival.total(s, k) == 0
	match site:
		"potok_korinky":
			if s.player.food >= EMERGENCY_FOOD_BELOW:
				return "Tak velký hlad nemáš."
			if not no_food:
				return "Jídlo ještě máš."
		"potok_osivo":
			if Survival.total(s, "osivo") > 0 or Survival.total(s, "brambory") > 0:
				return "Osivo nebo bramboru ještě máš."
		"potok_voda":
			if s.count("vedro") < 1:
				return "Chybí vědro."
			if s.count("voda") >= 1:
				return "Vědro je plné."
	var cost: float = def.get("cost", 0)
	var keep: float = def.get("keep", 1)
	if cost > 0 and s.player.food - cost < keep:
		return "Na to máš moc velký hlad."
	return ""

## Kořist místa v den s.day.
static func loot(s: GameState, site: String) -> Dictionary:
	if site.begins_with("junk:"):
		return {"srot": junk_amount(s.day, int(site.get_slice(":", 1)))}
	var d := s.day
	match site:
		"kameny": return {"kameny": 1}
		"plachta": return {"plachty": 1}
		"taboriste": return {"konzervy": 3}
		"hlina": return {"hlina": 1}
		"potok_konzerva": return {"konzervy": 1}
		"potok_osivo": return {"osivo": 1}
		"potok_voda": return {"voda": 1}
		"sud": return {"sud": 1, "vedro": 1}
		"dynamo": return {"dynamo": 1, "kabel": 30}
		"dodavka": return {"soucastky": 8}
		"kulna": return {"osivo": 4, "hrebiky": 12, "plachty": 2}
		"plot": return {"hrebiky": 2 + d % 2, "plachty": 1, "srot": 1}
		"vozik":
			var v := {"hrebiky": 3 + d % 2, "srot": 1}
			if d % 4 == 0:
				v["soucastky"] = 1
			return v
		"pristresek":
			var p := {"hrebiky": 3 + d % 2, "srot": 2}
			if d % 5 == 2:
				p["soucastky"] = 1
			if d % 6 == 0:
				p["plachty"] = 1
			return p
		"posed": return {"klady": 2, "hrebiky": 2}
		"koryto": return {"hrebiky": 3, "soucastky": 1, "srot": 2}
		"autobus": return {"soucastky": 1, "konzervy": 1}
	return {}

## Sebere místo; sama ověří, že to jde.
static func collect(s: GameState, site: String) -> bool:
	if not available(s, site).ok:
		return false
	var got := loot(s, site)
	for k: String in got:
		s.add(k, got[k])
	var def: Dictionary = SITES.get(site, {})
	s.player.food -= float(def.get("cost", 0))
	if site == "potok_korinky":
		s.player.food = minf(100.0, float(s.player.food) + EMERGENCY_FOOD)
	elif site == "boruvky":
		s.player.food = minf(100.0, float(s.player.food) + BERRY_FOOD)
	if def.get("every", 1) >= 0:
		s.taken[site] = s.day
	if def.get("every", 1) == 0:
		s.flags[site] = true
	var parts: Array[String] = []
	for k: String in got:
		parts.append(Survival.amount(k, got[k]))
	if not parts.is_empty():
		Hra.toast.emit("Máš: %s." % ", ".join(parts))
	Hra.bag_changed.emit()
	return true

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	if s.phase == "sleep" or not (s.player.deck as String).is_empty():
		return out
	var me := _flat(s.player.pos)
	var ids: Array = SITES.keys()
	for i in _junk_today(s).size():
		ids.append("junk:%d" % i)
	for site: String in ids:
		var at := site_pos(s, site)
		var far := me.distance_to(_flat(at)) if site.begins_with("junk:") else WorldMap.site_distance(SITES[site].get("at", site), me)
		if far > Balance.REACH:
			continue
		var a := available(s, site)
		if not a.visible:
			continue
		# u potoka jen to, co dává smysl; ostatní místa ukazují i důvod
		if site.begins_with("potok_") and not a.ok and not (site == "potok_voda" and s.count("vedro") > 0):
			continue
		var def: Dictionary = SITES.get(site, {})
		var label: String = def.get("label", "Sebrat pohozený šrot")
		var time := SEARCH_TIME if def.get("cost", 0) > 0 or site == "kulna" or site == "taboriste" else PICK_TIME
		out.append(GameAction.make("site:" + site, label, at, func(st: GameState) -> void: Gather.collect(st, site), time, a.reason, 35 if a.ok else 12, "gather"))
	return out

static func goal(s: GameState) -> Dictionary:
	# položka 4: nouzové osivo
	if available(s, "potok_osivo").ok:
		return {"order": 40, "title": "Osivo", "text": "Najdi u potoka náhradní osivo.", "at": site_pos(s, "potok_osivo")}
	# položka 9: konzervy a hlína (záhonek a dál řeší Garden)
	if available(s, "taboriste").ok:
		return {"order": 91, "title": "Jídlo", "text": "Dojdi pro konzervy na tábořiště.", "at": site_pos(s, "taboriste")}
	if available(s, "hlina").ok and s.items_of("planter").is_empty():
		return {"order": 92, "title": "Záhonek", "text": "Nabrat hlínu na záhonek.", "at": site_pos(s, "hlina")}
	# položka 11 (vodní kolo patří elektřině)
	if available(s, "kulna").ok:
		return {"order": 111, "title": "Výprava", "text": "Prohledej kůlnu.", "at": site_pos(s, "kulna")}
	if available(s, "dynamo").ok:
		return {"order": 112, "title": "Elektřina", "text": "V dodávce za potokem je alternátor. Vymontuj ho.", "at": site_pos(s, "dynamo")}
	if available(s, "dodavka").ok:
		return {"order": 114, "title": "Součástky", "text": "Rozeber dodávku.", "at": site_pos(s, "dodavka")}
	return {"order": 130, "title": "Osada", "text": "Rozšiř osadu.", "at": Day.deck_center(s.deck("p1"))}
