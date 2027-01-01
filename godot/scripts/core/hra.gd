extends Node
## Autoload Hra: drží stav, posouvá čas, rozdává akce a ohlašuje změny. Pravidla jsou ve scripts/rules, vzhled ve scripts/world.
## Modul pravidel = skript se statickými funkcemi; všechny jsou nepovinné:
##   tick(s: GameState, dt: float) -> void            každý snímek, když hra běží
##   actions(s: GameState) -> Array[GameAction]        co jde dělat u hráče
##   morning(s: GameState, report: Array[String])      ranní výpočet, volá Day.sleep_done v pevném pořadí MODULES
##   goal(s: GameState) -> Dictionary                  {} nebo {order:int, text:String, at:Vector3, title:String}

signal state_loaded                       ## nový nebo načtený stav: vzhled se staví od začátku
signal decks_changed                      ## změna plošin, nábytku, střech, kabelů nebo objednávek
signal bag_changed
signal day_started(report: Array)         ## ranní zpráva (řádky)
signal night_started
signal toast(text: String)                ## krátké hlášení
signal bubble(who: String, text: String)  ## řeč postavy nad hlavou, asi 6 s; who = "player" nebo id člověka
signal dialog(data: Dictionary)           ## {who, text, options:[{label, run:Callable, reason}]}
signal hurt(amount: float, why: String)
signal died(why: String)
signal action_started(a: GameAction)
signal action_progress(k: float)          ## 0..1
signal action_ended(done: bool)
signal screen_requested(screen: String)   ## "osada", "stavba", "kabely", "regal:<item id>"…

const MODULE_PATHS: Array[String] = ["escape", "climb", "day", "survival", "fire", "gather", "garden", "people", "marta", "work", "roles", "threats", "defense", "trader", "energy", "story", "saves"]

const ESCAPE_MODULES: Array[String] = ["escape", "climb", "day", "survival", "saves"]

var s: GameState = null
var running := false            ## false = menu, dialog, editor nebo pauza: čas stojí
var modules: Array[Script] = []
var _escape_modules: Array[Script] = []
var current: GameAction = null
var _t := 0.0
var _offers: Array[GameAction] = []
var _offer_t := 0.0

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	for m in MODULE_PATHS:
		var path := "res://scripts/rules/%s.gd" % m
		if ResourceLoader.exists(path):
			modules.append(load(path))
			if ESCAPE_MODULES.has(m):
				_escape_modules.append(load(path))

## Během útěku prvního dne běží jen pravidla, která do něj patří.
func active_modules() -> Array[Script]:
	return _escape_modules if s != null and Escape.active(s) else modules

func start(state: GameState) -> void:
	cancel_action()
	s = state
	running = true
	_offers.clear()
	state_loaded.emit()
	decks_changed.emit()
	bag_changed.emit()

func _process(dt: float) -> void:
	if s == null or not running:
		return
	step(minf(dt, 0.1))

## Jeden krok hry; testy ho volají přímo.
func step(dt: float) -> void:
	var now := s
	s.time += dt
	for m in active_modules():
		if has_static(m, "tick"):
			m.call("tick", s, dt)
			if s != now: # smrt nebo načtení uprostřed kroku: zbytek patří až novému stavu
				return
	_offer_t -= dt
	if _offer_t <= 0.0:
		_offer_t = 0.12
		_offers = collect_actions()
	if current:
		_run_current(dt)

static var _has := {}

static func has_static(m: Script, fn: String) -> bool:
	var key := m.resource_path + ":" + fn
	if not _has.has(key):
		_has[key] = m.get_script_method_list().any(func(d: Dictionary) -> bool: return d.name == fn)
	return _has[key]

func collect_actions() -> Array[GameAction]:
	var out: Array[GameAction] = []
	for m in active_modules():
		if has_static(m, "actions"):
			for a: GameAction in m.call("actions", s):
				out.append(a)
	out.sort_custom(func(a: GameAction, b: GameAction) -> bool: return a.priority > b.priority)
	return out

func offers() -> Array[GameAction]:
	return _offers

func begin(a: GameAction) -> void:
	if current or not a.ok():
		if not a.ok():
			toast.emit(a.reason)
		return
	current = a
	_t = 0.0
	action_started.emit(a)
	if a.duration <= 0.0:
		_finish()

func cancel_action() -> void:
	if current:
		current = null
		action_ended.emit(false)

func _run_current(dt: float) -> void:
	# akce musí být pořád v nabídce a proveditelná; jinak (odchod z dosahu) se ruší
	var still := false
	for a in collect_actions():
		if a.id == current.id and a.ok():
			still = true
	if not still:
		cancel_action()
		return
	_t += dt
	action_progress.emit(clampf(_t / current.duration, 0.0, 1.0))
	if _t >= current.duration:
		_finish()

func _finish() -> void:
	var a := current
	current = null
	a.run.call(s)
	action_ended.emit(true)
	_offers = collect_actions()

## Aktuální cíl pro kartu cíle: nejnižší order ze všech modulů (pořadí podle kap. 19).
func goal() -> Dictionary:
	var best := {}
	for m in active_modules():
		if has_static(m, "goal"):
			var g: Dictionary = m.call("goal", s)
			if not g.is_empty() and (best.is_empty() or g.order < best.order):
				best = g
	return best
