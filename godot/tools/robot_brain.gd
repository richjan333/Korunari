extends RefCounted
## Robot: odehraje hru jen prostředky hráče (chůze přes Nav, akce z nabídky, dialogy, jídlo, regál, objednávky,
## kabely, obchod, role). Suroviny nepřidává a stav přímo nemění. Řídí se kartou cíle (Hra.goal) a jednoduchou strategií.
## Kód je jedna korutina: každé `await wait(...)` je jeden krok hry, který posune ten, kdo volá frame().

signal tick

var dt := 0.1
var hud: CanvasLayer = null      ## ve skutečné scéně; dialogy a okna se ovládají přes UI
var verbose := false
var finished := false
var dump := ""                   ## --dump=složka: ukládá stav při každém problému
var end_day := 40                ## po tomhle dni robot skončí
var stop_after := ""             ## "finale" | "pristav" | "kapitoly"

var problems: Array[String] = []
var deaths: Array[String] = []
var spent := {}                  ## činnost → s (za běžný den)
var day_goals := {}              ## „titulek: text“ → s, po které cíl na kartě visel
var _gen := 0
var _goal_key := ""
var _dialog := {}
var _reported := {}
var _trips := {}                 ## den → true
var _label := "čekání"
var _decisions := 0
var _eaten := 0
var _waited := 0

var s: GameState:
	get:
		return Hra.s

func start() -> void:
	Hra.set_process(false)
	Hra.dialog.connect(func(d: Dictionary) -> void:
		if hud == null:
			_dialog = d)
	Hra.screen_requested.connect(func(screen: String) -> void:
		if hud == null and screen.begins_with("obraz:"):
			note("  obraz „%s“" % screen.trim_prefix("obraz:")))
	Hra.died.connect(func(why: String) -> void:
		var text := "den %d (%s): %s" % [s.day, s.phase, why]
		deaths.append(text)
		note("SMRT " + text))
	Hra.day_started.connect(_on_day)
	_run()

## Konec: odpojí se od hry a nechá doběhnout korutinu.
func stop() -> void:
	finished = true
	tick.emit()
	for sig: Signal in [Hra.dialog, Hra.screen_requested, Hra.died, Hra.day_started]:
		for c in sig.get_connections():
			if (c.callable as Callable).get_object() == self:
				sig.disconnect(c.callable)

## Jeden snímek: robot se rozhodne a hra udělá krok.
func frame() -> void:
	if finished:
		return
	if hud and not hud.stack.is_empty():
		_windows()
		return
	tick.emit()
	if Hra.s and Hra.running:
		Hra.step(dt)
	if not _dialog.is_empty():
		var d := _dialog
		_dialog = {}
		_answer(d)

func note(text: String) -> void:
	print(text)

func problem(text: String) -> void:
	if not _reported.has(text):
		_reported[text] = true
		problems.append("den %d: %s" % [s.day, text])
		note("PROBLÉM den %d: %s" % [s.day, text])
		if dump != "": # stav k ladění
			FileAccess.open("%s/p%d.sav" % [dump, problems.size()], FileAccess.WRITE).store_var(s.to_dict())

# ---------------------------------------------------------------- okna a dialogy

## Vybere odpověď: přijmout, pustit nahoru, jinak první dostupnou, která není odmítnutí.
func _pick_option(who: String, options: Array) -> int:
	var prefer := ["Pustit nahoru", "Přijmout", "Světlo (1 kláda)", "Boční dvířka", "Po rampě", "Kancelář", "Sklep", "Říct to", "Nářadí", "Jídlo: dáš",
		"Dáme balík", "Požární", "Sklad na", "Výzkumný", "Domů", "Nahoru", "Zkusíme"]
	for p: String in prefer:
		for i in options.size():
			var o: Dictionary = options[i]
			if String(o.label).begins_with(p) and String(o.get("reason", "")) == "":
				return i
	for i in options.size():
		var o: Dictionary = options[i]
		if String(o.get("reason", "")) == "" and not String(o.label).begins_with("Odmít"):
			return i
	return -1

func _answer(d: Dictionary) -> void:
	var options: Array = d.get("options", [])
	var i := _pick_option(String(d.get("who", "")), options)
	if i < 0:
		return
	if verbose:
		note("  dialog %s → %s" % [d.who, options[i].label])
	(options[i].run as Callable).call()

func _windows() -> void:
	var w: UiWindow = hud.top()
	var path: String = (w.get_script() as Script).resource_path.get_file()
	match path:
		"dialog_view.gd":
			var data: Dictionary = w.get("data")
			var i := _pick_option(String(data.get("who", "")), data.get("options", []))
			if i < 0:
				w.close()
			else:
				if verbose:
					note("  dialog %s → %s" % [data.who, data.options[i].label])
				w.call("choose", i)
		"story_view.gd":
			note("  obraz „%s“ (%d stran)" % [w.get("scene_key"), (w.get("pages") as Array).size()])
			w.close()
		"morning_view.gd", "death_view.gd":
			if path == "death_view.gd" and w.has_method("proceed"):
				w.call("proceed")
			w.close()
		_:
			w.close()

# ---------------------------------------------------------------- hlavní smyčka

func _run() -> void:
	await tick
	while not finished:
		_gen = s.get_instance_id()
		_decisions += 1
		if Escape.active(s) and s.phase == "day":
			await _escape()
		elif s.phase == "night":
			await _sleep()
		elif s.phase == "sleep":
			await wait("spánek")
		else:
			var before := _waited
			await _day_step()
			if _waited == before: # nic neudělal: uplyne krok
				await wait("bezradnost: " + _goal_key.get_slice(":", 0))

func alive() -> bool:
	return not finished and s.get_instance_id() == _gen

func wait(label := "čekání") -> void:
	_label = label
	_waited += 1
	spent[label] = float(spent.get(label, 0.0)) + dt
	if _goal_key != "" and s.phase == "day":
		day_goals[_goal_key] = float(day_goals.get(_goal_key, 0.0)) + dt
	await tick
	if not alive():
		return
	_reflexes()

## Co hráč udělá mimochodem: odežene krysu a nají se.
func _reflexes() -> void:
	if s.phase == "sleep" or Escape.active(s):
		return
	if Hra.current == null and s.player.deck == "" and s.player.pose != "climb":
		for t in s.threats:
			if t.hp > 0 and Vector2(t.pos.x - s.player.pos.x, t.pos.z - s.player.pos.z).length() < 1.3 and float(s.flags.get("swing_t", 0.0)) <= 0.0:
				for a in Hra.collect_actions():
					if a.id == "swing":
						Hra.begin(a)
						break
				break
	if s.player.food < 60.0:
		_eat()

