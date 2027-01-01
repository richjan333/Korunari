class_name Survival
## Hráčovy hodnoty, jídlo, smrt, odpočinek a regály (kap. 6, 12).

const HEAL_INFIRMARY := 4.0        ## s ošetřovnou (s.flags "osetrovna")
const HURT_HEALTH := 35.0          ## pod tím karta cíle posílá nahoru
const HUNGRY := 40.0
const SEAT_BONUS := 10.0
const SEAT_STEP := 0.15            ## o tolik se hne a už nesedí (jinak by nešel ani žebřík)
const NAP_TIME := 3.0
const SIT_TIME := 1.0
## Úleva od únavy podle druhu nábytku (1× denně).
const REST := {"chair": 0.10, "arcbench": 0.15, "stool": 0.05, "crate": 0.05, "footrest": 0.05, "cot": 0.20}
const REST_LABEL := {"chair": "Posadit se na židli", "arcbench": "Posadit se na lavici", "stool": "Posadit se na stoličku", "crate": "Posadit se na bedýnku", "footrest": "Natáhnout si nohy"}
## Co „Uložit vše“ nechává v batohu.
const KEEP_IN_BAG: Array[String] = ["vedro", "voda"]
## Tvary pro 1, 2–4 a 5+.
const FORMS := {
	"klady": ["kláda", "klády", "klád"], "prkna": ["prkno", "prkna", "prken"], "hrebiky": ["hřebík", "hřebíky", "hřebíků"],
	"soucastky": ["součástka", "součástky", "součástek"], "plachty": ["plachta", "plachty", "plachet"], "kabel": ["metr kabelu", "metry kabelu", "metrů kabelu"],
	"konzervy": ["konzerva", "konzervy", "konzerv"], "brambory": ["brambora", "brambory", "brambor"],
	"pecene": ["pečená brambora", "pečené brambory", "pečených brambor"]}
## Suroviny, u kterých se počet neříká.
const MASS := {"srot": "šrot", "voda": "voda", "osivo": "osivo", "hlina": "hlína", "kameny": "kameny", "sud": "sud", "vedro": "vědro",
	"dynamo": "alternátor", "maso": "maso", "korinky": "kořínky", "leky": "léky"}

static func amount(key: String, n: int) -> String:
	if not FORMS.has(key):
		var word: String = MASS.get(key, key)
		return word if n <= 1 else "%d× %s" % [n, word]
	return "%d %s" % [n, FORMS[key][0 if n == 1 else 1 if n >= 2 and n <= 4 else 2]]

## „Chybí 2 prkna, 1 kláda“ nebo "".
static func lack(s: GameState, cost: Dictionary) -> String:
	var m := s.missing(cost)
	var parts: Array[String] = []
	for k: String in m:
		parts.append(amount(k, m[k]))
	return "" if parts.is_empty() else "Chybí " + ", ".join(parts)

static func weight(s: GameState) -> float:
	var w := 0.0
	for k: String in Balance.WEIGHT:
		w += float(Balance.WEIGHT[k]) * s.count(k)
	return w

static func overloaded(s: GameState) -> bool:
	return weight(s) > Balance.PACK_LIMIT + 1e-6

static func speed(s: GameState) -> float:
	if Escape.active(s):
		return Escape.speed(s)
	return Balance.WALK_SPEED * (1.0 - Balance.FATIGUE_SLOW * float(s.player.fatigue)) * (Balance.OVERLOAD_SLOW if overloaded(s) else 1.0)

static func tick(s: GameState, dt: float) -> void:
	_check_seat(s)
	if s.phase != "day" or Escape.active(s): # první den stojí čas, nehladoví se
		return
	s.player.food = maxf(0.0, float(s.player.food) - Balance.FOOD_DRAIN * dt)
	if s.player.food <= 0.0:
		hurt(s, float(s.player.health), "Hlad tě skolil.")
		return
	if not (s.player.deck as String).is_empty():
		var rate := HEAL_INFIRMARY if s.flags.get("osetrovna", false) else Balance.HEAL_ON_DECK
		s.player.health = minf(100.0, float(s.player.health) + rate * dt)

