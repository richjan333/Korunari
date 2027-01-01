class_name StoryVoice
## Kapitola 8 „Třetí hlas“ (kap. 18). stage: 0 ticho, 1 čísla zazněla, 2 zapsána (antény), 3 zaměřeno.

const WAIT := 2               ## dní po dohodě s Liborem
const EVERY := 3
const MOOD_LOSS := 4.0
const NEED := 3
const COST := {"soucastky": 1, "prkna": 2, "hrebiky": 2}
const TIME := 2.0
const TOMAS_BONUS := 2
const PLACES := {"hlaska": "Požární hláska", "sklad": "Sklad na kraji města", "ustav": "Výzkumný ústav", "vysilac": "Starý vysílač"}
const RIGHT := "ustav"

static func state(s: GameState) -> Dictionary:
	if not s.story.has("voice"):
		s.story["voice"] = {"stage": 0, "start": 0, "night_day": 0, "antennas": [], "wrong": [], "miss_day": 0, "tired": {}, "done_day": 0}
	return s.story.voice

static func ready(s: GameState) -> bool:
	var r := StoryRadio.state(s)
	return r.stage == 4 and s.day >= int(r.pact_day) + WAIT

## Zní v noci daného dne čísla?
static func broadcast(s: GameState, night: int) -> bool:
	var q := state(s)
	return int(q.start) > 0 and q.stage < 3 and night >= int(q.start) and (night - int(q.start)) % EVERY == 0

static func on_air(s: GameState) -> bool:
	return s.phase == "night" and broadcast(s, s.day)

static func tick(s: GameState) -> void:
	if on_air(s) and int(s.flags.get("cisla_noc", 0)) != s.day:
		s.flags["cisla_noc"] = s.day
		Hra.toast.emit("Z rádia se ozval klidný hlas: „%s.“ A znovu od začátku." % StoryTexts.NUMBERS)

static func forecast(s: GameState, day: int) -> Dictionary:
	if state(s).stage != 3:
		return {}
	return {"rain": Day.rainy_night(day), "raid": Defense.raid_day(day)}

static func signal_at(y: float) -> int:
	return 1 if y < 1.0 else 2 if y < 4.0 else 3 if y < 6.0 else 4

static func power(s: GameState) -> int:
	var n := TOMAS_BONUS if Story.here(s, "tomas") else 0
	for a: Dictionary in state(s).antennas:
		n += signal_at(a.y)
	return n

static func clues(s: GameState) -> int:
	var p := power(s)
	return 3 if p >= 8 else 2 if p >= 5 else 1

static func antenna(s: GameState, tree: String) -> Dictionary:
	for a: Dictionary in state(s).antennas:
		if a.tree == tree:
			return a
	return {}

## Kam jde upevnit anténu: {tree, deck, y, pos}. Na plošinách ke všem kmenům, ze země ke stavebním stromům (ne k dílenskému).
static func mounts(s: GameState) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for d in s.decks:
		if not d.built:
			continue
		for id: String in d.trees:
			var t := WorldMap.tree(id)
			var dir: Vector2 = (d.rect as Rect2).get_center() - t.pos
			var p: Vector2 = t.pos + (dir.normalized() if dir.length() > 0.05 else Vector2(0, 1)) * (float(t.r) + 0.4)
			out.append({"tree": id, "deck": d.id, "y": float(d.y), "pos": Vector3(p.x, d.y, p.y)})
	for t in WorldMap.trees():
		if t.build and t.id != "t0" and WorldMap.BOUNDS.grow(-0.8).has_point(t.pos):
			var p: Vector2 = t.pos + (Decks.CAMP - (t.pos as Vector2)).normalized() * (float(t.r) + 0.4)
			out.append({"tree": t.id, "deck": "", "y": 0.0, "pos": Vector3(p.x, 0, p.y)})
	return out

## Kmen, na který hráč právě dosáhne.
static func mount_here(s: GameState) -> Dictionary:
	var me := Vector2(s.player.pos.x, s.player.pos.z)
	var best := {}
	var bd := INF
	for m in mounts(s):
		var t := WorldMap.tree(m.tree)
		var d := me.distance_to(t.pos)
		if m.deck == s.player.deck and d <= float(t.r) + Balance.REACH and d < bd:
			bd = d
			best = m
	return best

static func _why_focus(s: GameState) -> String:
	if state(s).antennas.size() < NEED:
		return "Antény %d/%d. Bez tří směrů to nejde." % [state(s).antennas.size(), NEED]
	if int(state(s).miss_day) == s.day and not Story.here(s, "tomas"):
		return "Hlas se pro dnešek ztratil. Zkus to zítra."
	return ""

static func actions(s: GameState, out: Array[GameAction]) -> void:
	var q := state(s)
	if q.stage == 0 or q.stage == 3:
		return
	var radio := StoryRadio.pos(s)
	if Story.near(s, Story.home(s, "radio"), radio):
		if q.stage == 1:
			out.append(GameAction.make("story_numbers", "Zapsat čísla", radio, func(st: GameState) -> void: StoryVoice.listen(st), 1.0, "", Story.PRIORITY + 1))
		else:
			out.append(GameAction.make("story_focus", "Zaměřit třetí hlas", radio, func(st: GameState) -> void: StoryVoice.ask(st), 0.0, _why_focus(s), Story.PRIORITY + 1))
	if q.stage != 2:
		return
	var m := mount_here(s)
	if m.is_empty():
		return
	var a := antenna(s, m.tree)
	var tree: String = m.tree
	var at: Vector3 = m.pos
	if a.is_empty():
		if q.antennas.size() < NEED:
			out.append(GameAction.make("story_antenna", "Upevnit anténu (1 součástka, 2 prkna, 2 hřebíky)", at, func(st: GameState) -> void: StoryVoice.mount(st, tree), TIME, Survival.lack(s, COST), Story.PRIORITY - 5, "build"))
	elif float(m.y) > float(a.y) + 0.6:
		out.append(GameAction.make("story_raise", "Přendat anténu výš", at, func(st: GameState) -> void: StoryVoice.raise(st, tree), TIME, "", Story.PRIORITY - 5, "build"))
	elif absf(float(m.y) - float(a.y)) < 0.6:
		out.append(GameAction.make("story_unmount", "Sundat anténu", at, func(st: GameState) -> void: StoryVoice.unmount(st, tree), TIME, "", 5, "build"))