func _eat() -> bool:
	for k: String in ["brambory", "korinky", "pecene", "maso", "konzervy"]:
		if s.count(k) > 0 and s.player.food < Balance.FOOD[k][1]:
			if Survival.eat(s, k) == "":
				_eaten += 1
				return true
	return false

# ---------------------------------------------------------------- deník

func _on_day(report: Array) -> void:
	var total := 0.0
	var parts: Array[String] = []
	var keys := spent.keys()
	keys.sort_custom(func(a: String, b: String) -> bool: return spent[a] > spent[b])
	for k: String in keys:
		total += spent[k]
		if spent[k] >= 5.0:
			parts.append("%s %d" % [k, int(spent[k])])
	var stock: Array[String] = []
	for k: String in Balance.GOODS:
		if have(k) > 0:
			stock.append("%s %d" % [k, have(k)])
	var people: Array[String] = []
	for p in People.here(s):
		people.append("%s(%d)" % [p.id, int(p.mood)])
	var decks := s.decks.filter(func(d: Dictionary) -> bool: return d.built).size()
	note("=== RÁNO DNE %d === zdraví %d sytost %d | plošin %d | obrana %d | lidé %d: %s" % [s.day, s.player.health, s.player.food, decks, Defense.points(s), People.count_here(s), ", ".join(people)])
	note("  zásoby: " + ", ".join(stock))
	note("  včera (s): %s | volný čas %d | jídel %d" % [", ".join(parts), int(spent.get("volno", 0)), _eaten])
	for line: Variant in report:
		note("  zpráva: " + str(line))
	var g := Hra.goal()
	note("  cíl: %s – %s" % [g.get("title", "?"), g.get("text", "")])
	for key: String in day_goals:
		if day_goals[key] > 0.8 * s.day_length() and not ["Osada", "Noc", "klidná rána", "Klidná rána", "Maják svítí"].any(func(w: String) -> bool: return key.contains(w)):
			problem("zaseknutí, celý den stejný cíl – " + key)
	day_goals = {}
	spent = {}
	_eaten = 0
	if s.day > end_day:
		finished = true
	if stop_after == "finale" and StoryBeacon.done(s) or stop_after == "pristav" and int(StoryBeacon.state(s).haven_done) > 0 \
			or stop_after == "kapitoly" and int(StoryDepot.state(s).stage) == 4 and int(StoryBeacon.state(s).haven_done) > 0:
		finished = true

func story_summary() -> String:
	return "maják %d (hotovo den %d, přístav den %d), rádio %d, třetí hlas %d, sklad %d" % [StoryBeacon.state(s).stage, StoryBeacon.state(s).done_day,
		StoryBeacon.state(s).haven_done, StoryRadio.state(s).stage, StoryVoice.state(s).stage, StoryDepot.state(s).stage]

# ---------------------------------------------------------------- chůze a akce

func flat(a: Vector3, b: Vector3) -> float:
	return Vector2(a.x - b.x, a.z - b.z).length()

## Dojde na místo; false = nejde to (a zapíše problém).
func walk(deck: String, pos: Vector3, tol := 0.2) -> bool:
	var tries := 0
	while alive():
		if s.phase == "sleep":
			return false
		if s.player.pose == "climb":
			Climb.advance(s, dt)
			await wait("chůze")
			continue
		if s.player.deck == deck and flat(s.player.pos, pos) <= tol:
			return true
		var path := Nav.find_path(s, s.player.deck, s.player.pos, deck, pos)
		if path.is_empty() or tries > 4:
			if s.player.deck == deck and flat(s.player.pos, pos) <= maxf(tol, 0.8):
				return true
			problem("chůze: z %s %s na %s %s nevede cesta" % [_where(s.player.deck), _v(s.player.pos), _where(deck), _v(pos)])
			return false
		tries += 1
		for wp: Dictionary in path:
			if not alive() or s.phase == "sleep":
				return false
			if wp.kind == "ladder":
				if not await climb(wp.deck):
					break
				continue
			var slow := 0
			while alive() and flat(s.player.pos, wp.pos) > 0.06:
				if Hra.current:
					await wait("chůze")
					continue
				var before: Vector3 = s.player.pos
				var dir := Vector2(wp.pos.x - before.x, wp.pos.z - before.z)
				var step := minf(Survival.speed(s) * dt, dir.length())
				var parts := maxi(1, ceili(step / 0.12))
				for i in parts:
					var r := Nav.move(s, s.player.deck, s.player.pos, dir.normalized() * step / parts)
					s.player.pos = r.pos
					s.player.deck = r.deck
				slow = slow + 1 if flat(before, s.player.pos) < step * 0.3 else 0
				await wait("chůze")
				if slow > 8 or s.phase == "sleep":
					break
			if slow > 8:
				if Escape.active(s) and await act("utek_log", "chůze") == "":
					break
				break
		if s.player.deck == deck and flat(s.player.pos, pos) <= tol:
			return true
		var last: Dictionary = path.back()
		if s.player.deck == deck and flat(s.player.pos, last.pos) <= 0.1:
			return true
	return false

func _where(deck: String) -> String:
	return "zem" if deck == "" else deck

func _v(p: Vector3) -> String:
	return "(%.2f, %.2f)" % [p.x, p.z]

## Přeleze žebřík na zadané patro.
func climb(to_deck: String) -> bool:
	while alive() and s.player.pose == "swing": # po úderu klackem chvíli nejde nic jiného
		await wait("obrana před krysou")
	for l in Nav.ladders_near(s, s.player.deck, s.player.pos):
		if l.to_deck != to_deck:
			continue
		var id := "climb_%s_%s" % [l.deck, "up" if l.up else "down"]
		if await act(id, "lezení") != "":
			return false
		while alive() and s.player.pose == "climb":
			Climb.advance(s, dt)
			await wait("lezení")
		return s.player.deck == to_deck
	return false

