class_name SoundView
extends Node
## Zvuk celé hry: poslouchá signály Hra a čte Hra.s, nic nemění. Všechny přehrávače vznikají jednou v _ready.
## Zvuky vyrábí tools/zvuky.py. Kliknutí v rozhraní: tlačítka se napojí sama, jinde stačí SoundView.ui("klik").

const DIR := "res://assets/sound/"
const LOOPS: Array[String] = ["vitr_den", "vitr_noc", "cvrcci", "dest", "dest_strecha", "potok", "ohen", "pila", "kladivo"]
## zvuk → počet variant (soubory jméno_1…n), ostatní mají jediný soubor jméno.wav
const VARIANTS := {"krok_listi": 4, "krok_prkno": 4, "krok_lavka": 4, "sek": 3, "sber": 2, "chrceni": 3, "krysa": 3, "sova": 2, "ptak": 4}
const SINGLE: Array[String] = ["jidlo", "zebrik", "kousnuti", "zraneni", "poplach", "hotovo", "klik", "smrt", "ton_struna", "ton_zvon", "ton_hluk", "buben"]

const FIRES := 4                 ## nejvýš tolik ohňů zní najednou (nejbližší)
const SFX_VOICES := 10
const MUSIC_VOICES := 5
const FADE := 0.8                ## změna hlasitosti smyček za sekundu
const STRIDE := 0.78
const RUN_STRIDE := 1.15
const DANGER_R := 9.0
## Noty v půltónech od základního tónu vzorku.
const MORNING_NOTES: Array[int] = [0, 2, 4, 7, 9, 12]
const NIGHT_NOTES: Array[int] = [-12, -9, -7, -5, -2, 0]

static var instance: Node = null

var _streams := {}
var _loops := {}                 ## jméno → AudioStreamPlayer (prostředí)
var _fires: Array[AudioStreamPlayer3D] = []
var _creek: AudioStreamPlayer3D
var _work: AudioStreamPlayer3D
var _critters: Array[AudioStreamPlayer3D] = []
var _sfx: Array[AudioStreamPlayer] = []
var _music: Array[AudioStreamPlayer] = []
var _ui: AudioStreamPlayer
var _ear: AudioListener3D
var _sfx_next := 0
var _music_next := 0
var played: Array[String] = []   ## posledních pár spuštěných zvuků (pro testy a ladění)

var _pos := Vector3.ZERO
var _deck := ""
var _walked := 0.0
var _climb_t := 0.0
var _bag := {}
var _food := 0.0
var _built := 0
var _bird_t := 3.0
var _owl_t := 8.0
var _critter_t := 1.0
var _alarm_t := -1.0
var _work_kind := ""             ## smyčka práce hráče: "pila", "kladivo", "sek" nebo ""
var _work_at := Vector3.ZERO
var _chop_t := 0.0
var _notes: Array = []           ## [čas do zahrání, vzorek, výška, hlasitost dB]
var _rest := 4.0
var _mood := ""

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	instance = self
	for bus: String in Settings.BUSES.values():
		if AudioServer.get_bus_index(bus) < 0:
			AudioServer.add_bus()
			AudioServer.set_bus_name(AudioServer.bus_count - 1, bus)
	_load_streams()
	var ambient: String = Settings.BUSES.ambient
	var sfx: String = Settings.BUSES.sfx
	for n: String in ["vitr_den", "vitr_noc", "cvrcci", "dest", "dest_strecha"]:
		var p := _player(ambient)
		p.stream = _streams[n]
		p.volume_linear = 0.0
		_loops[n] = p
	for i in FIRES:
		_fires.append(_player3d(ambient, "ohen", 3.0, 22.0))
	_creek = _player3d(ambient, "potok", 4.0, 26.0)
	_work = _player3d(sfx, "", 5.0, 30.0)
	for i in 2:
		_critters.append(_player3d(sfx, "", 4.0, 24.0))
	for i in SFX_VOICES:
		_sfx.append(_player(sfx))
	for i in MUSIC_VOICES:
		_music.append(_player(Settings.BUSES.music))
	_ui = _player(sfx)
	_ui.stream = _streams["klik"]
	_ear = AudioListener3D.new()
	add_child(_ear)
	_ear.make_current()
	get_tree().node_added.connect(_wire_button)
	Hra.state_loaded.connect(reset)
	Hra.toast.connect(_on_toast)
	Hra.hurt.connect(_on_hurt)
	Hra.died.connect(_on_died)
	Hra.action_started.connect(_on_action_started)
	Hra.action_ended.connect(_on_action_ended)
	Hra.decks_changed.connect(_on_decks_changed)
	Hra.bag_changed.connect(_on_bag_changed)
	Hra.day_started.connect(_on_day_started)
	Hra.night_started.connect(_on_night_started)
	if Hra.s:
		reset()

