class_name StoryRadio
## Rádio a kapitola 7 „Pětka z autobusu“ (kap. 18).
## stage: 0 nic, 1 rádio stojí, 2 Libor se ozval, 3 balík leží u cesty, 4 domluveno (pact "tools" | "food").

const COST := {"soucastky": 3, "prkna": 2, "kabel": 5}
const RADIO_NEAR := Vector2(-3.2, -1.1)
const DROP := Vector3(-14.6, 0, 25.2)
const PARCEL_FOOD := 6
const PARCEL_KEYS: Array[String] = ["brambory", "pecene", "korinky", "maso", "konzervy"]
const GIFT_EVERY := 3
const PACTS := {
	"tools": {"label": "Nářadí: dáš 10 prken", "cost": {"prkna": 10}, "gift": {"soucastky": 2, "hrebiky": 3}},
	"food": {"label": "Jídlo: dáš 4 brambory", "cost": {"brambory": 4}, "gift": {"konzervy": 2, "osivo": 1}}}

static func state(s: GameState) -> Dictionary:
	if not s.story.has("radio"):
		s.story["radio"] = {"stage": 0, "parcel_day": 0, "pact": "", "pact_day": 0, "gift_day": 0, "pending": false}
	return s.story.radio

static func open(s: GameState) -> bool:
	return StoryBeacon.done(s)

static func pos(s: GameState) -> Vector3:
	return state(s).pos if state(s).has("pos") else Story.spot(s, RADIO_NEAR)

static func built(s: GameState) -> bool:
	return int(state(s).stage) >= 1

static func food_count(s: GameState) -> int:
	var n := 0
	for k in PARCEL_KEYS:
		n += s.count(k)
	return n

static func _why_parcel(s: GameState) -> String:
	var parts: Array[String] = []
	if food_count(s) < PARCEL_FOOD:
		parts.append("jídlo %d/%d" % [food_count(s), PARCEL_FOOD])
	if s.count("plachty") < 1:
		parts.append("plachta")
	return "" if parts.is_empty() else "Chybí " + ", ".join(parts)

static func actions(s: GameState, out: Array[GameAction]) -> void:
	var q := state(s)
	if not open(s):
		return
	if Story.near(s, "", DROP):
		if q.stage == 2:
			out.append(GameAction.make("story_parcel", "Nechat balík (6 jídel, 1 plachta)", DROP, func(st: GameState) -> void: StoryRadio.leave_parcel(st), 2.0, _why_parcel(s), Story.PRIORITY, "gather"))
		elif q.pending:
			out.append(GameAction.make("story_gift", "Vzít balík od sousedů", DROP, func(st: GameState) -> void: StoryRadio.collect(st), 1.0, "", Story.PRIORITY, "gather"))
	var at := pos(s)
	if not (Story.at_site(s, at) if q.stage == 0 else Story.near(s, Story.home(s, "radio"), at)):
		return
	if q.stage == 0:
		out.append(GameAction.make("story_radio", "Postavit rádio (3 součástky, 2 prkna, 5 m kabelu)", at, func(st: GameState) -> void: StoryRadio.build(st), 2.4, Survival.lack(s, COST) if Story.has_room(s) else Story.NO_ROOM, Story.PRIORITY, "build"))
	elif q.stage == 1 or (q.stage == 3 and s.day > int(q.parcel_day)):
		out.append(GameAction.make("story_call", "Zavolat Liborovi", at, func(st: GameState) -> void: StoryRadio.call_libor(st), 0.0, "", Story.PRIORITY))

static func build(s: GameState) -> void:
	var q := state(s)
	var at := pos(s)
	if not open(s) or q.stage != 0 or not Story.has_room(s) or not s.pay(COST):
		return
	q["deck"] = Story.home(s)
	q["pos"] = at
	q.stage = 1
	Story.changed()
	Hra.toast.emit("Rádio praská, ale žije. Zavolej tomu, kdo se podepsal „L.“")