## Spustí akci z nabídky a počká, až doběhne. "" = hotovo, jinak důvod, proč to nešlo.
func act(id: String, label := "akce") -> String:
	var seen: Array[String] = []
	for a in Hra.collect_actions():
		seen.append(a.id)
		if a.id == id or (id.ends_with(":") or id.ends_with("_")) and a.id.begins_with(id):
			if not a.ok():
				return a.reason
			if Hra.current:
				return "Něco dělám."
			var run := a
			Hra.begin(run)
			while alive() and Hra.current == run:
				await wait(label)
			return ""
	return "nic (nabídka: %s)" % ", ".join(seen)

func go_deck(deck: String, near := Vector3.INF) -> bool:
	var d := s.deck(deck)
	# bez cíle stačí vylézt: místo hned u žebříku nebo lávky (uprostřed paluby může stát nábytek)
	return await walk(deck, Nav.mouth_point(s, deck, d.link.b) if near == Vector3.INF else near, 0.3)

func go_item(item_id: String) -> bool:
	var e := s.find_item(item_id)
	if e.is_empty():
		return false
	var at := Furniture.stand_point(s, e.deck.id, item_id)
	if at == Vector3.INF:
		problem("k nábytku %s (%s na %s) se nedá postavit" % [item_id, e.item.type, e.deck.id])
		return false
	return await walk(e.deck.id, at, 0.25)

## Místo cíle → patro.
func deck_of(at: Vector3) -> String:
	if at.y < 1.0:
		return ""
	var best := ""
	var bd := INF
	for d in s.decks:
		if d.built:
			var r: Rect2 = d.rect
			var p := Vector2(at.x, at.z)
			var dist := p.distance_to(p.clamp(r.position, r.end)) + absf(d.y - at.y) * 3.0
			if dist < bd:
				bd = dist
				best = d.id
	return best

func ground(site: String) -> Vector3:
	return beside(Gather.site_pos(s, site) if Gather.SITES.has(site) else Story.ground(WorldMap.SITES[site]))

## K pevné věci (auto, kůlna) se chodí k jejímu kraji, ne doprostřed.
func beside(at: Vector3) -> Vector3:
	var p := Nav._free_point(s, "", Vector2(at.x, at.z))
	return Vector3(p.x, 0, p.y)

func go_home() -> bool:
	return await go_deck("p1") if s.player.deck == "" else true

# ---------------------------------------------------------------- zásoby

func shelves() -> Array[Dictionary]:
	return s.items_of("shelf")

func saw_data(key: String) -> int:
	var saw := Marta.get_saw(s)
	return 0 if saw.is_empty() else int(saw.item.data.get(key, 0))

## Všechno, co osada má: batoh, regály a hromádka prken u kozlíku.
func have(k: String) -> int:
	return Survival.total(s, k) + (saw_data("planks") if k == "prkna" else 0)

## Dostane do batohu aspoň n kusů (z regálu, od kozlíku, nebo si je obstará).
func fetch(k: String, n: int) -> bool:
	if s.count(k) >= n:
		return true
	if have(k) < n and not await produce(k, n):
		return false
	for e in shelves():
		var lack := n - s.count(k)
		if lack <= 0:
			break
		if int(e.item.data.goods.get(k, 0)) > 0:
			if not await go_item(e.item.id):
				return false
			Survival.take(s, e.item.id, k, lack)
			await wait("regál")
	if k == "prkna" and s.count(k) < n and saw_data("planks") > 0:
		var saw := Marta.get_saw(s)
		if await go_item(saw.item.id):
			var why := await act("marta_planks", "regál")
			if why != "":
				problem("prkna u kozlíku nejdou vzít: " + why)
	return s.count(k) >= n

func fetch_all(cost: Dictionary) -> bool:
	for k: String in cost:
		if not await fetch(k, int(cost[k])):
			return false
	# odběr jedné suroviny nesmí ubrat jiné
	return s.missing(cost).is_empty()

## Obstará suroviny, dokud jich osada nemá aspoň n. Vrací false, když teď není kde.
func produce(k: String, n: int, depth := 0) -> bool:
	if have(k) >= n:
		return true
	match k:
		"klady":
			return await _logs(n - have("klady") + s.count("klady"))
		"prkna":
			return await _planks(n)
		"hlina", "kameny", "sud", "vedro", "dynamo":
			pass
	var sites: Array = Gather.SITES.keys()
	for i in Gather.junk_spots(s).size():
		sites.append("junk:%d" % i)
	sites.sort_custom(func(a: String, b: String) -> bool:
		return flat(s.player.pos, Gather.site_pos(s, a)) < flat(s.player.pos, Gather.site_pos(s, b)))
	for site: String in sites:
		if have(k) >= n or not alive() or s.phase != "day" or s.day_part() > 0.65:
			break
		if Gather.loot(s, site).has(k) and Gather.available(s, site).ok:
			await visit(site)
	if have(k) < n and depth == 0:
		await _trade_for(k, n)
	return have(k) >= n

func visit(site: String) -> bool:
	if not await walk("", beside(Gather.site_pos(s, site)), 0.5):
		return false
	var why := await act("site:" + site, "výpravy")
	if why != "" and Gather.available(s, site).ok:
		problem("místo %s nejde sebrat: %s" % [site, why])
	return why == ""

## Nasbírá na hromadách, dokud nemá n klád v batohu.
func _logs(n: int) -> bool:
	while alive() and s.count("klady") < n and s.phase == "day" and s.day_part() < 0.8:
		var best := -1
		var bd := INF
		for i in s.piles.size():
			var p := WorldMap.LOG_PILES[i]
			var d := Vector2(s.player.pos.x, s.player.pos.z).distance_to(p)
			if s.piles[i] > 0 and d < bd:
				bd = d
				best = i
		if best < 0:
			return false
		var q := WorldMap.LOG_PILES[best]
		if not await walk("", Vector3(q.x, 0, q.y), 0.7):
			return false
		var idle := 0.0
		while alive() and s.count("klady") < n and s.piles[best] > 0 and s.phase == "day" and idle < 20.0:
			if s.day_part() >= 0.8 or flat(s.player.pos, Vector3(q.x, 0, q.y)) > Gather.PILE_REACH:
				break
			idle += dt
			await wait("sběr klád")
		if idle >= 20.0:
			problem("na hromadě %d se nesbírá" % best)
			return false
	return s.count("klady") >= n

