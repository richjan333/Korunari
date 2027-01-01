class_name StoryBeacon
## Finále „Světlo pro ostatní“ a navazující „Přístav v korunách“ (kap. 17).
## stage: 0 nic, 1 plán majáku, 2 stožár, 3 reflektor, 4 po dvou klidných ránech (lze rozsvítit).

const UNLOCK_DAY := 6
const CALM_MORNINGS := 2
const MIN_FOOD := 50.0
const CHARGE := 90.0
const MAST_COST := {"prkna": 8, "klady": 4, "hrebiky": 6}
const REFLECTOR_COST := {"soucastky": 2, "plachty": 1}
const MAST_NEAR := Vector2(-0.8, -3.0)
const HAVEN_PEOPLE := 6
const HAVEN_LAMPS := 3
const HAVEN_CALM := 3
const FAR := Vector3(70, 9, 8)       ## světlo Liborových na východě

static func state(s: GameState) -> Dictionary:
	if not s.story.has("beacon"):
		s.story["beacon"] = {"stage": 0, "calm": 0, "calm_day": 0, "lit_day": 0, "done_day": 0, "haven_calm": 0, "haven_day": 0, "haven_done": 0}
	return s.story.beacon

static func done(s: GameState) -> bool:
	return int(state(s).done_day) > 0

static func unlocked(s: GameState) -> bool:
	return s.day >= UNLOCK_DAY and bool(s.flags.get("kolo", false)) and bool(s.flags.get("kulna", false))

static func mast_pos(s: GameState) -> Vector3:
	return state(s).pos if state(s).has("pos") else Story.spot(s, MAST_NEAR)

## Lampy, které teď svítí.
static func lit_lamps(s: GameState) -> int:
	var n := 0
	for e in s.items_of("lamp"):
		if float(s.flags.get("lamp:" + e.item.id, 0.0)) > 0.0:
			n += 1
	return n

## Baterie zapojené kabelem.
static func batteries(s: GameState) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for e in s.items_of("battery"):
		for w in s.wires:
			if w.a == e.item.id or w.b == e.item.id:
				out.append(e.item.data)
				break
	return out

static func charge(s: GameState) -> float:
	var sum := 0.0
	for b in batteries(s):
		sum += float(b.get("charge", 0.0))
	return sum

static func _why_reflector(s: GameState) -> String:
	if lit_lamps(s) == 0:
		return "Nejdřív zapoj lampu, ať svítí."
	if batteries(s).is_empty():
		return "Připoj kabelem baterii."
	return Survival.lack(s, REFLECTOR_COST)

static func _why_light(s: GameState) -> String:
	if int(state(s).lit_day) > 0:
		return "Světlo už svítí. Počkej do rána."
	if batteries(s).is_empty():
		return "Připoj kabelem baterii."
	if charge(s) < CHARGE - 0.001:
		return "V bateriích je %d z %d. Nech je nabít." % [floori(charge(s)), int(CHARGE)]
	if lit_lamps(s) == 0:
		return "Žádná lampa nesvítí."
	return ""

static func actions(s: GameState, out: Array[GameAction]) -> void:
	var q := state(s)
	if done(s) or not unlocked(s):
		return
	if q.stage == 0:
		var shed := Story.ground(WorldMap.SITES.kulna)
		if s.player.deck == "" and WorldMap.site_distance("kulna", Vector2(s.player.pos.x, s.player.pos.z)) <= Balance.REACH:
			out.append(GameAction.make("story_plan", "Vzít plán majáku", shed, func(st: GameState) -> void: StoryBeacon.take_plan(st), 1.0, "", Story.PRIORITY))
		return
	var at := mast_pos(s)
	if not (Story.at_site(s, at) if q.stage == 1 else Story.near(s, Story.home(s, "beacon"), at)):
		return
	match int(q.stage):
		1:
			out.append(GameAction.make("story_mast", "Postavit stožár (8 prken, 4 klády, 6 hřebíků)", at, func(st: GameState) -> void: StoryBeacon.build_mast(st), 3.0, Survival.lack(s, MAST_COST) if Story.has_room(s) else Story.NO_ROOM, Story.PRIORITY, "build"))
		2:
			out.append(GameAction.make("story_reflector", "Přidat reflektor (2 součástky, 1 plachta)", at, func(st: GameState) -> void: StoryBeacon.build_reflector(st), 2.4, _why_reflector(s), Story.PRIORITY, "build"))
		4:
			out.append(GameAction.make("story_light", "Rozsvítit maják", at, func(st: GameState) -> void: StoryBeacon.light(st), 2.0, _why_light(s), Story.PRIORITY))

static func take_plan(s: GameState) -> void:
	var q := state(s)
	if q.stage != 0 or not unlocked(s):
		return
	q.stage = 1
	Hra.bubble.emit("player", "Nákres majáku. Někdo chtěl, aby ho bylo vidět.")

static func build_mast(s: GameState) -> void:
	var q := state(s)
	var at := mast_pos(s)
	if q.stage != 1 or not Story.has_room(s) or not s.pay(MAST_COST):
		return
	q["deck"] = Story.home(s)
	q["pos"] = at
	q.stage = 2
	Story.changed()
	Hra.toast.emit("Stožár stojí. Chybí mu reflektor.")

static func build_reflector(s: GameState) -> void:
	var q := state(s)
	if q.stage != 2 or _why_reflector(s) != "":
		return
	s.pay(REFLECTOR_COST)
	q.stage = 3
	Story.changed()
	Hra.toast.emit("Reflektor drží. Ještě dvě klidná rána, ať je komu svítit.")

