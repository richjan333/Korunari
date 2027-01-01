class_name StoryDepot
## Kapitola 9 „Ticho ve skladu“ (kap. 18): horečka, výprava dialogem, tajemství, ošetřovna, nastydnutí. Nikdo neumírá.
## stage: 0 nic, 1 horečka (výprava), 2 léky doma, 3 vyléčeno (staví se ošetřovna), 4 ošetřovna stojí.
## trip: {} nebo {gear: "food"|"light"|"bag", step: "gate"|"hall"|"past"}.

const WAIT := 2                 ## dní po zaměření třetího hlasu
const ROAD := Vector3(14.2, 0, -2.6)
const LEAVE_BY := 0.45
const TRIP := 0.3
const DETOUR := 0.08
const HUNGER := 25.0
const HUNGER_FED := 10.0
const KEEP := 20.0              ## sytost, která musí po cestě zbýt
const SQUEEZE := 15.0
const SQUEEZE_MIN := 35.0
const FEVER_MOOD := 10.0
const COLD_MOOD := 4.0
const COLD_EVERY := 8
const TELL_LOSS := 6.0
const TELL_GAIN := 12.0
const TELL_AFTER := 3
const SILENT_LOSS := 10.0
const SILENT_AFTER := 6
const COST := {"prkna": 6, "hrebiky": 4, "plachty": 1}
const LOOT := {"plachty": 1, "hrebiky": 4, "soucastky": 2}
const EXTRA_MEDS := 2
const INFIRMARY_NEAR := Vector2(-2.0, -0.6)
const DOORS := {"office": "Kancelář u oken", "cellar": "Sklep pod rampou", "loft": "Ochoz pod střechou"}
const RIGHT := "cellar"

static func state(s: GameState) -> Dictionary:
	if not s.story.has("depot"):
		s.story["depot"] = {"stage": 0, "start": 0, "night_day": 0, "sick": "", "since": 0, "loss": 0.0, "trip": {}, "wrong": [], "miss_day": 0,
			"truth": "", "truth_day": 0, "paid": false, "colds": 0, "cold_day": 0}
	return s.story.depot

static func ready(s: GameState) -> bool:
	var v := StoryVoice.state(s)
	return v.stage == 3 and s.day >= int(v.done_day) + WAIT

## Kdo právě stůně a je v osadě, jinak "".
static func patient(s: GameState) -> String:
	var id: String = state(s).sick
	return id if id != "" and Story.here(s, id) else ""

static func sick(s: GameState) -> Array[String]:
	var out: Array[String] = []
	if patient(s) != "":
		out.append(patient(s))
	return out

static func defense_bonus(s: GameState) -> int:
	if state(s).truth != "silent":
		return 0
	for p in Story.present(s):
		if p.get("role", "") == "hlidka" and p.id != patient(s):
			return 1
	return 0

## Kolik dní trvá rýma: 3, s Hrubým 2, s ošetřovnou 1.
static func cold_days(s: GameState) -> int:
	return 1 if state(s).stage == 4 else 2 if Story.here(s, "hruby") else 3

static func meds(s: GameState) -> int:
	return Survival.total(s, "leky")

static func _use_med(s: GameState) -> void:
	if s.count("leky") > 0:
		s.add("leky", -1)
		return
	for e in s.items_of("shelf"):
		if int(e.item.data.goods.get("leky", 0)) > 0:
			e.item.data.goods["leky"] = int(e.item.data.goods.leky) - 1
			return

static func _fall(s: GameState, id: String, amount: float) -> void:
	var q := state(s)
	var loss := minf(amount, float(s.person(id).get("mood", 50.0)))
	Story.mood(s, [id], -loss)
	q.sick = id
	q.since = s.day
	q.loss = loss

static func _recover(s: GameState) -> void:
	var q := state(s)
	if q.sick != "":
		Story.mood(s, [q.sick], q.loss)
	q.sick = ""
	q.loss = 0.0