## Prkna řeže Marta: dostane klády a počká se na ni.
func _planks(n: int) -> bool:
	var saw := Marta.get_saw(s)
	if saw.is_empty() or s.person("marta").get("state", "") != "here":
		return false
	var rounds := 0
	while alive() and have("prkna") < n and s.phase == "day" and rounds < 6:
		rounds += 1
		var need := ceili((n - have("prkna")) / 2.0)
		if saw_data("logs") < need:
			var extra := mini(need - saw_data("logs"), 12)
			if s.count("klady") == 0 and not await fetch("klady", mini(extra, _log_supply())):
				if s.count("klady") == 0 and saw_data("logs") == 0:
					return false
			if s.count("klady") > 0:
				if not await go_item(saw.item.id):
					return false
				var why := await act("marta_logs", "regál")
				if why != "":
					problem("Martě nejdou dát klády: " + why)
					return false
		var before := have("prkna")
		var quiet := 0.0
		while alive() and have("prkna") < n and saw_data("logs") > 0 and s.phase == "day" and quiet < 40.0:
			if have("prkna") != before:
				before = have("prkna")
				quiet = 0.0
			quiet += dt
			await wait("čekání na Martu")
		if quiet >= 40.0:
			problem("Marta neřeže (práce %s, klády %d)" % [s.person("marta").job, saw_data("logs")])
			return false
	return have("prkna") >= n

func _log_supply() -> int:
	var n := have("klady")
	for p in s.piles:
		n += p
	return n

func _trade_for(k: String, n: int) -> void:
	if not Trader.here(s) or s.day_part() > 0.8:
		return
	for o in Trader.offers(s):
		if not o.get.has(k):
			continue
		var tries := 0
		while alive() and have(k) < n and tries < 3:
			tries += 1
			var left := 0
			for now in Trader.offers(s):
				if now.id == o.id:
					left = now.left
			if left <= 0:
				break
			for g: String in o.give:
				if s.count(g) < int(o.give[g]):
					if g in ["brambory"] and have(g) - int(o.give[g]) < 2:
						return
					if have(g) < int(o.give[g]) and not await produce(g, int(o.give[g]), 1):
						return
					if not await fetch(g, int(o.give[g])):
						return
			if not await walk("", Trader.POS, 0.8):
				return
			var why := await act("trade", "obchod")
			if why != "":
				problem("obchod: " + why)
				return
			if hud and not hud.stack.is_empty():
				hud.top().call("trade", o.id)
			elif Trader.trade(s, o.id) != "":
				return
			await wait("obchod")

## Uloží přebytky do regálu; v batohu nechá trochu jídla a vědro.
func stash() -> void:
	if shelves().is_empty():
		return
	var e: Dictionary = shelves()[0]
	var keep := {"vedro": 1, "voda": 1, "konzervy": 1, "sud": 1, "dynamo": 1, "kameny": 1, "hlina": 1, "leky": 9}
	if not await go_item(e.item.id):
		return
	for k: String in s.bag.keys():
		var extra := s.count(k) - int(keep.get(k, 0))
		if extra > 0:
			Survival.store(s, e.item.id, k, extra)
	await wait("regál")

# ---------------------------------------------------------------- stavby

func ordered(type: String) -> int:
	return s.orders.filter(func(o: Dictionary) -> bool: return o.get("type", "") == type and o.kind == "item").size()

func count_items(type: String) -> int:
	return s.items_of(type, false).size()

func marta_here() -> bool:
	return s.person("marta").get("state", "") == "here"

## Objedná kus u Marty na první plošině, kam se vejde; když nikam, objedná další plošinu.
func order(type: String, deck_first := "") -> bool:
	if not marta_here():
		return false
	var decks := s.decks.filter(func(d: Dictionary) -> bool: return d.built)
	decks.reverse() # nové plošiny mají víc místa; dílnu nech na příběh
	if deck_first != "":
		decks.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.id == deck_first and b.id != deck_first)
	for d: Dictionary in decks:
		var spot := Furniture.free_spot(s, d.id, type)
		if spot.is_empty():
			continue
		var why := Work.order_item(s, type, d.id, spot.cell, spot.rot)
		if why == "":
			note("  objednáno: %s na %s (den %d)" % [Balance.FURNITURE[type].name, d.id, s.day])
			return true
	return new_deck()

func new_deck(y := 3.2) -> bool:
	if s.orders.any(func(o: Dictionary) -> bool: return o.kind == "deck"):
		return false
	var trees := WorldMap.trees().filter(func(t: Dictionary) -> bool: return t.build)
	trees.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return (a.pos as Vector2).distance_to(WorldMap.MAIN_TREE) < (b.pos as Vector2).distance_to(WorldMap.MAIN_TREE))
	var froms: Array[String] = ["ground"]
	for d in s.decks:
		if d.built:
			froms.append(d.id)
	var why := ""
	for size: float in [4.0, 3.5, 3.0, 2.5]:
		for t: Dictionary in trees:
			if s.decks.any(func(d: Dictionary) -> bool: return d.tree == t.id and absf(d.y - y) < 0.1):
				continue
			for anchor: Array in [["center", 0], ["edge", 0], ["edge", 1], ["edge", 2], ["edge", 3], ["corner", 0], ["corner", 1], ["corner", 2], ["corner", 3]]:
				for from in froms:
					var spec := {"tree": t.id, "y": y, "size": Vector2(size, size), "anchor": anchor[0], "side": anchor[1], "from": from, "kind": ""}
					var p := Decks.propose(s, spec)
					if not p.ok:
						why = p.reason
						continue
					if Work.order_deck(s, spec) == "":
						note("  objednána plošina %s×%s u %s z %s, výška %s, cena %s (den %d)" % [size, size, t.id, from, y, p.cost, s.day])
						return true
	problem("žádnou další plošinu nejde navrhnout: " + why)
	return false

## Obstará materiál na první nehotovou zakázku, na kterou chybí.
func supply_orders() -> bool:
	if not marta_here():
		return false
	for o: Dictionary in s.orders:
		if o.worker != "":
			continue
		var cost := Work.cost_of(s, o)
		var missing := Work.available(s, cost)
		if missing.is_empty():
			continue
		for k: String in missing:
			if await produce(k, int(cost[k])):
				return true
	return false

## Počká, až lidé něco udělají z fronty.
func wait_orders() -> bool:
	if s.orders.is_empty() or not marta_here() or not s.orders.any(func(o: Dictionary) -> bool: return o.worker != ""):
		return false
	await go_home()
	var n := s.orders.size()
	var t := 0.0
	while alive() and s.orders.size() == n and s.phase == "day" and t < 30.0 and s.player.food > 40.0:
		t += dt
		await wait("volno")
	return true

