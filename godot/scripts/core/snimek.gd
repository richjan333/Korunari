extends Node
## Autoload pro kontrolu obrazem: godot … -- --snimek=/abs/cesta.png [--snimku=180]
## Po zadaném počtu vykreslených snímků uloží obraz a hru ukončí. Scény si další přepínače čtou samy přes arg().

static func arg(name: String, fallback := "") -> String:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--%s=" % name):
			return a.trim_prefix("--%s=" % name)
		if a == "--" + name:
			return "1"
	return fallback

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	var path := arg("snimek")
	if path.is_empty():
		return
	get_window().mode = Window.MODE_WINDOWED
	get_window().size = Vector2i(1600, 900)
	var n := int(arg("snimku", "180"))
	# neviditelný kompozitor umí okno „uspat“ a Godot pak nekreslí; kreslení se proto vynucuje
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	for i in n:
		await get_tree().process_frame
		if not DisplayServer.window_can_draw():
			RenderingServer.force_draw(false)
	RenderingServer.force_draw(false)
	var err := get_viewport().get_texture().get_image().save_png(path)
	print("SNIMEK ", path, " stav=", err, " fps=", Engine.get_frames_per_second())
	get_tree().quit(0 if err == OK else 3)