## Horečka raději nevezme Otu, doktora ani hlídku; Marta až po ostatních hostech.
static func _pick(s: GameState) -> String:
	var best := ""
	var best_rank := 99
	for p in Story.present(s):
		var rank := 3 if p.id in ["ota", "hruby"] else 2 if p.id == "marta" else 1 if p.get("role", "") == "hlidka" else 0
		if rank < best_rank:
			best = p.id
			best_rank = rank
	return best

static func morning(s: GameState, report: Array[String]) -> void:
	var q := state(s)
	if int(q.night_day) == s.day or (int(q.start) == 0 and not ready(s)):
		return
	q.night_day = s.day
	q.trip = {} # kdo se do noci nevrátil, přišel s prázdnou
	_pay_truth(s, report)
	if int(q.start) == 0:
		q.start = s.day
	if q.stage <= 2:
		if q.stage == 2 and meds(s) == 0:
			q.stage = 1
		if q.stage == 0 or patient(s) == "":
			_recover(s)
			var id := _pick(s)
			if id != "":
				_fall(s, id, FEVER_MOOD)
				q.stage = maxi(q.stage, 1)
				report.append("%s: horečka. %s" % [Story.name_of(id), "Léky už máš." if q.stage == 2 else "Léky došly. Mohly by být ve skladu na kraji města."])
	elif q.sick != "":
		if patient(s) == "" or s.day >= int(q.since) + cold_days(s):
			if patient(s) != "":
				report.append("%s je zase v pořádku." % Story.name_of(q.sick))
			_recover(s)
	if q.stage >= 3 and q.sick == "" and s.day >= int(q.cold_day):
		var all := Story.ids(s)
		if not all.is_empty():
			var id: String = all[int(q.colds) % all.size()]
			_fall(s, id, COLD_MOOD)
			q.colds = int(q.colds) + 1
			q.cold_day = s.day + COLD_EVERY
			report.append("%s má rýmu a dnes nepracuje." % Story.name_of(id))

static func _pay_truth(s: GameState, report: Array[String]) -> void:
	var q := state(s)
	if q.truth == "" or q.paid or s.day < int(q.truth_day) + (TELL_AFTER if q.truth == "told" else SILENT_AFTER):
		return
	q.paid = true
	if q.truth == "told":
		Story.mood(s, Story.ids(s), TELL_GAIN)
		report.append("O té noci se už mluví klidně. Od pravdy se osadě dýchá líp.")
	else:
		Story.mood(s, Story.ids(s), -SILENT_LOSS)
		report.append("Vyšlo najevo, co bylo v záznamu, a že to víš. Nálada klesla.")

static func _why_road(s: GameState) -> String:
	var q := state(s)
	if not q.trip.is_empty():
		return ""
	if int(q.miss_day) == s.day:
		return "Dnes už se do města nedostaneš."
	if s.day_part() >= LEAVE_BY:
		return "Dnes už je pozdě. Vyraz zítra ráno."
	return "" if float(s.player.food) >= HUNGER_FED + KEEP else "Nejdřív se najez."

static func actions(s: GameState, out: Array[GameAction]) -> void:
	var q := state(s)
	if q.stage == 1 and Story.near(s, "", ROAD):
		var label := "Cesta ke skladu" if q.trip.is_empty() else "Pokračovat ve výpravě"
		out.append(GameAction.make("story_road", label, ROAD, func(st: GameState) -> void: StoryDepot.show(st), 0.0, _why_road(s), Story.PRIORITY))
	var id := patient(s)
	if id != "" and q.stage >= 2:
		var p := s.person(id)
		if p.has("pos") and Story.near(s, p.get("deck", ""), p.pos, Balance.REACH + 0.4):
			out.append(GameAction.make("story_treat", "Dát léky: " + Story.name_of(id), p.pos, func(st: GameState) -> void: StoryDepot.treat(st), 1.5, "" if meds(s) > 0 else "Nemáš léky.", Story.PRIORITY))
	if q.stage == 3 and Story.at_site(s, infirmary_pos(s)):
		out.append(GameAction.make("story_infirmary", "Postavit ošetřovnu (6 prken, 4 hřebíky, 1 plachta)", infirmary_pos(s), func(st: GameState) -> void: StoryDepot.build(st), 3.0, Survival.lack(s, COST) if Story.has_room(s) else Story.NO_ROOM, Story.PRIORITY - 2, "build"))

