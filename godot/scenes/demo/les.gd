extends Node3D
## Ukázka lesa: --cas=rano|den|soumrak|noc|dest  --pohled=mytina|hluboky|potok|nizko|detail
## [--yaw=stupně --dist=m --pitch=stupně --x= --z=]

const VIEWS := {  # hráč (x, z), yaw, sklon, vzdálenost
	"mytina": [Vector2(0.6, 2.6), 30.0, 47.0, 16.0],
	"hluboky": [Vector2(-15.0, 20.0), -25.0, 46.0, 15.0],
	"potok": [Vector2(6.0, 9.5), -38.0, 45.0, 13.0],
	"nizko": [Vector2(-1.0, 5.0), 20.0, 17.0, 12.0],
	"detail": [Vector2(4.2, 5.0), 10.0, 42.0, 7.0],
}

func _ready() -> void:
	var cas := Snimek.arg("cas", "den")
	var view: Array = VIEWS[Snimek.arg("pohled", "mytina")]
	var s := GameState.fresh()
	s.clock = s.day_length() * {"rano": 0.03, "den": 0.38, "soumrak": 0.84, "noc": 1.0, "dest": 0.45}[cas]
	if cas == "noc":
		s.phase = "night"
	if cas == "dest":
		s.rain = 1.0
	s.flags["kolo"] = true
	var at: Vector2 = view[0]
	at.x = float(Snimek.arg("x", str(at.x)))
	at.y = float(Snimek.arg("z", str(at.y)))
	s.player.pos = Vector3(at.x, 0, at.y)
	Hra.s = s
	for script in ["sky_view", "forest_view", "sites_view"]:
		var node := Node3D.new()
		node.set_script(load("res://scripts/world/%s.gd" % script))
		node.name = script
		add_child(node)
	var hero: Node3D = (load("res://assets/people/hrdina.glb") as PackedScene).instantiate()
	hero.position = s.player.pos
	add_child(hero)
	var yaw := deg_to_rad(float(Snimek.arg("yaw", str(view[1]))))
	var pitch := deg_to_rad(float(Snimek.arg("pitch", str(view[2]))))
	var dist := float(Snimek.arg("dist", str(view[3])))
	var cam := Camera3D.new()
	cam.fov = 46.0
	cam.far = 220.0
	add_child(cam)
	var target: Vector3 = s.player.pos + Vector3(0, 1.4, 0)
	cam.position = target + Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)) * dist
	cam.look_at(target)
	cam.make_current()
	if cas == "noc" or cas == "soumrak":
		_campfire(Vector3(-0.4, 0.5, 3.6))
	get_tree().create_timer(2.0).timeout.connect(func() -> void:
		print("INFO objektů=", Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME), " trojúhelníků=", Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME), " draw=", Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)))

## Jen pro posouzení noci: teplé světlo, jaké dá oheň hry.
func _campfire(at: Vector3) -> void:
	var light := OmniLight3D.new()
	light.position = at + Vector3(0, 0.3, 0)
	light.light_color = Color(1.0, 0.55, 0.22)
	light.light_energy = 3.0
	light.omni_range = 9.0
	light.shadow_enabled = true
	add_child(light)
