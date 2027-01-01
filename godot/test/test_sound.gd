extends GutTest
## Zvuk: soubory existují a jdou načíst, smyčky nemají šev, nic nepřebuzuje a za hry nepřibývají uzly.

const SoundView := preload("res://scripts/world/sound_view.gd")

var view: Node

func before_each() -> void:
	view = SoundView.new()
	add_child_autofree(view)

func after_each() -> void:
	Hra.cancel_action()
	Hra.s = null
	Hra.running = false

## Vzorky přímo ze zdrojového souboru (16bit mono WAV, hlavička 44 B).
func _samples(name: String) -> PackedInt32Array:
	var f := FileAccess.open("res://assets/sound/%s.wav" % name, FileAccess.READ)
	assert_not_null(f, name)
	var out := PackedInt32Array()
	if f == null:
		return out
	f.seek(44)
	var data := f.get_buffer(f.get_length() - 44)
	for i in data.size() / 2:
		out.append(data.decode_s16(i * 2))
	return out

func _count(n: Node) -> int:
	var sum := 1
	for c in n.get_children(true):
		sum += _count(c)
	return sum

func test_vsechny_soubory_existuji_a_nepresahnou_15_mb() -> void:
	var total := 0
	for n in SoundView.files():
		var path := "res://assets/sound/%s.wav" % n
		assert_true(ResourceLoader.exists(path), n)
		var st: AudioStreamWAV = load(path)
		assert_gt(st.get_length(), 0.05, n)
		total += FileAccess.get_file_as_bytes(path).size()
	assert_lt(total, 15_000_000)

func test_smycky_nemaji_sev() -> void:
	for n in SoundView.LOOPS:
		var x := _samples(n)
		var steps := PackedInt32Array()
		for i in x.size() - 1:
			steps.append(absi(x[i + 1] - x[i]))
		steps.sort()
		var usual := steps[int(steps.size() * 0.995)]
		assert_lte(absi(x[0] - x[x.size() - 1]), usual, "%s: skok přes šev" % n)
		var st: AudioStreamWAV = view._streams[n]
		assert_eq(st.loop_mode, AudioStreamWAV.LOOP_FORWARD, n)
		assert_almost_eq(float(st.loop_end), float(x.size()), 2.0, "%s: smyčka přes celý soubor" % n)

func test_zadne_prebuzeni_a_slysitelne() -> void:
	for n in SoundView.files():
		var peak := 0
		var sum := 0.0
		var x := _samples(n)
		for v in x:
			peak = maxi(peak, absi(v))
			sum += float(v) * v
		assert_lt(peak, 29500, n + ": špička pod -0,9 dBFS")
		assert_gt(sqrt(sum / x.size()) / 32768.0, 0.02, n + ": není potichu")

func test_sbernice() -> void:
	for bus: String in Settings.BUSES.values():
		assert_gte(AudioServer.get_bus_index(bus), 0, bus)

func test_ohne_nejvys_ctyri_nejblizsi() -> void:
	var s := GameState.fresh()
	for i in 6:
		var data := Furniture.default_data("torch")
		data["fuel"] = 1.0
		s.decks[0].items.append({"id": "l%d" % i, "type": "torch", "cell": Vector2i(i, 0), "rot": 0, "built": true, "data": data})
	s.decks[0].items[5].data.fuel = 0.0
	assert_eq(SoundView.fire_sources(s).size(), 5, "zhaslá louč nezní")
	Hra.start(s)
	view._process(0.016)
	assert_eq(view._fires.filter(func(p: AudioStreamPlayer3D) -> bool: return p.playing).size(), 4)

func test_povrch_strecha_a_nalada() -> void:
	var s := GameState.fresh()
	assert_eq(SoundView.surface(s), "krok_listi")
	s.player.deck = "p1"
	s.player.pos = Vector3(-2, 3.2, -1.5)
	assert_eq(SoundView.surface(s), "krok_prkno")
	s.player.deck = "b:p2"
	assert_eq(SoundView.surface(s), "krok_lavka")
	s.rain = 1.0
	assert_eq(SoundView.mix(s).dest, 1.0)
	s.decks[0].roof = true
	assert_lt(SoundView.mix(s).dest, 0.5, "pod střechou tlumeně")
	assert_eq(SoundView.mix(s).dest_strecha, 1.0)
	s.phase = "night"
	assert_eq(SoundView.mood(s), "noc")
	assert_gt(SoundView.mix(s).cvrcci + 1.0, SoundView.mix(s).vitr_den + 0.9)

func test_500_kroku_nepridava_uzly_a_zvuky_hraji() -> void:
	var s := GameState.fresh()
	Hra.start(s)
	var before := _count(view)
	var heard := {}
	for i in 500:
		s.player.pos += Vector3(3.45 / 60.0 * (1.0 if i % 200 < 100 else -1.0), 0, 0)
		view._process(1.0 / 60.0)
		if i % 40 == 0:
			Hra.hurt.emit(10.0, "Kousla tě krysa.")
			Hra.toast.emit("test")
			s.add("klady", 1)
			Hra.bag_changed.emit()
		if i % 90 == 0:
			var a := GameAction.make("hearth", "Stavět", s.player.pos, Callable(), 1.0, "", 0, "build")
			Hra.action_started.emit(a)
		if i % 90 == 45:
			Hra.action_ended.emit(true)
		if i == 250:
			Hra.night_started.emit()
			s.phase = "night"
			s.threats.append(Threats._new(s, "infected", s.player.pos + Vector3(3, 0, 0), 1, "run"))
		if i == 400:
			Hra.day_started.emit([])
			Hra.died.emit("test")
		SoundView.ui()
		for n: String in view.played:
			heard[n] = true
	assert_eq(_count(view), before)
	for n: String in ["krok_listi", "zraneni", "kousnuti", "krysa", "sek", "kladivo", "sova", "chrceni", "buben", "smrt"]:
		assert_true(heard.has(n), "zaznělo: " + n)

func test_tlacitka_kliknou_sama() -> void:
	var b := Button.new()
	add_child_autofree(b)
	assert_true(b.pressed.is_connected(SoundView.ui))
