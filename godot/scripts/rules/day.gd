class_name Day
## Čas, noc, spánek a ráno (kap. 7), zastřešení dílny (K13).

const EARLY_END_AT := 0.5     ## „Ukončit den dříve“ od této části dne
const RAIN_RISE := 3.0        ## s, než se déšť rozprší nebo ustane
const ROOF_COST := {"plachty": 1, "klady": 2}
const ROOF_TIME := 2.0
const BED_HEALTH := 8.0
const BED_FATIGUE := 0.3
const WET_HEALTH := 12.0
const WET_FATIGUE := 0.2

static func rainy_night(day: int) -> bool:
	return day == 2 or day == 4 or (day >= 7 and (day - 7) % 3 == 0)

static func tick(s: GameState, dt: float) -> void:
	var wet := s.phase != "day" and rainy_night(s.day)
	s.rain = move_toward(s.rain, 1.0 if wet else 0.0, dt / RAIN_RISE)
	if s.phase == "day":
		s.clock += dt
		if s.day_part() >= Balance.WARN_AT and int(s.flags.get("varovani", 0)) != s.day:
			s.flags["varovani"] = s.day
			Hra.toast.emit("Slunce klesá, vrať se nahoru.")
		if s.clock >= s.day_length() - 1e-6:
			end_day(s)
	elif s.phase == "sleep":
		s.flags["spanek"] = float(s.flags.get("spanek", 0.0)) - dt
		if s.flags["spanek"] <= 1e-6:
			sleep_done(s)

## Setmění: noc trvá, dokud hráč nejde spát.
static func end_day(s: GameState) -> void:
	if s.phase != "day":
		return
	s.clock = s.day_length()
	s.phase = "night"
	Hra.night_started.emit()
	Saves.auto_save(s)

static func sleep(s: GameState) -> void:
	if s.phase != "night":
		return
	s.phase = "sleep"
	s.flags["spanek"] = Balance.SLEEP_TIME

## Ranní výpočet přesně v pořadí kap. 7.
static func sleep_done(s: GameState) -> void:
	var report: Array[String] = []
	var rained := rainy_night(s.day)
	# 1. nový den
	s.day += 1
	s.clock = 0.0
	s.phase = "day"
	s.rain = 0.0
	s.flags.erase("spanek")
	s.player.fatigue = 0.0
	s.player.used = {}
	s.player.pose = ""
	s.piles.fill(Gather.PILE_FULL)
	var health: float = s.player.health
	# 2. bez postele
	if player_cot(s).is_empty():
		s.player.fatigue += BED_FATIGUE
		health -= BED_HEALTH
		report.append("Noc bez postele: tělo bolí (zdraví −8).")
	# 3. déšť na postel bez střechy
	if rained and not bed_covered(s):
		s.player.fatigue += WET_FATIGUE
		health -= WET_HEALTH
		report.append("V noci pršelo a nad postelí není střecha (zdraví −12).")
	s.player.health = maxf(1.0, health)
	# 4. sběrač
	if rained:
		var got := Garden.fill_collectors(s)
		if got > 0:
			report.append("Déšť naplnil sběrač vody (+%d)." % got)
	# 5.–7. ostatní moduly
	for m in Hra.modules:
		if m != (Day as Script) and Hra.has_static(m, "morning"):
			m.call("morning", s, report)
	if report.is_empty():
		report.append("Klidná noc.")
	Hra.decks_changed.emit()
	Hra.bag_changed.emit()
	# 8. ranní záloha, 9. zpráva
	Saves.morning_save(s)
	Hra.day_started.emit(report)

## Hotová postel hráče: {deck, item} nebo {}.
static func player_cot(s: GameState) -> Dictionary:
	for e in s.items_of("cot"):
		if e.item.data.get("owner", "") == "player":
			return e
	return {}

## Bez postele se spí na dílně.
static func bed_covered(s: GameState) -> bool:
	var cot := player_cot(s)
	return covered(s, s.deck("p1") if cot.is_empty() else cot.deck)

## TODO: nahradit za Decks.covered (plošina nahoře funguje taky jako střecha).
static func covered(_s: GameState, d: Dictionary) -> bool:
	return not d.is_empty() and d.roof

static func deck_center(d: Dictionary) -> Vector3:
	var c: Vector2 = (d.rect as Rect2).get_center()
	return Vector3(c.x, d.y, c.y)

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	var deck: String = s.player.deck
	if s.phase == "night":
		var cot := player_cot(s)
		var at := Vector3.ZERO
		var here := false
		if cot.is_empty():
			here = deck == "p1"
			at = s.player.pos
		else:
			at = GameState.item_center(cot.deck, cot.item)
			here = deck == cot.deck.id and (s.player.pos as Vector3).distance_to(at) <= Balance.REACH
		if here:
			out.append(GameAction.make("sleep", "Jít spát", at, func(st: GameState) -> void: Day.sleep(st), 0.0, "", 60))
	elif s.phase == "day" and not deck.is_empty() and s.day_part() >= EARLY_END_AT:
		out.append(GameAction.make("end_day", "Ukončit den dříve", s.player.pos, func(st: GameState) -> void: Day.end_day(st), 0.0, "", 1))
	var shop := s.deck("p1")
	if deck == "p1" and s.phase != "sleep" and not shop.is_empty() and not shop.roof:
		out.append(GameAction.make("roof", "Zastřešit dílnu", deck_center(shop), func(st: GameState) -> void: Day.build_roof(st), ROOF_TIME, Survival.lack(s, ROOF_COST), 10, "build"))
	return out

static func build_roof(s: GameState) -> void:
	var d := s.deck("p1")
	if d.is_empty() or d.roof or not s.pay(ROOF_COST):
		return
	d.roof = true
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()

static func goal(s: GameState) -> Dictionary:
	if s.phase != "night":
		return {}
	var cot := player_cot(s)
	var at := deck_center(s.deck("p1")) if cot.is_empty() else GameState.item_center(cot.deck, cot.item)
	return {"order": 10, "title": "Noc", "text": "Jdi spát.", "at": at}