## Proč nejde vzít danou věc na cestu.
static func _why_gear(s: GameState, gear: String) -> String:
	if gear == "food" and _portion(s) == "":
		return "V batohu není hotová porce."
	if gear == "light" and s.count("klady") < 1:
		return "Chybí kláda."
	if gear == "bag" and Survival.overloaded(s):
		return "Batoh je plný. Ulož věci do regálu."
	var need := (HUNGER_FED if gear == "food" else HUNGER) + KEEP
	return "" if float(s.player.food) >= need else "Máš moc velký hlad."

static func _portion(s: GameState) -> String:
	for k in Balance.PORTIONS:
		if s.count(k) > 0:
			return k
	return ""

## Dialog výpravy podle toho, kde zrovna jsi.
static func show(s: GameState) -> void:
	var q := state(s)
	if q.stage != 1 or not s.is_day() or _why_road(s) != "":
		return
	var ota := Story.here(s, "ota") and patient(s) != "ota"
	var options: Array = []
	var t: Dictionary = q.trip
	if t.is_empty():
		for g: Array in [["food", "Jídlo (1 porce): cesta vezme méně sil"], ["light", "Světlo (1 kláda): druhý pokus u dveří"], ["bag", "Prázdný batoh: přineseš víc"]]:
			options.append([g[1], func() -> void: StoryDepot.choose(s, g[0]), _why_gear(s, g[0])])
		options.append(["Dnes ne.", func() -> void: pass])
		Story.say("Cesta do skladu", StoryTexts.start_text(ota), options)
		return
	match String(t.step):
		"gate":
			if ota:
				options.append(["Boční dvířka: Ota má klíč", func() -> void: StoryDepot.choose(s, "key")])
			options.append(["Po rampě dokola (kus dne navíc)", func() -> void: StoryDepot.choose(s, "around")])
			options.append(["Protáhnout se pod vraty (−15 zdraví)", func() -> void: StoryDepot.choose(s, "squeeze"), "" if float(s.player.health) >= SQUEEZE_MIN else "Na to jsi moc zraněný."])
			Story.say("Vrata", StoryTexts.gate_text(ota), options)
		"hall":
			for id: String in DOORS:
				options.append([DOORS[id], func() -> void: StoryDepot.choose(s, id), "Tam léky nejsou." if q.wrong.has(id) else ""])
			Story.say("Ticho", StoryTexts.hall_text(ota), options)
		"past":
			options.append(["Říct to osadě", func() -> void: StoryDepot.choose(s, "told")])
			options.append(["Mlčet", func() -> void: StoryDepot.choose(s, "silent")])
			Story.say("Záznam", StoryTexts.secret_text(ota), options)

## Jedna volba výpravy.
static func choose(s: GameState, id: String) -> void:
	var q := state(s)
	if q.stage != 1 or not s.is_day():
		return
	var t: Dictionary = q.trip
	if t.is_empty():
		if not id in ["food", "light", "bag"] or _why_road(s) != "" or _why_gear(s, id) != "":
			return
		if id == "food":
			s.add(_portion(s), -1)
		elif id == "light":
			s.add("klady", -1)
		s.player.food = float(s.player.food) - (HUNGER_FED if id == "food" else HUNGER)
		s.clock += TRIP * s.day_length()
		q.trip = {"gear": id, "step": "gate"}
		Story.changed()
	elif t.step == "gate":
		if id == "around":
			s.clock += DETOUR * s.day_length()
		elif id == "squeeze" and float(s.player.health) >= SQUEEZE_MIN:
			Survival.hurt(s, SQUEEZE, "Odřel ses pod vraty.")
		elif not (id == "key" and Story.here(s, "ota") and patient(s) != "ota"):
			return
		t.step = "hall"
	elif t.step == "hall":
		if not DOORS.has(id) or q.wrong.has(id):
			return
		if id != RIGHT:
			q.wrong.append(id)
			if t.gear == "light":
				Hra.toast.emit(StoryTexts.DOOR_MISS[id])
			else:
				q.trip = {}
				q.miss_day = s.day
				Story.say("S prázdnou", StoryTexts.DOOR_MISS[id] + " Stmívá se v oknech, musíš zpátky.", [["Domů.", func() -> void: pass]])
				return
		else:
			t.step = "past"
	elif t.step == "past":
		if id != "told" and id != "silent":
			return
		_come_home(s, id)
		return
	show(s)

