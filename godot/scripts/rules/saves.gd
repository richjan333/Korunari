class_name Saves
## Ukládání na disk (kap. 4, 19). Soubor: "KORU", hlavička, data, SHA-256 obojího. Přepisuje se přes .tmp, předchozí zůstává v .bak.

const MAGIC := 0x55524F4B ## "KORU"
const FORMAT := 1
const SLOTS: Array[String] = ["rucni", "auto1", "auto2", "rano"]

static var dir := _default_dir()   ## testy si ji přepisují, aby nesahaly na skutečné uložené hry
static var _seen := 0

static func _default_dir() -> String:
	for a in OS.get_cmdline_args():
		if "gut_cmdln" in a:
			return "user://test_ulozene"
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--snimek") or a.begins_with("--ukazka"): # snímky a ukázky nesahají na hráčovy hry
			return "user://test_snimky"
		if a.begins_with("--robot"):
			return "user://test_robot"
	return "user://ulozene"

static func path(slot: String) -> String:
	return "%s/%s.sav" % [dir, slot]

## Nový nebo načtený stav dostane ranní zálohu, pokud k němu žádná není (první ráno nové hry).
static func tick(s: GameState, _dt: float) -> void:
	if s.phase != "day" or _seen == s.get_instance_id():
		return
	_seen = s.get_instance_id()
	_game_id(s)
	var back := load_slot("rano")
	if back == null or back.flags.get("hra", 0) != s.flags["hra"] or back.day != s.day:
		save(s, "rano")

static func _game_id(s: GameState) -> void:
	if not s.flags.has("hra"):
		s.flags["hra"] = randi() + 1

static func morning_save(s: GameState) -> void:
	_game_id(s)
	save(s, "rano")
	auto_save(s)

## Střídá auto1 a auto2: přepíše starší nebo poškozený.
static func auto_save(s: GameState) -> bool:
	var a := _read(path("auto1"))
	var b := _read(path("auto2"))
	var slot := "auto1"
	if not a.is_empty() and (b.is_empty() or b.head.seq < a.head.seq):
		slot = "auto2"
	return save(s, slot)

static func save(s: GameState, slot: String) -> bool:
	if s == null or s.phase == "sleep" or s.player.health <= 0.0:
		return false
	_game_id(s)
	if DirAccess.make_dir_recursive_absolute(dir) != OK:
		return false
	var seq := 0
	for other in SLOTS:
		var r := _read(path(other))
		if not r.is_empty():
			seq = maxi(seq, int(r.head.seq))
	var head := var_to_bytes({"version": FORMAT, "day": s.day, "time_unix": int(Time.get_unix_time_from_system()), "seq": seq + 1})
	var data := var_to_bytes(s.to_dict())
	var target := path(slot)
	var f := FileAccess.open(target + ".tmp", FileAccess.WRITE)
	if f == null:
		return false
	f.store_32(MAGIC)
	f.store_32(head.size())
	f.store_32(data.size())
	f.store_buffer(head)
	f.store_buffer(data)
	f.store_buffer(_sum(head, data))
	var err := f.get_error()
	f.close()
	if err != OK or _read(target + ".tmp").is_empty():
		return false
	if not _read(target).is_empty(): # poškozený soubor nesmí přepsat dobrou zálohu
		DirAccess.rename_absolute(target, target + ".bak")
	return DirAccess.rename_absolute(target + ".tmp", target) == OK

static func _sum(head: PackedByteArray, data: PackedByteArray) -> PackedByteArray:
	var h := HashingContext.new()
	h.start(HashingContext.HASH_SHA256)
	h.update(head)
	h.update(data)
	return h.finish()

## {head, data} nebo {} u chybějícího či poškozeného souboru. Bytes se dekódují až po ověření součtu.
static func _read(file: String) -> Dictionary:
	if not FileAccess.file_exists(file):
		return {}
	var f := FileAccess.open(file, FileAccess.READ)
	if f == null or f.get_length() < 44 or f.get_32() != MAGIC:
		return {}
	var nh := f.get_32()
	var nd := f.get_32()
	if nh == 0 or nd == 0 or f.get_length() != 12 + nh + nd + 32:
		return {}
	var head := f.get_buffer(nh)
	var data := f.get_buffer(nd)
	if f.get_buffer(32) != _sum(head, data):
		return {}
	var h: Variant = bytes_to_var(head)
	var d: Variant = bytes_to_var(data)
	if not (h is Dictionary and d is Dictionary) or int(h.get("version", 99)) > FORMAT:
		return {}
	return {"head": h, "data": d}

## Stav ze slotu; poškozený soubor nahradí jeho předchozí verze, u automatických i ta druhá. Jinak null.
static func load_slot(slot: String) -> GameState:
	var files: Array[String] = [path(slot), path(slot) + ".bak"]
	if slot.begins_with("auto"):
		var other := "auto2" if slot == "auto1" else "auto1"
		files.append_array([path(other), path(other) + ".bak"])
	for file in files:
		var r := _read(file)
		if not r.is_empty():
			return GameState.from_dict(r.data)
	return null

## Nejnovější čitelné uložení (pro „Pokračovat“), nebo null.
static func latest() -> GameState:
	var best := {}
	for slot in SLOTS:
		for file: String in [path(slot), path(slot) + ".bak"]:
			var r := _read(file)
			if not r.is_empty() and (best.is_empty() or r.head.seq > best.head.seq):
				best = r
	return null if best.is_empty() else GameState.from_dict(best.data)

## Existující sloty: {slot, day, time_unix, ok}.
static func list() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for slot in SLOTS:
		if not FileAccess.file_exists(path(slot)):
			continue
		var r := _read(path(slot))
		var ok := not r.is_empty()
		out.append({"slot": slot, "day": int(r.head.day) if ok else 0, "time_unix": int(r.head.time_unix) if ok else 0, "ok": ok})
	return out