static func listen(s: GameState) -> void:
	var q := state(s)
	if q.stage != 1:
		return
	q.stage = 2
	Story.screen("cisla_lenka" if Story.here(s, "lenka") else "cisla")

static func mount(s: GameState, tree: String) -> void:
	var q := state(s)
	var m := mount_here(s)
	if q.stage != 2 or m.is_empty() or m.tree != tree or not antenna(s, tree).is_empty() or q.antennas.size() >= NEED or not s.pay(COST):
		return
	q.antennas.append({"tree": tree, "y": m.y, "deck": m.deck, "pos": m.pos})
	Story.changed()
	Hra.toast.emit("Anténa drží. %d/%d." % [q.antennas.size(), NEED])

static func raise(s: GameState, tree: String) -> void:
	var a := antenna(s, tree)
	var m := mount_here(s)
	if state(s).stage != 2 or a.is_empty() or m.is_empty() or m.tree != tree or float(m.y) <= float(a.y):
		return
	a.merge({"y": m.y, "deck": m.deck, "pos": m.pos}, true)
	Story.changed()
	Hra.toast.emit("Odsud slyší líp.")

static func unmount(s: GameState, tree: String) -> void:
	var a := antenna(s, tree)
	if state(s).stage != 2 or a.is_empty():
		return
	state(s).antennas.erase(a)
	for k: String in COST:
		s.add(k, COST[k])
	Story.changed()

static func ask(s: GameState) -> void:
	if state(s).stage != 2 or _why_focus(s) != "":
		return
	var options: Array = []
	for id: String in PLACES:
		var tried: bool = state(s).wrong.has(id)
		options.append([PLACES[id], func() -> void: StoryVoice.choose(s, id), "Tam už jsme poslouchali." if tried else ""])
	options.append(["Ještě ne.", func() -> void: pass])
	Story.say("Rádio", StoryTexts.clue_text(clues(s), Story.here(s, "tomas")), options)

static func choose(s: GameState, id: String) -> void:
	var q := state(s)
	if q.stage != 2 or _why_focus(s) != "" or q.wrong.has(id) or not PLACES.has(id):
		return
	if id != RIGHT:
		q.wrong.append(id)
		q.miss_day = s.day
		Story.say("Rádio", StoryTexts.MISS[id], [["Zkusíme to jinak.", func() -> void: pass]])
		return
	q.stage = 3
	q.done_day = s.day
	q.wrong = []
	Story.changed()
	Story.screen("treti_hlas_lenka" if Story.here(s, "lenka") else "treti_hlas")

## Nálada klesne jen do dalšího rána; vrátí se přesně to, co ubylo.
static func _rest(s: GameState) -> void:
	var tired: Dictionary = state(s).tired
	for id: String in tired:
		Story.mood(s, [id], tired[id])
	tired.clear()

static func morning(s: GameState, report: Array[String]) -> void:
	var q := state(s)
	if int(q.night_day) == s.day or (int(q.start) == 0 and not ready(s)):
		return
	q.night_day = s.day
	_rest(s)
	if int(q.start) == 0:
		q.start = s.day
	elif q.stage == 3:
		if Day.rainy_night(s.day + 1):
			report.append("Rádio hlásí: zítra v noci bude pršet.")
		if Defense.raid_day(s.day + 2):
			report.append("Rádio hlásí: pozítří v noci přijde nájezd (síla %d)." % Defense.raid_strength(s.day + 2))
	elif broadcast(s, s.day - 1):
		for p in Story.present(s):
			var n := minf(MOOD_LOSS, float(p.get("mood", 50.0)))
			Story.mood(s, [p.id], -n)
			q.tired[p.id] = n
		q.stage = maxi(q.stage, 1)
		report.append("Rádio v noci hodinu opakovalo: %s. Nikdo pořádně nespal." % StoryTexts.NUMBERS)

static func goal(s: GameState) -> Dictionary:
	var q := state(s)
	var title := "Třetí hlas"
	if q.stage == 1:
		return Story.make_goal(123, title, "Zapiš si u rádia čísla.", StoryRadio.pos(s))
	if q.stage != 2:
		return {}
	if q.antennas.size() < NEED:
		var at := StoryRadio.pos(s)
		for m in mounts(s):
			if antenna(s, m.tree).is_empty() and (at.y > 0.0 and m.deck != "" or m.deck == ""):
				at = m.pos
				break
		return Story.make_goal(123, title, ("Antény na třech stromech (%d/%d). Čím výš, tím líp. " % [q.antennas.size(), NEED] + Survival.lack(s, COST)).strip_edges(), at)
	if _why_focus(s) != "":
		return {}
	return Story.make_goal(123, title, "Zaměř u rádia, odkud hlas mluví.", StoryRadio.pos(s))

static func props(s: GameState, out: Array[Dictionary]) -> void:
	for a: Dictionary in state(s).antennas:
		out.append(Story.prop("antena", a.pos, a.deck, true))