## Zranění; při nule smrt a návrat na ranní zálohu.
static func hurt(s: GameState, amount_hp: float, why: String) -> void:
	if s.player.health <= 0.0 or amount_hp <= 0.0:
		return
	s.player.health = maxf(0.0, float(s.player.health) - amount_hp)
	Hra.hurt.emit(amount_hp, why)
	if s.player.health <= 0.0:
		_die(s, why)

static func _die(s: GameState, why: String) -> void:
	Hra.died.emit(why)
	var back := Saves.load_slot("rano")
	if back != null and back.flags.get("hra", 0) == s.flags.get("hra", 0):
		back.player.food = maxf(float(back.player.food), Balance.DEATH_FOOD_MIN)
		Hra.start(back)
		return
	# záloha chybí nebo je z jiné hry: probrat se na dílně
	s.player.health = 50.0
	s.player.food = maxf(float(s.player.food), Balance.DEATH_FOOD_MIN)
	s.player.deck = "p1"
	s.player.pos = Day.deck_center(s.deck("p1"))
	Hra.start(s)

## Sní porci z batohu; vrací důvod, proč to nejde, nebo "".
static func eat(s: GameState, key: String) -> String:
	if not Balance.FOOD.has(key):
		return "Tohle se nejí."
	if s.count(key) < 1:
		return "Nic takového v batohu nemáš."
	var food: Array = Balance.FOOD[key]
	if s.player.food >= food[1]:
		return "Na to teď nemáš hlad."
	var gain: float = food[0]
	if at_table(s):
		gain += SEAT_BONUS
	s.add(key, -1)
	s.player.food = minf(100.0, float(s.player.food) + gain)
	Hra.bag_changed.emit()
	return ""

## Sedí hráč na židli u stolu?
static func at_table(s: GameState) -> bool:
	if s.player.pose != "sit":
		return false
	var seat := s.find_item(str(s.flags.get("sedi", "")))
	if seat.is_empty() or seat.item.type != "chair":
		return false
	var mine := Furniture.cells("chair", seat.item.cell, seat.item.rot)
	for it: Dictionary in seat.deck.items:
		if it.type == "table" and it.built:
			for c in Furniture.cells("table", it.cell, it.rot):
				for m in mine:
					if absi(c.x - m.x) + absi(c.y - m.y) == 1:
						return true
	return false

static func _check_seat(s: GameState) -> void:
	if not s.flags.has("sedi"):
		return
	var seat := s.find_item(s.flags["sedi"])
	if s.player.pose != "sit" or seat.is_empty() or s.player.deck != seat.deck.id \
			or (s.player.pos as Vector3).distance_to(s.flags.get("sedi_od", s.player.pos)) > SEAT_STEP:
		s.flags.erase("sedi")
		if s.player.pose == "sit":
			s.player.pose = ""

## Posadit se nebo si zdřímnout; úleva jen poprvé za den.
static func rest(s: GameState, item_id: String) -> void:
	var e := s.find_item(item_id)
	if e.is_empty():
		return
	var type: String = e.item.type
	if type != "cot":
		s.player.pose = "sit"
		s.flags["sedi"] = item_id
		s.flags["sedi_od"] = s.player.pos
	if not s.player.used.has(type):
		s.player.used[type] = true
		s.player.fatigue = maxf(0.0, float(s.player.fatigue) - float(REST[type]))

## Zásoby v batohu a všech regálech.
static func total(s: GameState, key: String) -> int:
	return s.count(key) + stored(s, key)

static func stored(s: GameState, key: String) -> int:
	var n := 0
	for e in s.items_of("shelf"):
		n += int(e.item.data.goods.get(key, 0))
	return n

## Přesune z batohu do regálu; vrací, kolik se přesunulo.
static func store(s: GameState, item_id: String, key: String, n: int) -> int:
	var e := s.find_item(item_id)
	if e.is_empty() or e.item.type != "shelf":
		return 0
	n = clampi(n, 0, s.count(key))
	if n > 0:
		s.add(key, -n)
		e.item.data.goods[key] = int(e.item.data.goods.get(key, 0)) + n
		Hra.bag_changed.emit()
		Hra.decks_changed.emit()
	return n

