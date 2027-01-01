class_name Story
## Příběh (kap. 17, 18): rozcestník pro finále a kapitoly 7–9 a společné pomůcky. Stav v s.story, jen prosté hodnoty.
## story_beacon = „Světlo pro ostatní“ a „Přístav v korunách“, story_radio = kap. 7, story_voice = kap. 8, story_depot = kap. 9.

const DECK := "p1"           ## příběhové stavby stojí na dílně
const PRIORITY := 50
const NAMES := {"marta": "Marta", "jirka": "Jirka", "vera": "Věra", "hruby": "doktor Hrubý", "bohous": "Bohouš",
	"ruzena": "Růžena", "ota": "Ota", "lenka": "Lenka", "tomas": "Tomáš", "kaja": "Kája"}

static func tick(s: GameState, _dt: float) -> void:
	StoryVoice.tick(s)

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	if not s.is_day():
		return out
	StoryBeacon.actions(s, out)
	StoryRadio.actions(s, out)
	StoryVoice.actions(s, out)
	StoryDepot.actions(s, out)
	return out

static func morning(s: GameState, report: Array[String]) -> void:
	# pořadí: kapitola, která dnes končí, neotevře další ve stejné ráno (všechny čekají aspoň den)
	StoryBeacon.morning(s, report)
	StoryRadio.morning(s, report)
	StoryVoice.morning(s, report)
	StoryDepot.morning(s, report)

## Nejbližší krok příběhu (order 120+): finále, kapitoly 7–9, dar od sousedů, přístav.
static func goal(s: GameState) -> Dictionary:
	var best := {}
	for g: Dictionary in [StoryBeacon.goal(s), StoryRadio.goal(s), StoryVoice.goal(s), StoryDepot.goal(s)]:
		if not g.is_empty() and (best.is_empty() or g.order < best.order):
			best = g
	return best

static func make_goal(order: int, title: String, text: String, at: Vector3) -> Dictionary:
	return {"order": order, "title": title, "text": text, "at": at}

## Dojedli ten den všichni přítomní? (Hráč se počítá zvlášť sytostí.)
static func all_ate(s: GameState, day: int) -> bool:
	return unfed(s, day).is_empty()

static func unfed(s: GameState, day: int) -> Array[String]:
	var out: Array[String] = []
	for p in present(s):
		if int(p.get("ate", 0)) < day:
			out.append(name_of(p.id))
	return out

static func present(s: GameState) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for p in s.people:
		if p.get("state", "") == "here":
			out.append(p)
	return out

static func here(s: GameState, id: String) -> bool:
	return s.person(id).get("state", "") == "here"

static func name_of(id: String) -> String:
	return NAMES.get(id, id)

## Změní náladu přítomných se zadanými id (0–100).
static func mood(s: GameState, ids: Array, n: float) -> void:
	for p in present(s):
		if ids.has(p.id):
			p["mood"] = clampf(float(p.get("mood", 50.0)) + n, 0.0, 100.0)

static func ids(s: GameState) -> Array:
	return present(s).map(func(p: Dictionary) -> String: return p.id)

## Nemocní (nepracují).
static func sick(s: GameState) -> Array[String]:
	return StoryDepot.sick(s)

static func defense_bonus(s: GameState) -> int:
	return StoryDepot.defense_bonus(s)

## {rain, raid} pro noc daného dne, nebo {}, dokud třetí hlas není zaměřený.
static func forecast(s: GameState, day: int) -> Dictionary:
	return StoryVoice.forecast(s, day)

## Kde věci stojí: {kind, pos, deck, on}.
static func props(s: GameState) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	StoryBeacon.props(s, out)
	StoryRadio.props(s, out)
	StoryVoice.props(s, out)
	StoryDepot.props(s, out)
	return out