static func light(s: GameState) -> void:
	var q := state(s)
	if q.stage != 4 or done(s) or _why_light(s) != "":
		return
	var left := CHARGE
	for b in batteries(s):
		var take := minf(left, float(b.get("charge", 0.0)))
		b["charge"] = float(b.get("charge", 0.0)) - take
		left -= take
	q.lit_day = s.day
	Hra.toast.emit("Světlo míří na východ. Teď všechny nakrm a vyspi se.")

static func morning(s: GameState, report: Array[String]) -> void:
	var q := state(s)
	if done(s):
		_haven_morning(s, report)
	elif q.stage == 3:
		_calm_morning(s, report)
	elif int(q.lit_day) > 0 and int(q.lit_day) < s.day:
		var day: int = q.lit_day
		q.lit_day = 0
		if not Story.all_ate(s, s.day - 1) or int(day) != s.day - 1:
			report.append("Východ zůstal tmavý. Někdo šel spát hladový. Zkus to znovu.")
			return
		q.done_day = s.day
		report.append("Na východě třikrát bliklo světlo: „Viděli jsme vás. Je nás pět. — L.“")
		Story.screen("svetlo")

static func _calm_morning(s: GameState, report: Array[String]) -> void:
	var q := state(s)
	if int(q.calm_day) == s.day:
		return
	if int(q.calm_day) != s.day - 1:
		q.calm = 0
	q.calm_day = s.day
	var hungry := Story.unfed(s, s.day - 1)
	if not hungry.is_empty() or float(s.player.food) < MIN_FOOD:
		q.calm = 0
		var why: Array[String] = []
		if not hungry.is_empty():
			why.append("včera nejedli: " + ", ".join(hungry))
		if float(s.player.food) < MIN_FOOD:
			why.append("máš hlad")
		report.append("Ráno nebylo klidné (%s)." % "; ".join(why))
		return
	q.calm = int(q.calm) + 1
	if q.calm < CALM_MORNINGS:
		report.append("Klidné ráno. Ještě jedno a můžete svítit.")
	else:
		q.stage = 4
		report.append("Druhé klidné ráno. Dobij baterie a rozsviť maják.")

static func haven_people(s: GameState) -> int:
	return 1 + Story.present(s).size()

static func _haven_morning(s: GameState, report: Array[String]) -> void:
	var q := state(s)
	# přístav se počítá až od rána po prvním epilogu
	if int(q.haven_done) > 0 or int(q.haven_day) == s.day or s.day <= int(q.done_day):
		return
	if int(q.haven_day) != s.day - 1:
		q.haven_calm = 0
	q.haven_day = s.day
	if haven_people(s) < HAVEN_PEOPLE or lit_lamps(s) < HAVEN_LAMPS:
		q.haven_calm = 0
		return
	if not Story.all_ate(s, s.day - 1) or float(s.player.food) < MIN_FOOD:
		if q.haven_calm > 0:
			report.append("Někdo vstával hladový. Klidná rána se počítají znovu.")
		q.haven_calm = 0
		return
	q.haven_calm = int(q.haven_calm) + 1
	if q.haven_calm < HAVEN_CALM:
		report.append("Klidné ráno v korunách: %d/%d." % [q.haven_calm, HAVEN_CALM])
		return
	q.haven_done = s.day
	report.append("Třetí klidné ráno. Tohle už není úkryt, ale domov.")
	Story.screen("pristav")

static func goal(s: GameState) -> Dictionary:
	var q := state(s)
	var shop := Day.deck_center(s.deck(Story.DECK))
	if done(s):
		if int(q.haven_done) > 0:
			return {}
		var text := "Lidé %d/%d, svítící lampy %d/%d, klidná rána %d/%d." % [haven_people(s), HAVEN_PEOPLE, lit_lamps(s), HAVEN_LAMPS, q.haven_calm, HAVEN_CALM]
		return Story.make_goal(126, "Přístav v korunách", text, shop)
	if not unlocked(s):
		return {}
	if q.stage == 0:
		return Story.make_goal(120, "Světlo pro ostatní", "V kůlně zůstal plán majáku.", Story.ground(WorldMap.SITES.kulna))
	var text := ""
	match int(q.stage):
		1: text = "Postav na plošině stožár. " + (Survival.lack(s, MAST_COST) if Story.has_room(s) else Story.NO_ROOM)
		2: text = "Přidej reflektor. " + _why_reflector(s)
		3: text = "Dvě klidná rána (%d/%d): všichni najedení, ty aspoň napůl." % [q.calm, CALM_MORNINGS]
		4: text = "Maják svítí. Nakrm lidi a jdi spát." if int(q.lit_day) > 0 else "Rozsviť maják. " + _why_light(s)
	return Story.make_goal(120, "Světlo pro ostatní", text.strip_edges(), mast_pos(s))

static func props(s: GameState, out: Array[Dictionary]) -> void:
	var q := state(s)
	var on := done(s) or int(q.lit_day) > 0
	if q.stage >= 2:
		out.append(Story.prop("stozar", mast_pos(s), Story.home(s, "beacon"), on))
	if q.stage >= 3:
		out.append(Story.prop("reflektor", mast_pos(s) + Vector3(0, 2.6, 0), Story.home(s, "beacon"), on))
	if done(s):
		out.append(Story.prop("svetlo_v_dalce", FAR, "", not s.is_day()))