func furnish(type: String) -> void:
	# odpočinek a útulnost
	if count_items(type) == 0:
		order(type)

# ---------------------------------------------------------------- noc

func _sleep() -> void:
	await walk("p1", Nav.mouth_point(s, "p1", s.deck("p1").link.b), 0.3)
	var cot := Day.player_cot(s)
	if not cot.is_empty():
		await go_item(cot.item.id)
	var why := await act("sleep", "noc")
	if why != "":
		problem("nejde jít spát: " + why)
		await wait("noc")
		return
	while alive() and s.phase == "sleep":
		await wait("spánek")

# ---------------------------------------------------------------- útěk

func _escape() -> void:
	var u: Dictionary = s.flags.utek
	if u.intro:
		Escape.end_intro(s)
		await wait("útěk")
		return
	var g := Hra.goal()
	dt = 0.05
	if verbose and _decisions % 2000 == 0:
		note("  útěk %s úsek %d hráč %s %s cíl %s %s hlídka %s" % [u.stage, u.sec, _v(s.player.pos), _where(s.player.deck), g.text, _v(g.at), u.patrol])
	match String(u.stage):
		"run":
			if Escape.log_near(s) and Escape.progress(Vector2(s.player.pos.x, s.player.pos.z)).seg <= 1 and s.player.pos.x < -18.4:
				await act("utek_log", "útěk")
			if u.patrol == "go":
				var h := Escape.hide_tree()
				if not Escape.hidden(s):
					var spot := Nav.mouth_point(s, "", Vector3(h.x, 0, h.y))
					await walk("", spot, 0.7)
				await wait("útěk")
			else:
				await _toward(g.at)
		"planks":
			await _toward(g.at)
		"build":
			await walk("", s.deck("p1").link.a, 0.6)
			var why := await act("utek_build", "útěk")
			if why != "":
				problem("útěk: plošinu nejde postavit: " + why)
		"climb":
			await walk("", Nav.mouth_point(s, "", s.deck("p1").link.a), 0.5)
			if not await climb("p1"):
				await wait("útěk")
		_:
			await wait("útěk")
	if not Escape.active(s) or s.phase != "day":
		dt = 0.1

## Jeden krůček po cestě k bodu na zemi.
func _toward(at: Vector3) -> void:
	var target := Nav.mouth_point(s, "", at)
	var path := Nav.find_path(s, "", s.player.pos, "", target)
	var aim: Vector3 = target if path.is_empty() else path[0].pos
	var dir := Vector2(aim.x - s.player.pos.x, aim.z - s.player.pos.z)
	if dir.length() > 0.02:
		var before: Vector3 = s.player.pos
		var step := minf(Survival.speed(s) * dt, dir.length())
		var r := Nav.move(s, "", s.player.pos, dir.normalized() * step)
		s.player.pos = r.pos
		await wait("útěk")
		if flat(before, s.player.pos) < step * 0.3 and Escape.log_near(s):
			await act("utek_log", "útěk")
	else:
		await wait("útěk")

# ---------------------------------------------------------------- den

func _day_step() -> void:
	var g := Hra.goal()
	if g.is_empty():
		problem("karta cíle je prázdná")
	else:
		_goal_key = "%s: %s" % [g.title, g.text]
		if verbose:
			note("  [%d %.0f%%] cíl %s – %s" % [s.day, s.day_part() * 100, g.title, g.text])
	if s.player.food < 60.0 and not _eat() and s.player.food < 55.0:
		if await _find_food():
			return
	if s.player.health < 40.0 or s.day_part() > 0.86:
		await go_home()
		if not await _deck_chores():
			await _rest()
		return
	if Survival.overloaded(s) and not shelves().is_empty():
		await stash()
		return
	_roles()
	# pravidelná údržba má přednost jen tam, kde karta cíle mlčí
	if int(g.get("order", 130)) >= 60 and await _upkeep():
		return
	if not g.is_empty() and g.title != "Osada":
		if await _follow(g):
			return
	if await _chores():
		return
	await _rest()

func _rest() -> void:
	await go_home()
	if s.phase != "day":
		return
	var t := 0.0
	while alive() and s.phase == "day" and t < 5.0:
		t += dt
		await wait("volno")
	if s.day_part() >= 0.9 and alive():
		await act("end_day", "noc")

func _find_food() -> bool:
	for k: String in ["konzervy", "maso", "korinky", "pecene", "brambory"]:
		if Survival.stored(s, k) > 0 and s.player.food < Balance.FOOD[k][1]:
			if await fetch(k, 1):
				return _eat()
	for site: String in ["taboriste", "potok_konzerva", "potok_korinky", "boruvky", "autobus"]:
		if s.day_part() < 0.72 and Gather.available(s, site).ok:
			await visit(site)
			_eat()
			return true
	return false