static func _come_home(s: GameState, choice: String) -> void:
	var q := state(s)
	var full: bool = q.trip.gear == "bag"
	q.stage = 2
	q.trip = {}
	q.wrong = []
	q.truth = choice
	q.truth_day = s.day
	s.add("leky", 1 + (EXTRA_MEDS if full else 0))
	if full:
		for k: String in LOOT:
			s.add(k, LOOT[k])
	if choice == "told":
		Story.mood(s, Story.ids(s), -TELL_LOSS)
	Story.changed()
	Story.say("Zpátky z města", StoryTexts.home_text(choice, full), [["Nahoru.", func() -> void: pass]])

static func treat(s: GameState) -> void:
	var q := state(s)
	var id := patient(s)
	if id == "" or q.stage < 2 or meds(s) < 1:
		return
	_use_med(s)
	_recover(s)
	if q.stage == 2:
		q.stage = 3
		q.cold_day = s.day + COLD_EVERY
		Hra.toast.emit("Horečka do večera klesla. Příště by se hodila ošetřovna.")
	else:
		Hra.toast.emit("%s je zase v pořádku." % Story.name_of(id))
	Story.changed()

static func infirmary_pos(s: GameState) -> Vector3:
	return state(s).pos if state(s).has("pos") else Story.spot(s, INFIRMARY_NEAR)

static func build(s: GameState) -> void:
	var q := state(s)
	var at := infirmary_pos(s)
	if q.stage != 3 or not Story.has_room(s) or not s.pay(COST):
		return
	q["deck"] = Story.home(s)
	q["pos"] = at
	q.stage = 4
	s.flags["osetrovna"] = true
	Story.changed()
	Story.screen("sklad_rekl" if q.truth == "told" else "sklad_mlcel")

static func goal(s: GameState) -> Dictionary:
	var q := state(s)
	var title := "Ticho ve skladu"
	var id := patient(s)
	if q.stage == 1:
		if not q.trip.is_empty():
			return Story.make_goal(124, title, "Výprava ještě neskončila.", ROAD)
		var why := _why_road(s)
		if why != "":
			if int(q.miss_day) == s.day or s.day_part() >= LEAVE_BY:
				return {} # dnes už to nejde, ať karta neukazuje mrtvý cíl
			return Story.make_goal(124, title, why, ROAD)
		return Story.make_goal(124, title, "Léky došly. Vyraz do skladu, cesta začíná za potokem.", ROAD)
	if q.stage == 2 and id != "":
		return Story.make_goal(124, title, "Dones léky: %s." % Story.name_of(id), s.person(id).get("pos", Vector3.ZERO))
	if q.stage == 3:
		return Story.make_goal(124, title, ("Postav na plošině ošetřovnu. " + (Survival.lack(s, COST) if Story.has_room(s) else Story.NO_ROOM)).strip_edges(), infirmary_pos(s))
	return {}

static func props(s: GameState, out: Array[Dictionary]) -> void:
	if state(s).stage == 4:
		out.append(Story.prop("osetrovna", infirmary_pos(s), Story.home(s, "depot"), patient(s) != ""))