func _exit_tree() -> void:
	if instance == self:
		instance = null

static func ui(name := "klik") -> void:
	if instance and instance._streams.has(name):
		instance._ui.stream = instance._streams[name]
		instance._ui.play()

func _wire_button(n: Node) -> void:
	if n is BaseButton and not (n as BaseButton).pressed.is_connected(ui):
		(n as BaseButton).pressed.connect(ui)

# ---------------------------------------------------------------- vzorky a přehrávače

static func files() -> Array[String]:
	var out: Array[String] = []
	out.append_array(LOOPS)
	out.append_array(SINGLE)
	for n: String in VARIANTS:
		for i in VARIANTS[n]:
			out.append("%s_%d" % [n, i + 1])
	return out

func _load_streams() -> void:
	for n in files():
		var st: AudioStreamWAV = load(DIR + n + ".wav")
		if LOOPS.has(n):
			st.loop_mode = AudioStreamWAV.LOOP_FORWARD
			st.loop_begin = 0
			st.loop_end = roundi(st.get_length() * st.mix_rate)
		_streams[n] = st

func _player(bus: String) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	p.bus = bus
	add_child(p)
	return p

func _player3d(bus: String, loop: String, unit: float, far: float) -> AudioStreamPlayer3D:
	var p := AudioStreamPlayer3D.new()
	p.bus = bus
	p.unit_size = unit
	p.max_distance = far
	if loop != "":
		p.stream = _streams[loop]
	add_child(p)
	return p

func _pick(name: String) -> AudioStream:
	if VARIANTS.has(name):
		return _streams["%s_%d" % [name, randi() % int(VARIANTS[name]) + 1]]
	return _streams[name]

func play(name: String, db := 0.0, pitch := 1.0) -> void:
	var p := _sfx[_sfx_next]
	_sfx_next = (_sfx_next + 1) % _sfx.size()
	p.stream = _pick(name)
	p.volume_db = db
	p.pitch_scale = pitch
	p.play()
	_log(name)

func play_at(p: AudioStreamPlayer3D, name: String, at: Vector3, db := 0.0) -> void:
	p.stream = _pick(name)
	p.position = at
	p.volume_db = db
	p.pitch_scale = randf_range(0.93, 1.07)
	p.play()
	_log(name)

func _log(name: String) -> void:
	played.append(name)
	if played.size() > 32:
		played.remove_at(0)

# ---------------------------------------------------------------- události

func reset() -> void:
	for p in _sfx + _music:
		p.stop()
	for p3: AudioStreamPlayer3D in _fires + _critters + [_work, _creek]:
		p3.stop()
	_notes.clear()
	_work_kind = ""
	_alarm_t = -1.0
	_rest = 4.0
	var s := Hra.s
	if s == null:
		return
	_pos = s.player.pos
	_deck = s.player.deck
	_bag = s.bag.duplicate()
	_food = s.player.food
	_built = built_count(s)

static func built_count(s: GameState) -> int:
	var n := s.defense.size()
	for d in s.decks:
		if d.built:
			n += 1
		if d.roof:
			n += 1
		for it: Dictionary in d.items:
			if it.built:
				n += 1
	return n

func _on_decks_changed() -> void:
	if Hra.s == null:
		return
	var now := built_count(Hra.s)
	if now > _built:
		play("hotovo", -4.0)
	_built = now