## Splnit to, co říká karta cíle. false = teď to nejde.
func _follow(g: Dictionary) -> bool:
	match String(g.title):
		"Zranění", "Noc":
			await _rest()
			return true
		"Hlad":
			if _eat():
				return true
			return await _find_food()
		"Těžký batoh":
			await stash()
			return true
		"Osivo":
			return await visit("potok_osivo")
		"Oheň":
			if s.count("kameny") < 1:
				return await visit("kameny")
			if not await fetch("klady", 1):
				return false
			await go_deck("p1")
			return await _report(await act("hearth", "stavění"), "ohniště")
		"Marta":
			await walk("", g.at, 0.9)
			return await _report(await act("marta_talk", "hovor"), "Marta")
		"Postel":
			if s.flags.get("beds_done", false):
				if s.orders.any(func(o: Dictionary) -> bool: return o.get("type", "") == "cot"):
					return await wait_orders()
				return order("cot")
			if s.person("marta").get("state", "") == "here":
				if s.count("klady") > 0 or have("prkna") < Fire.BED_PLANKS:
					if have("prkna") < Fire.BED_PLANKS:
						return await _planks(Fire.BED_PLANKS)
				await go_home()
				await wait("čekání na Martu")
				return true
			await _light_fire()
			return false
		"Střecha":
			if s.count("plachty") < 1:
				if not await fetch("plachty", 1):
					return false
				return true
			if not await fetch_all({"klady": 2, "plachty": 1}):
				return false
			await go_deck("p1")
			return await _report(await act("roof", "stavění"), "střecha")
		"Záhonek":
			if count_items("planter") == 0:
				if have("hlina") < 1:
					return await visit("hlina")
				if not await fetch_all(Garden.PLANTER_COST):
					return false
				await go_deck("p1")
				var why := await act("build_planter", "stavění")
				if why != "":
					return order("planter") or await _report(why, "záhonek")
				return true
			return false
		"Zásoby":
			if ordered("shelf") == 0:
				return order("shelf", "p1")
			return await supply_orders() or await wait_orders()
		"Voda":
			if not s.flags.get("sud", false):
				return await visit("sud")
			if int(s.stock.get("collector", 0)) > 0:
				if count_items("collector") > 0 or s.orders.any(func(o: Dictionary) -> bool: return o.get("type", "") == "collector"):
					return await wait_orders()
				return order("collector")
			if not await fetch_all(Garden.COLLECTOR_COST):
				return false
			await go_deck("p1")
			var why := await act("build_collector", "stavění")
			if why != "":
				for d in s.decks:
					if d.built and d.id != "p1":
						await go_deck(d.id)
						why = await act("build_collector", "stavění")
						if why == "":
							break
			return await _report(why, "sběrač") or order("collector")
		"Jídlo pro ostatní", "Jídlo":
			if Gather.available(s, "taboriste").ok and g.text.contains("tábořiště"):
				return await visit("taboriste")
			return await _feed()
		"Host":
			var p := People.guest(s)
			if p.is_empty():
				return false
			if People.accept_reason(s) != "" and p.get("talked", false):
				return false
			await walk(p.deck, p.pos, 1.0)
			var why := await act("talk_" + String(p.id), "hovor")
			return await _report(why, "host")
		"Chybí lůžko":
			if ordered("bunk") == 0:
				return order("bunk")
			return await supply_orders() or await wait_orders()
		"Výprava":
			return await visit("kulna")
		"Elektřina":
			return await visit("dynamo")
		"Součástky":
			return await visit("dodavka")
		"Vodní kolo":
			if not await fetch_all(Energy.WHEEL_COST):
				return false
			await walk("", Energy.wheel_pos(), 0.9)
			return await _report(await act("wheel", "stavění"), "vodní kolo")
		"Posil obranu":
			return await _defend(Defense.raid_strength(s.day))
		"Světlo pro ostatní":
			return await _beacon()
		"Přístav v korunách":
			return await _haven()
		"Pětka z autobusu":
			return await _radio()
		"Dar od sousedů":
			await walk("", StoryRadio.DROP, 0.8)
			return await _report(await act("story_gift", "příběh"), "dar")
		"Třetí hlas":
			return await _voice()
		"Ticho ve skladu":
			return await _depot()
	problem("neznámý cíl „%s“" % g.title)
	return false

func _report(why: String, what: String) -> bool:
	if why == "":
		return true
	if not why.begins_with("Chybí"):
		problem("%s: %s" % [what, why])
	return false

# ---------------------------------------------------------------- údržba

func _light_fire() -> bool:
	for f in s.items_of("fire"):
		if float(f.item.data.fuel) < 0.3:
			if not await fetch("klady", 1):
				return false
			await go_item(f.item.id)
			return await act("fuel:" + f.item.id, "přikládání") == ""
	return false

func _upkeep() -> bool:
	# oheň: kouř pro Martu, večer pro lidi
	if not s.items_of("fire").is_empty() and (s.person("marta").is_empty() or s.day_part() > 0.8 and not People.here(s).is_empty()):
		if await _light_fire():
			return true
	if await _garden():
		return true
	# obrana před nájezdem
	for ahead in Defense.NOTICE + 1:
		var day := s.day + ahead
		if s.day >= Defense.UNLOCK_DAY and Defense.raid_day(day) and Defense.points(s) < Defense.raid_strength(day):
			if await _defend(Defense.raid_strength(day)):
				return true
	# jídlo pro lidi na dnešek a zítřek
	if s.day >= 3 and People.portions(s) < People.count_here(s) and not shelves().is_empty():
		if await _feed():
			return true
	return false

func _defend(need: int) -> bool:
	if Defense.points(s) >= need:
		return false
	for key: String in Defense.PARTS:
		var part: Dictionary = Defense.PARTS[key]
		var built: bool = s.defense.has(key)
		if built and int(s.defense[key]) >= int(part.points):
			continue
		if not await fetch_all(part.repair if built else part.cost):
			continue
		if not await walk("", Defense.spot(s, key), 0.6):
			continue
		var why := await act("defense_" + key, "obrana")
		if why != "":
			problem("obrana %s: %s" % [key, why])
			continue
		return true
	return false

## Porce do regálu: ulož, co máš, upeč brambory, zajdi pro konzervy.
func _feed() -> bool:
	if shelves().is_empty():
		return false
	var spare := 0
	for k: String in Balance.PORTIONS:
		spare += maxi(0, s.count(k) - (1 if k == "konzervy" else 0))
	if spare > 0:
		await stash()
		return true
	if s.day_part() < 0.6:
		for site: String in ["taboriste", "potok_konzerva", "autobus"]:
			if Gather.available(s, site).ok and s.player.food > 30.0:
				await visit(site)
				return true
	var pots := s.items_of("cauldron")
	var fires := s.items_of("fire")
	var raw := have("brambory")
	var keep := count_items("planter") if have("osivo") < 1 else 0
	if raw > keep and not fires.is_empty():
		if not await fetch("brambory", mini(raw - keep, 6)):
			return false
		await _light_fire()
		var e: Dictionary = pots[0] if not pots.is_empty() else fires[0]
		await go_item(e.item.id)
		var cooked := false
		while alive() and s.count("brambory") > 0:
			var why := await act("cook:", "vaření")
			if why != "":
				if why.begins_with("Pod kotlíkem"):
					await _light_fire()
					if fires[0].item.data.fuel > 0.0:
						await go_item(e.item.id)
						why = await act("cook:", "vaření")
				if why != "":
					break
			cooked = true
			await wait("vaření")
		if cooked:
			await stash()
		return cooked
	return false