## Půdorysy příběhových staveb na plošině (stožár, rádio, ošetřovna): nedá se jimi projít ani na ně stavět.
## Čte jen uložený stav, volá se z Nav v každém kroku.
static func boxes(s: GameState, deck_id: String) -> Array[Rect2]:
	var out: Array[Rect2] = []
	if s.story.is_empty() or deck_id != DECK:
		return out
	for e: Array in [["beacon", 2], ["radio", 1], ["depot", 4]]:
		var q: Dictionary = s.story.get(e[0], {})
		if int(q.get("stage", 0)) >= int(e[1]) and q.has("pos"):
			var pos: Vector3 = q.pos
			out.append(Rect2(Vector2(pos.x, pos.z) - Vector2.ONE * Balance.CELL * 0.5, Vector2.ONE * Balance.CELL))
	return out

static func prop(kind: String, pos: Vector3, deck: String, on := false) -> Dictionary:
	return {"kind": kind, "pos": pos, "deck": deck, "on": on}

## Stojí hráč u bodu?
static func near(s: GameState, deck: String, pos: Vector3, reach := Balance.REACH) -> bool:
	var p: Vector3 = s.player.pos
	return s.player.deck == deck and Vector2(p.x, p.z).distance_to(Vector2(pos.x, pos.z)) <= reach

static func ground(p: Vector2) -> Vector3:
	return Vector3(p.x, 0, p.y)

const NO_ROOM := "Na dílně není místo: přesuň nebo zbourej nějaký nábytek (B)."

## Místo pro příběhovou stavbu; když na dílně žádné není, vrací aspoň want (akce pak hlásí NO_ROOM).
static func spot(s: GameState, want: Vector2) -> Vector3:
	var at := free_cell(s, want)
	return at if at != Vector3.INF else Vector3(want.x, s.deck(DECK).y, want.y)

static var _spots := {}

static func has_room(s: GameState) -> bool:
	return free_cell(s, (s.deck(DECK).rect as Rect2).get_center()) != Vector3.INF

## Volná buňka dílny co nejblíž bodu want, kde nestojí nábytek ani jiná příběhová stavba; INF, když žádná.
static func free_cell(s: GameState, want: Vector2) -> Vector3:
	var d := s.deck(DECK)
	var used: Array[Vector3] = []
	for key: String in s.story:
		var pos: Variant = s.story[key].get("pos")
		if pos is Vector3:
			used.append(pos)
	# ptá se na to každý krok několik cílů a akcí, mřížka se proto počítá jen po změně dílny
	var key := hash([want, used, d.rect, s.decks.size(), d.items.map(func(i: Dictionary) -> Array:
		return [i.type, i.cell, i.rot, i.built])])
	if _spots.has(key):
		return _spots[key]
	if _spots.size() > 32:
		_spots.clear()
	var size := Vector2i((d.rect.size / Balance.CELL).round())
	var cells: Array = []
	for x in size.x:
		for z in size.y:
			var p: Vector2 = d.rect.position + (Vector2(x, z) + Vector2(0.5, 0.5)) * Balance.CELL
			cells.append([p.distance_to(want), x, z, p])
	cells.sort()
	for c: Array in cells:
		var at := Vector3(c[3].x, d.y, c[3].y)
		if not used.has(at) and Furniture.why_not(s, DECK, "crate", Vector2i(c[1], c[2]), 0) == "":
			_spots[key] = at
			return at
	_spots[key] = Vector3.INF
	return Vector3.INF

## Stavět se dá, když stojíš u místa; bez místa aspoň kdekoli na dílně uvidíš, proč to nejde.
static func at_site(s: GameState, pos: Vector3) -> bool:
	return near(s, DECK, pos) or (s.player.deck == DECK and not has_room(s))

## Dialog: options = [[popisek, Callable, důvod nedostupnosti]].
static func say(who: String, text: String, options: Array) -> void:
	var list: Array[Dictionary] = []
	for o: Array in options:
		list.append({"label": o[0], "run": o[1], "reason": o[2] if o.size() > 2 else ""})
	Hra.dialog.emit({"who": who, "text": text, "options": list})

static func screen(key: String) -> void:
	Hra.screen_requested.emit("obraz:" + key)

static func changed() -> void:
	Hra.bag_changed.emit()
	Hra.decks_changed.emit()