func _on_bag_changed() -> void:
	var s := Hra.s
	if s == null:
		return
	var gained := ""
	var ate := false
	for k: String in Balance.GOODS:
		var was := int(_bag.get(k, 0))
		if s.count(k) > was:
			gained = k
		elif s.count(k) < was and Balance.FOOD.has(k) and s.player.food > _food:
			ate = true
	_bag = s.bag.duplicate()
	_food = s.player.food
	if ate:
		play("jidlo", -2.0)
	elif gained == "klady":
		play("sek", -3.0, randf_range(0.94, 1.06))
	elif gained != "":
		play("sber", -3.0, randf_range(0.92, 1.08))

func _on_toast(text: String) -> void:
	if text.begins_with("Slunce klesá"):
		play("sova", -8.0)

func _on_hurt(_amount: float, why: String) -> void:
	play("zraneni", -2.0, randf_range(0.93, 1.07))
	var low := why.to_lower()
	if low.contains("krys"):
		play("kousnuti", -2.0, 1.25)
		play("krysa", -4.0)
	elif low.contains("nakaž"):
		play("kousnuti")
		play("chrceni", -2.0)

func _on_died(_why: String) -> void:
	_notes.clear()
	play("smrt")

func _on_action_started(a: GameAction) -> void:
	_work_at = a.at
	_chop_t = 0.0
	if a.id.contains("saw") or a.id.contains("rez") or a.anim == "saw":
		_work_kind = "pila"
	elif a.anim == "build":
		_work_kind = "kladivo"
	elif a.anim == "chop":
		_work_kind = "sek"
	elif a.duration > 0.0:
		_work_kind = ""
		play("sber", -8.0)

func _on_action_ended(_done: bool) -> void:
	_work_kind = ""

func _on_day_started(_report: Array) -> void:
	_rest = 1.5
	_notes.clear()
	_mood = ""

func _on_night_started() -> void:
	_rest = 2.0
	_notes.clear()
	play("sova", -6.0)
	var s := Hra.s
	if s and Defense.raid_day(s.day) and int(s.defense.get("poplach", 0)) > 0:
		_alarm_t = 2.5

# ---------------------------------------------------------------- průběžně

func _process(dt: float) -> void:
	var s := Hra.s
	if s == null:
		return
	dt = minf(dt, 0.1)
	_listener(s)
	_ambience(s, dt)
	_fire_sounds(s)
	_creek_sound(s)
	_play_music(s, dt)
	if not Hra.running:
		_pos = s.player.pos
		_work.stop()
		return
	_footsteps(s, dt)
	_work_sound(s, dt)
	_creatures(s, dt)
	if _alarm_t >= 0.0:
		_alarm_t -= dt
		if _alarm_t < 0.0:
			play("poplach", -2.0)

## Uši jsou u postavy, ne u vysoko zavěšené kamery; strany podle pohledu kamery.
func _listener(s: GameState) -> void:
	var cam := get_viewport().get_camera_3d()
	_ear.position = (s.player.pos as Vector3) + Vector3(0, 1.5, 0)
	if cam:
		_ear.rotation = Vector3(0, cam.global_rotation.y, 0)

## Je nad hráčem střecha?
static func roofed(s: GameState) -> bool:
	var p: Vector3 = s.player.pos
	for d in s.decks:
		if d.built and d.roof and d.y >= p.y - 0.1 and (d.rect as Rect2).has_point(Vector2(p.x, p.z)):
			return true
	return false

## Cílové hlasitosti smyček prostředí 0..1.
static func mix(s: GameState) -> Dictionary:
	var light := DayLight.phases(s)
	var night: float = clampf(maxf(light.night, float(light.dusk) * 0.65), 0.0, 1.0)
	var rain: float = s.rain
	var covered := roofed(s)
	return {"vitr_den": (1.0 - night) * 0.85, "vitr_noc": night * 0.9, "cvrcci": night * 0.7 * (1.0 - rain),
		"dest": rain * (0.3 if covered else 1.0), "dest_strecha": rain * (1.0 if covered else 0.0)}

