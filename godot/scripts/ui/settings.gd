class_name Settings
## Nastavení hráče v user://nastaveni.cfg.

const FPS_CHOICES: Array[int] = [60, 90, 120, 144, 0]
const QUALITY_NAMES: Array[String] = ["Nejvyšší", "Vysoká", "Střední", "Nízká"]
const QUALITY_PATH := "res://scripts/world/quality.gd"
const BUSES := {"music": "Hudba", "sfx": "Zvuky", "ambient": "Prostredi"}
const DEFAULTS := {"fullscreen": true, "vsync": true, "max_fps": 60, "quality": 0, "music": 0.8, "sfx": 0.9, "ambient": 0.8, "fast": false, "ui_scale": 1.0}

static var path := "user://nastaveni.cfg"   ## testy si dávají vlastní soubor

static func load() -> Dictionary:
	var out := DEFAULTS.duplicate()
	var cfg := ConfigFile.new()
	if cfg.load(path) == OK:
		for k: String in DEFAULTS:
			var v: Variant = cfg.get_value("hra", k, DEFAULTS[k])
			var t := typeof(DEFAULTS[k])
			if typeof(v) == t or (t == TYPE_FLOAT and typeof(v) == TYPE_INT):
				out[k] = v
	out.ui_scale = clampf(out.ui_scale, 0.9, 1.3)
	out.quality = clampi(out.quality, 0, QUALITY_NAMES.size() - 1)
	return out

static func save(d: Dictionary) -> bool:
	var cfg := ConfigFile.new()
	for k: String in DEFAULTS:
		cfg.set_value("hra", k, d.get(k, DEFAULTS[k]))
	return cfg.save(path) == OK

static func has_quality() -> bool:
	if not ResourceLoader.exists(QUALITY_PATH):
		return false
	return Hra.has_static(ResourceLoader.load(QUALITY_PATH), "apply")

static func apply(d: Dictionary, tree: SceneTree) -> void:
	# okno neměníme v testech ani při snímkování (jinak by snímek změnil velikost)
	if DisplayServer.get_name() != "headless" and Snimek.arg("snimek").is_empty():
		var window := tree.root
		var full := window.mode == Window.MODE_FULLSCREEN or window.mode == Window.MODE_EXCLUSIVE_FULLSCREEN
		if full != bool(d.fullscreen):
			window.mode = Window.MODE_FULLSCREEN if d.fullscreen else Window.MODE_WINDOWED
		DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_ENABLED if d.vsync else DisplayServer.VSYNC_DISABLED)
	Engine.max_fps = int(d.max_fps)
	tree.root.content_scale_factor = float(d.ui_scale)
	for k: String in BUSES:
		var bus := _bus(BUSES[k])
		AudioServer.set_bus_volume_db(bus, linear_to_db(maxf(float(d[k]), 0.0001)))
		AudioServer.set_bus_mute(bus, float(d[k]) <= 0.001)
	if has_quality():
		ResourceLoader.load(QUALITY_PATH).call("apply", int(d.quality))
	if Hra.s:
		Hra.s.fast = bool(d.fast)

static func _bus(name: String) -> int:
	var i := AudioServer.get_bus_index(name)
	if i < 0:
		AudioServer.add_bus()
		i = AudioServer.bus_count - 1
		AudioServer.set_bus_name(i, name)
	return i