func _garden() -> bool:
	for e in s.items_of("planter"):
		var data: Dictionary = e.item.data
		var id: String = e.item.id
		var want := ""
		if data.planted and data.grow >= 1.0:
			want = "harvest:"
		elif not data.planted and (have("osivo") > 0 or have("brambory") > 0):
			var k := "osivo" if have("osivo") > 0 else "brambory"
			if not await fetch(k, 1):
				continue
			want = "plant_%s:" % k
		elif data.planted and not data.watered and have("vedro") > 0:
			if s.count("voda") < 1:
				var got := false
				for c in s.items_of("collector"):
					if c.item.data.water > 0 and s.count("vedro") > 0:
						await go_item(c.item.id)
						got = await act("take_water:" + c.item.id, "záhonek") == ""
						break
				if not got and s.day_part() < 0.6 and Gather.available(s, "potok_voda").ok and data.grow < 0.5:
					got = await visit("potok_voda")
				if not got:
					continue
			want = "water:"
		if want == "":
			continue
		if not await go_item(id):
			continue
		var why := await act(want + id, "záhonek")
		if why == "":
			return true
	return false

func _roles() -> void:
	for p in People.here(s):
		if p.id == "marta":
			continue
		var want: String = {"jirka": "drevo", "vera": "kuchyne", "ruzena": "zahrada", "ota": "hlidka", "lenka": "hlidka", "bohous": "drevo", "kaja": "zahrada"}.get(p.id, "lov")
		if want == "lov" and (p.id == "hruby"):
			want = "sber"
		if p.role != want:
			var why := Roles.set_role(s, p.id, want)
			if why != "":
				problem("role %s %s: %s" % [p.id, want, why])

# ---------------------------------------------------------------- volná strategie

func _chores() -> bool:
	if s.day_part() < 0.6 and s.day >= 3 and not _trips.has(s.day) and s.player.food > 45.0:
		_trips[s.day] = true
		await _trip()
		return true
	if marta_here() and s.day >= 3:
		if count_items("shelf") == 0:
			return order("shelf", "p1")
		if await supply_orders():
			return true
		if s.orders.size() < 3 and _plan():
			return true
	if await _electricity():
		return true
	# klády a prkna do zásoby
	if marta_here() and s.day_part() < 0.72:
		if have("prkna") < 30:
			if await _planks(mini(30, have("prkna") + 12)):
				return true
		if have("klady") < 16:
			if await _logs(mini(8, s.count("klady") + 8)):
				await stash()
				return true
		if s.count("klady") > 0 and not shelves().is_empty():
			await stash()
			return true
	return await wait_orders()

## Denní obchůzka míst, která stojí za to.
func _trip() -> void:
	for site: String in ["kameny", "plachta", "taboriste", "hlina", "sud", "dynamo", "dodavka", "kulna", "plot", "potok_konzerva", "vozik", "pristresek", "boruvky", "posed", "koryto", "autobus"]:
		if not alive() or s.phase != "day" or s.day_part() > 0.65:
			break
		if s.player.food < 45.0:
			if not _eat() and not await _find_food():
				break
		if Gather.available(s, site).ok and not (site == "kameny" and s.flags.has("ohniste")):
			await visit(site)
	for i in Gather.junk_spots(s).size():
		if alive() and s.phase == "day" and s.day_part() < 0.65 and not Gather.junk_spots(s).is_empty():
			var left := Gather.junk_spots(s)
			for j in 2:
				if Gather.available(s, "junk:%d" % j).ok:
					await visit("junk:%d" % j)
	if alive() and s.phase == "day":
		await go_home()
		await stash()

## Co ještě postavit. Vrací true, když něco objednal.
func _plan() -> bool:
	var total := People.count_here(s)
	var beds := 2 + 2 * count_items("bunk")
	var target := 6 if s.day < 12 else 8
	if s.day >= 4 and beds < mini(10, maxi(total + 1, mini(target, 3 + (s.day - 3)))):
		return order("bunk")
	if s.day >= 3 and count_items("planter") < (1 if s.day < 5 else 3) and have("hlina") + count_items("planter") > 0:
		return order("planter")
	if s.day >= 5 and count_items("collector") == 0 and have("sud") > 0:
		return order("collector")
	if s.day >= 5 and count_items("table") == 0:
		return order("table")
	if s.day >= 6 and count_items("chair") < 2 and count_items("table") > 0:
		return order("chair")
	if s.day >= 8 and count_items("shelf") < 2:
		return order("shelf")
	for d in s.decks:
		if d.built and not d.roof and d.items.any(func(it: Dictionary) -> bool: return it.type == "bunk" or it.type == "cot"):
			if Decks.roof_why_not(s, d.id) == "" and have("plachty") > 0 and not s.orders.any(func(o: Dictionary) -> bool: return o.kind == "roof"):
				return Work.order_roof(s, d.id) == ""
	return false

## Po vodním kole: lampa, baterie a kabely.
func _electricity() -> bool:
	if not Energy.unlocked(s) or not marta_here():
		return false
	var lamps := count_items("lamp")
	var want_lamps := 3 if StoryBeacon.done(s) else 1
	if lamps < 1 and ordered("lamp") == 0:
		return order("lamp", "p1")
	if count_items("battery") < 1 and ordered("battery") == 0:
		return order("battery", "p1")
	if lamps < want_lamps and ordered("lamp") == 0:
		return order("lamp")
	# zapojit: kolo → první lampa, ostatní kusy na nejbližší už zapojený
	var wired := {"kolo": true}
	for i in 4:
		for w in s.wires:
			if wired.has(w.a):
				wired[w.b] = true
			if wired.has(w.b):
				wired[w.a] = true
	var items := s.items_of("lamp") + s.items_of("battery")
	for e in items:
		var id: String = e.item.id
		if wired.has(id):
			continue
		var best := ""
		var bl := 999
		for other: String in wired:
			var l := Energy.wire_length(s, other, id)
			if l < bl:
				bl = l
				best = other
		var why := Energy.why_not_wire(s, best, id)
		if why != "":
			if why.begins_with("Chybí"):
				if not await produce("kabel", bl):
					continue
				if not await fetch("kabel", bl):
					continue
				why = Energy.why_not_wire(s, best, id)
			if why != "":
				continue
		why = Energy.connect_wire(s, best, id)
		if why != "":
			problem("kabel: " + why)
			return false
		note("  kabel %s → %s (%d m, den %d)" % [best, e.item.type, bl, s.day])
		return true
	return false