func _ambience(s: GameState, dt: float) -> void:
	var want := mix(s)
	for n: String in _loops:
		var p: AudioStreamPlayer = _loops[n]
		var v := move_toward(p.volume_linear, float(want[n]), FADE * dt)
		p.volume_linear = v
		if v > 0.001 and not p.playing:
			p.play(randf() * p.stream.get_length())
		elif v <= 0.001 and p.playing:
			p.stop()
	var night := s.phase == "night" or s.day_part() > 0.8
	if night:
		_owl_t -= dt
		if _owl_t <= 0.0:
			_owl_t = randf_range(16.0, 42.0)
			play("sova", randf_range(-14.0, -7.0))
	elif s.rain < 0.3:
		_bird_t -= dt
		if _bird_t <= 0.0:
			_bird_t = randf_range(2.5, 11.0)
			play("ptak", randf_range(-14.0, -6.0), randf_range(0.9, 1.1))

## Místa hořících ohnišť, loučí a kotlíků, od nejbližšího k hráči.
static func fire_sources(s: GameState) -> Array[Vector3]:
	var out: Array[Vector3] = []
	for d in s.decks:
		for it: Dictionary in d.items:
			if it.type in ["fire", "torch", "cauldron"] and it.built and float(it.data.get("fuel", 0.0)) > 0.0:
				out.append(GameState.item_center(d, it) + Vector3(0, 0.4, 0))
	var me: Vector3 = s.player.pos
	out.sort_custom(func(a: Vector3, b: Vector3) -> bool: return me.distance_squared_to(a) < me.distance_squared_to(b))
	return out

func _fire_sounds(s: GameState) -> void:
	var want := fire_sources(s).slice(0, FIRES)
	# přehrávač, který už u ohně hraje, u něj zůstane; ostatní se uvolní
	var free: Array[AudioStreamPlayer3D] = []
	for p in _fires:
		var at := want.find(p.position)
		if p.playing and at >= 0:
			want.remove_at(at)
		else:
			p.stop()
			free.append(p)
	for at: Vector3 in want:
		var p: AudioStreamPlayer3D = free.pop_back()
		p.position = at
		p.play(randf() * p.stream.get_length())

static func creek_point(from: Vector2) -> Vector2:
	var best := WorldMap.CREEK[0]
	for i in WorldMap.CREEK.size() - 1:
		var q := Geometry2D.get_closest_point_to_segment(from, WorldMap.CREEK[i], WorldMap.CREEK[i + 1])
		if q.distance_squared_to(from) < best.distance_squared_to(from):
			best = q
	return best

func _creek_sound(s: GameState) -> void:
	var q := creek_point(Vector2(s.player.pos.x, s.player.pos.z))
	_creek.position = Vector3(q.x, 0.1, q.y)
	if not _creek.playing:
		_creek.play()

## Povrch pod nohama: zem = listí, plošina = prkna, lávka.
static func surface(s: GameState) -> String:
	var deck: String = s.player.deck
	return "krok_listi" if deck.is_empty() else "krok_lavka" if deck.begins_with("b:") else "krok_prkno"

func _footsteps(s: GameState, dt: float) -> void:
	var pos: Vector3 = s.player.pos
	var moved := Vector2(pos.x - _pos.x, pos.z - _pos.z).length()
	_pos = pos
	_deck = s.player.deck
	if s.player.pose == "climb":
		_climb_t -= dt
		if _climb_t <= 0.0:
			_climb_t = 0.45
			play("zebrik", -5.0, randf_range(0.92, 1.08))
		return
	_climb_t = 0.0
	if moved > 1.0 or moved < 0.002 or dt <= 0.0: # přenos (načtení, chycení) nebo stojí
		return
	var speed := moved / dt
	var stride := RUN_STRIDE if speed > 4.0 else STRIDE
	_walked += moved
	if _walked >= stride:
		_walked = fmod(_walked, stride)
		play(surface(s), -7.0 + clampf(speed - 3.0, -2.0, 3.0), randf_range(0.92, 1.08))