static func take(s: GameState, item_id: String, key: String, n: int) -> int:
	var e := s.find_item(item_id)
	if e.is_empty() or e.item.type != "shelf":
		return 0
	var goods: Dictionary = e.item.data.goods
	n = clampi(n, 0, int(goods.get(key, 0)))
	if n > 0:
		goods[key] = int(goods[key]) - n
		if goods[key] == 0:
			goods.erase(key)
		s.add(key, n)
		Hra.bag_changed.emit()
		Hra.decks_changed.emit()
	return n

static func store_all(s: GameState, item_id: String) -> void:
	for k: String in s.bag.keys():
		if not KEEP_IN_BAG.has(k):
			store(s, item_id, k, s.count(k))

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	if s.phase == "sleep":
		return out
	for type: String in REST_LABEL:
		for e in Fire.near_items(s, type):
			var id: String = e.item.id
			var tired: String = "Dnes už jsi tu odpočíval(a)." if s.player.used.has(type) and type != "chair" else ""
			out.append(GameAction.make("rest:" + id, REST_LABEL[type], e.center, func(st: GameState) -> void: Survival.rest(st, id), SIT_TIME, tired, 5, "sit"))
	if s.phase == "day":
		for e in Fire.near_items(s, "cot"):
			if e.item.data.get("owner", "") != "player":
				continue
			var id: String = e.item.id
			var tired := "Dnes už jsi spal(a)." if s.player.used.has("cot") else ""
			out.append(GameAction.make("nap:" + id, "Zdřímnout si", e.center, func(st: GameState) -> void: Survival.rest(st, id), NAP_TIME, tired, 6, "sleep"))
	for e in Fire.near_items(s, "shelf"):
		var id: String = e.item.id
		out.append(GameAction.make("shelf:" + id, "Otevřít regál", e.center, func(_st: GameState) -> void: Hra.screen_requested.emit("regal:" + id), 0.0, "", 15))
		var nothing := "Nemáš co uložit."
		for k: String in s.bag:
			if s.count(k) > 0 and not KEEP_IN_BAG.has(k):
				nothing = ""
		out.append(GameAction.make("store:" + id, "Uložit vše", e.center, func(st: GameState) -> void: Survival.store_all(st, id), 0.0, nothing, 14))
	return out

static func goal(s: GameState) -> Dictionary:
	var shop := Day.deck_center(s.deck("p1"))
	if s.player.health < HURT_HEALTH and (s.player.deck as String).is_empty():
		return {"order": 20, "title": "Zranění", "text": "Vylez nahoru, tam se zahojíš.", "at": s.deck("p1").link.a}
	if s.player.food < HUNGRY:
		return _food_goal(s, shop)
	if overloaded(s):
		var shelves := s.items_of("shelf")
		if not shelves.is_empty():
			return {"order": 50, "title": "Těžký batoh", "text": "Ulož věci do regálu.", "at": GameState.item_center(shelves[0].deck, shelves[0].item)}
	return {}

static func _food_goal(s: GameState, shop: Vector3) -> Dictionary:
	var out := {"order": 30, "title": "Hlad", "text": "Najez se z batohu.", "at": s.player.pos}
	for k: String in Balance.FOOD:
		if s.count(k) > 0 and s.player.food < Balance.FOOD[k][1]:
			return out
	for e in s.items_of("shelf"):
		for k: String in Balance.FOOD:
			if e.item.data.goods.get(k, 0) > 0:
				out.text = "Vezmi si jídlo z regálu."
				out.at = GameState.item_center(e.deck, e.item)
				return out
	out.text = "Najdi něco k jídlu."
	out.at = shop
	for site: String in ["taboriste", "potok_konzerva", "potok_korinky", "boruvky", "autobus"]:
		if Gather.available(s, site).ok:
			out.at = Gather.site_pos(s, site)
			break
	return out