static func call_libor(s: GameState) -> void:
	var q := state(s)
	if q.stage == 1:
		q.stage = 2
		var kaja := Story.here(s, "kaja")
		Story.say("Libor", StoryTexts.call_text(kaja), [["Dáme balík k cestě.", func() -> void: pass]])
		if kaja:
			Hra.bubble.emit("kaja", "To je pan řidič. Říkal, že se vrátí.")
	elif q.stage == 3 and s.day > int(q.parcel_day):
		var options: Array = []
		for id: String in PACTS:
			options.append([PACTS[id].label, func() -> void: StoryRadio.agree(s, id), Survival.lack(s, PACTS[id].cost)])
		options.append(["Ještě si to rozmyslím.", func() -> void: pass])
		Story.say("Libor", StoryTexts.PACT_ASK, options)

static func leave_parcel(s: GameState) -> void:
	var q := state(s)
	if q.stage != 2 or _why_parcel(s) != "":
		return
	var left := PARCEL_FOOD
	for k in PARCEL_KEYS:
		var n := mini(left, s.count(k))
		s.add(k, -n)
		left -= n
	s.add("plachty", -1)
	q.stage = 3
	q.parcel_day = s.day
	Story.changed()
	Hra.toast.emit("Balík leží u cesty pod plachtou. Ráno tam nebude.")

static func agree(s: GameState, id: String) -> void:
	var q := state(s)
	if q.stage != 3 or s.day <= int(q.parcel_day) or not s.pay(PACTS[id].cost):
		return
	q.stage = 4
	q.pact = id
	q.pact_day = s.day
	q.gift_day = s.day
	Story.changed()
	Story.screen("libor_kaja" if Story.here(s, "kaja") else "libor")

static func collect(s: GameState) -> void:
	var q := state(s)
	if not q.pending:
		return
	var gift: Dictionary = PACTS[q.pact].gift
	var parts: Array[String] = []
	for k: String in gift:
		s.add(k, gift[k])
		parts.append(Survival.amount(k, gift[k]))
	q.pending = false
	q.gift_day = s.day
	Story.changed()
	Hra.toast.emit("Od sousedů: %s." % ", ".join(parts))

static func morning(s: GameState, report: Array[String]) -> void:
	var q := state(s)
	if q.stage == 3 and int(q.parcel_day) == s.day - 1:
		report.append("Balík zmizel. Místo něj leží pět oblázků v řadě. Zavolej Liborovi.")
	elif q.stage == 4 and not q.pending and s.day >= int(q.gift_day) + GIFT_EVERY:
		q.pending = true
		report.append("Sousedé z autobusu nechali u cesty balík.")

static func goal(s: GameState) -> Dictionary:
	var q := state(s)
	if not open(s):
		return {}
	var title := "Pětka z autobusu"
	match int(q.stage):
		0: return Story.make_goal(122, title, ("Postav na dílně rádio. " + (Survival.lack(s, COST) if Story.has_room(s) else Story.NO_ROOM)).strip_edges(), pos(s))
		1: return Story.make_goal(122, title, "Zavolej tomu, kdo se podepsal „L.“", pos(s))
		2: return Story.make_goal(122, title, ("Dones k cestě 6 jídel a plachtu. " + _why_parcel(s)).strip_edges(), DROP)
		3:
			if s.day > int(q.parcel_day):
				return Story.make_goal(122, title, "Domluv se s Liborem u rádia.", pos(s))
	if q.pending:
		return Story.make_goal(125, "Dar od sousedů", "U cesty leží balík.", DROP)
	return {}

static func props(s: GameState, out: Array[Dictionary]) -> void:
	var q := state(s)
	if built(s):
		out.append(Story.prop("radio", pos(s), Story.home(s, "radio"), StoryVoice.on_air(s)))
	if (q.stage == 3 and s.day == int(q.parcel_day)) or q.pending:
		out.append(Story.prop("balik", DROP, ""))