## Práce hráče nebo postavy (pila, kladivo, sekera) zní z místa práce.
func _work_sound(s: GameState, dt: float) -> void:
	var kind := _work_kind
	var at := _work_at
	if kind == "":
		for p in s.people:
			var pose: String = p.get("pose", "")
			if pose == "chop" and p.id == "marta": # Marta u kozlíku řeže, neseká
				pose = "saw"
			if pose in ["saw", "build", "hammer", "chop"]:
				kind = "pila" if pose == "saw" else "sek" if pose == "chop" else "kladivo"
				at = p.pos
				break
	if kind == "sek":
		_chop_t -= dt
		if _chop_t <= 0.0:
			_chop_t = 0.9
			play_at(_work, "sek", at)
	elif kind != "":
		if not _work.playing or _work.stream != _streams[kind]:
			_work.stream = _streams[kind]
			_work.volume_db = 0.0
			_work.pitch_scale = 1.0
			_work.position = at
			_work.play()
			_log(kind)
	elif _work.stream == _streams["pila"] or _work.stream == _streams["kladivo"]:
		_work.stop()

func _creatures(s: GameState, dt: float) -> void:
	_critter_t -= dt
	if _critter_t > 0.0:
		return
	_critter_t = randf_range(1.2, 3.5)
	var me: Vector3 = s.player.pos
	for i in 2:
		var kind := "rat" if i == 0 else "infected"
		var best := {}
		var bd := 14.0 if i == 0 else 18.0
		for t in s.threats:
			if t.kind == kind and t.hp > 0 and me.distance_to(t.pos) < bd:
				bd = me.distance_to(t.pos)
				best = t
		if not best.is_empty() and not _critters[i].playing:
			play_at(_critters[i], "krysa" if i == 0 else "chrceni", best.pos, -3.0)

# ---------------------------------------------------------------- hudba

## "nebezpeci", "noc", "rano" nebo "" (ticho).
static func mood(s: GameState) -> String:
	if s.phase == "sleep":
		return ""
	if s.player.deck == "":
		var me: Vector3 = s.player.pos
		for t in s.threats:
			if t.hp > 0 and me.distance_to(t.pos) < DANGER_R:
				return "nebezpeci"
	if s.phase == "night":
		return "noc"
	return "rano" if s.day_part() < 0.18 else ""

func _play_music(s: GameState, dt: float) -> void:
	var now := mood(s)
	if now != _mood:
		_mood = now
		_notes.clear()
		_rest = 0.2 if now == "nebezpeci" else maxf(_rest, 3.0)
	for i in range(_notes.size() - 1, -1, -1):
		var n: Array = _notes[i]
		n[0] -= dt
		if n[0] <= 0.0:
			var p := _music[_music_next]
			_music_next = (_music_next + 1) % _music.size()
			p.stream = _streams[n[1]]
			p.pitch_scale = n[2]
			p.volume_db = n[3]
			p.play()
			_log(n[1])
			_notes.remove_at(i)
	if not _notes.is_empty() or _mood == "":
		return
	_rest -= dt
	if _rest <= 0.0:
		_compose(_mood)

## Krátká fráze a po ní hodně ticha.
func _compose(kind: String) -> void:
	var at := 0.0
	match kind:
		"rano":
			var i := randi() % 3
			for n in randi_range(3, 5):
				i = clampi(i + randi_range(-1, 2), 0, MORNING_NOTES.size() - 1)
				_notes.append([at, "ton_struna", pow(2.0, MORNING_NOTES[i] / 12.0), -9.0])
				at += randf_range(0.45, 1.2)
			_rest = randf_range(16.0, 34.0)
		"noc":
			for n in randi_range(2, 3):
				_notes.append([at, "ton_zvon", pow(2.0, NIGHT_NOTES.pick_random() / 12.0), -12.0])
				at += randf_range(1.6, 3.2)
			_rest = randf_range(24.0, 48.0)
		"nebezpeci":
			_notes.append([0.0, "ton_hluk", pow(2.0, [0, 1].pick_random() / 12.0), -8.0])
			for n in 4:
				_notes.append([n * 0.82, "buben", 1.0, -8.0 if n % 2 == 0 else -13.0])
			_rest = randf_range(1.5, 3.0)