## Nejbližší dostupné místo na dílně v dosahu stavby.
func go_prop(pos: Vector3) -> bool:
	var deck := deck_of(pos)
	var d := s.deck(deck)
	var free := Nav.free_cells(d, Nav.boxes(s, d))
	var from := Nav.mouth_point(s, deck, d.link.b)
	var reach := Nav.flood(free, Vector2i(((Vector2(from.x, from.z) - d.rect.position) / Balance.CELL).floor()))
	var best := Vector3.INF
	for c: Vector2i in reach:
		var p: Vector2 = d.rect.position + (Vector2(c) + Vector2(0.5, 0.5)) * Balance.CELL
		var q := Vector3(p.x, d.y, p.y)
		if flat(q, pos) < flat(best, pos):
			best = q
	if best == Vector3.INF or flat(best, pos) > Balance.REACH:
		problem("ke stavbě z příběhu na %s se nedá dostat" % _v(pos))
		return false
	return await walk(deck, best, 0.1)

## Jako hráč v editoru: uvolní na dílně místo pro stavbu z příběhu.
func make_room() -> bool:
	for type: String in ["planter", "collector", "chair", "table", "stool", "lamp", "battery", "shelf", "bunk", "cot", "saw"]:
		for e in s.items_of(type):
			if e.deck.id == "p1" and Furniture.remove(s, e.item.id) == "":
				note("  uvolněno místo na dílně: %s (den %d)" % [Balance.FURNITURE[type].name, s.day])
				Hra.decks_changed.emit()
				if Story.has_room(s):
					return true
	problem("na dílně nejde uvolnit místo pro stavbu z příběhu")
	return false

## Kusy na zakázku před příběhem: lampa a baterie pro maják.
func _beacon() -> bool:
	var q := StoryBeacon.state(s)
	match int(q.stage):
		0:
			await walk("", ground("kulna"), 0.8)
			return await _report(await act("story_plan", "příběh"), "plán majáku")
		1:
			if not Story.has_room(s):
				return make_room()
			if not await fetch_all(StoryBeacon.MAST_COST):
				return false
			await go_prop(StoryBeacon.mast_pos(s))
			return await _report(await act("story_mast", "příběh"), "stožár")
		2:
			if StoryBeacon.lit_lamps(s) == 0 or StoryBeacon.batteries(s).is_empty():
				return await _electricity() or await supply_orders() or await wait_orders()
			if not await fetch_all(StoryBeacon.REFLECTOR_COST):
				return false
			await go_prop(StoryBeacon.mast_pos(s))
			return await _report(await act("story_reflector", "příběh"), "reflektor")
		4:
			if int(q.lit_day) > 0 or StoryBeacon.charge(s) < StoryBeacon.CHARGE:
				return false
			await go_prop(StoryBeacon.mast_pos(s))
			return await _report(await act("story_light", "příběh"), "maják")
	return false

func _haven() -> bool:
	if count_items("lamp") < 3 and ordered("lamp") == 0:
		return order("lamp")
	if await _electricity():
		return true
	if People.count_here(s) < 6 and count_items("bunk") < 2 and ordered("bunk") == 0:
		return order("bunk")
	return false

func _radio() -> bool:
	var q := StoryRadio.state(s)
	var radio := StoryRadio.pos(s)
	match int(q.stage):
		0:
			if not Story.has_room(s):
				return make_room()
			if not await fetch_all(StoryRadio.COST):
				return false
			await go_prop(StoryRadio.pos(s))
			return await _report(await act("story_radio", "příběh"), "rádio")
		1, 3:
			# dohoda se platí z batohu: nejdřív ji vzít z regálu, jinak by volal pořád dokola
			if int(q.stage) == 3 and not await fetch_all(StoryRadio.PACTS.food.cost) and not await fetch_all(StoryRadio.PACTS.tools.cost):
				return false
			await go_prop(radio)
			return await _report(await act("story_call", "příběh"), "volání")
		2:
			if not await fetch("plachty", 1):
				return false
			for k in StoryRadio.PARCEL_KEYS:
				var lack := StoryRadio.PARCEL_FOOD - StoryRadio.food_count(s)
				if lack > 0 and have(k) > 0:
					await fetch(k, mini(have(k), s.count(k) + lack))
			if StoryRadio.food_count(s) < StoryRadio.PARCEL_FOOD or s.count("plachty") < 1:
				return false
			await walk("", StoryRadio.DROP, 0.8)
			return await _report(await act("story_parcel", "příběh"), "balík")
	return false

func _voice() -> bool:
	var q := StoryVoice.state(s)
	var radio := StoryRadio.pos(s)
	if int(q.stage) == 1:
		await go_prop(radio)
		return await _report(await act("story_numbers", "příběh"), "čísla")
	if q.antennas.size() < StoryVoice.NEED:
		for m in StoryVoice.mounts(s):
			if not StoryVoice.antenna(s, m.tree).is_empty():
				continue
			if m.deck == "" and s.decks.filter(func(d: Dictionary) -> bool: return d.built).size() >= 3:
				continue
			if not await fetch_all(StoryVoice.COST):
				return false
			var t := WorldMap.tree(m.tree)
			if not await walk(m.deck, Nav.mouth_point(s, m.deck, m.pos), 0.3):
				continue
			var why := await act("story_antenna", "příběh")
			if why == "":
				return true
			problem("anténa %s na %s: %s (kmen %s, hráč %s)" % [m.tree, _where(m.deck), why, t.pos, _v(s.player.pos)])
		return false
	await go_prop(radio)
	return await _report(await act("story_focus", "příběh"), "zaměření")

func _depot() -> bool:
	var q := StoryDepot.state(s)
	match int(q.stage):
		1:
			if not await fetch("klady", 1):
				return false
			if s.player.food < 60.0:
				await _find_food()
			await walk("", StoryDepot.ROAD, 0.8)
			return await _report(await act("story_road", "příběh"), "cesta ke skladu")
		2:
			var id := StoryDepot.patient(s)
			if id == "":
				return false
			if s.count("leky") < 1 and not await fetch("leky", 1):
				return false
			var p := s.person(id)
			await walk(p.deck, p.pos, 1.0)
			return await act("story_treat", "příběh") == ""
		3:
			if not Story.has_room(s):
				return make_room()
			if not await fetch_all(StoryDepot.COST):
				return false
			await go_prop(StoryDepot.infirmary_pos(s))
			return await _report(await act("story_infirmary", "příběh"), "ošetřovna")
	return false

## Práce, které jdou dělat i večer nahoře.
func _deck_chores() -> bool:
	if await _garden():
		return true
	if not s.items_of("fire").is_empty() and not People.here(s).is_empty() and s.day_part() > 0.8:
		if await _light_fire():
			return true
	return false
