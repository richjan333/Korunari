class_name Trader
## Pocestný obchodník (kap. 16): den 6 a potom každý třetí, jen ve dne. Denní limity jsou ve flags.

const POS := Vector3(-0.9, 0, 5.9)
const FIRST_DAY := 6
const EVERY := 3
const OFFERS := {
	"A": {"give": {"prkna": 3}, "get": {"hrebiky": 4}, "limit": 3},
	"B": {"give": {"klady": 4}, "get": {"hrebiky": 5}, "limit": 2},
	"C": {"give": {"prkna": 8}, "get": {"kabel": 6}, "limit": 2},
	"D": {"give": {"klady": 8}, "get": {"soucastky": 1}, "limit": 2},
	"E": {"give": {"prkna": 14}, "get": {"soucastky": 1}, "limit": 2},
	"F": {"give": {"prkna": 12}, "get": {"plachty": 1}, "limit": 1},
	"G": {"give": {"brambory": 4}, "get": {"konzervy": 2}, "limit": 2},
	"H": {"give": {"brambory": 2}, "get": {"osivo": 3}, "limit": 2}}
const SETS: Array = [["A", "D", "F", "G", "H"], ["B", "C", "E", "G", "F"], ["A", "C", "D", "F", "H"]]

static func visit_day(day: int) -> bool:
	return day >= FIRST_DAY and (day - FIRST_DAY) % EVERY == 0

static func here(s: GameState) -> bool:
	return visit_day(s.day) and s.phase == "day"

static func _used(s: GameState, id: String) -> int:
	return int(s.flags.get("trade_used_" + id, 0)) if int(s.flags.get("trade_day", 0)) == s.day else 0

## Dnešní nabídky: {id, give, get, left, reason}; prázdné, když tu není.
static func offers(s: GameState) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	if not here(s):
		return out
	for id: String in SETS[(s.day - FIRST_DAY) / EVERY % SETS.size()]:
		var o: Dictionary = OFFERS[id]
		var left: int = int(o.limit) - _used(s, id)
		var reason := "Dnes už vyprodáno." if left <= 0 else GameState.missing_text(s.missing(o.give))
		out.append({"id": id, "give": o.give.duplicate(), "get": o.get.duplicate(), "left": left, "reason": reason})
	return out

## Provede jednu výměnu; vrací důvod, proč nejde, nebo "".
static func trade(s: GameState, id: String) -> String:
	if not here(s):
		return "Obchodník tu teď není."
	for o in offers(s):
		if o.id != id:
			continue
		if o.reason != "":
			return o.reason
		s.pay(o.give)
		for k: String in o.get:
			s.add(k, int(o.get[k]))
		var used := _used(s, id)
		if int(s.flags.get("trade_day", 0)) != s.day:
			for other: String in OFFERS:
				s.flags.erase("trade_used_" + other)
			s.flags["trade_day"] = s.day
		s.flags["trade_used_" + id] = used + 1
		Hra.bag_changed.emit()
		return ""
	return "Tohle dnes nenabízí."

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	if here(s) and s.player.deck == "" and (s.player.pos as Vector3).distance_to(POS) <= Balance.REACH + 0.4:
		out.append(GameAction.make("trade", "Obchodovat", POS, func(_st: GameState) -> void: Hra.screen_requested.emit("obchod"), 0.0, "", 45))
	return out

static func morning(s: GameState, report: Array[String]) -> void:
	if visit_day(s.day):
		report.append("Pod dílnu přišel obchodník. Zůstane do soumraku.")
