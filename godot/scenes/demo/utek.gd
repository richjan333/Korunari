extends Node3D
## Ukázka útěku: --pohled=start|kmen|hlidka|mytina|intro. Les je jen náhražka (válce), skutečný kreslí forest_view.

const VIEWS := {
	"start": [Vector3(-25.5, 9.5, 31.5), Vector3(-23.0, 0.4, 20.5), 52.0],
	"kmen": [Vector3(-18.0, 5.5, 24.0), Vector3(-19.0, 0.3, 17.5), 50.0],
	"hlidka": [Vector3(-7.0, 8.5, 28.0), Vector3(-7.5, 0.5, 17.5), 48.0],
	"mytina": [Vector3(0.5, 6.5, 12.0), Vector3(-3.5, 0.5, 2.0), 50.0],
}

func _ready() -> void:
	var view_name := Snimek.arg("pohled", "start")
	var s := Escape.new_game()
	if view_name != "intro":
		Escape.end_intro(s)
	if view_name == "hlidka":
		s.flags.utek.patrol = "go"
	if view_name == "mytina":
		s.flags.utek.stage = "planks"
		s.threats.clear()
	_environment()
	var view: Node3D = load("res://scripts/world/escape_view.gd").new()
	add_child(view)
	var decks: Node3D = load("res://scripts/world/decks_view.gd").new()
	add_child(decks)
	Hra.start(s)
	Hra.running = false
	_stand_ins(s)
	var cam := Camera3D.new()
	var v: Array = VIEWS.get(view_name, VIEWS.start)
	cam.position = v[0]
	add_child(cam)
	cam.look_at(v[1])
	cam.fov = v[2]
	cam.current = true

func _environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.55, 0.62, 0.68)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.65, 0.68, 0.75)
	env.ambient_light_energy = 0.7
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.light_color = Color(1.0, 0.82, 0.58)
	sun.light_energy = 2.0
	sun.shadow_enabled = true
	sun.rotation_degrees = Vector3(-34, 40, 0)
	add_child(sun)

## Zem, kmeny blízkých stromů a kapsle místo postav.
func _stand_ins(s: GameState) -> void:
	var ground := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(120, 100)
	ground.mesh = plane
	var gm := StandardMaterial3D.new()
	gm.albedo_texture = load("res://assets/tex/ph_litter.webp")
	gm.uv1_scale = Vector3(40, 34, 1)
	ground.material_override = gm
	add_child(ground)
	for t in WorldMap.trees():
		var p: Vector2 = t.pos
		if p.x > 8 or p.x < -33 or p.y < -6 or p.y > 34:
			continue
		var m := CylinderMesh.new()
		m.bottom_radius = t.r
		m.top_radius = float(t.r) * 0.75
		m.height = 2.6
		_solid(m, Color(0.28, 0.2, 0.14), Vector3(p.x, 1.3, p.y))
	var who: Array = [[s.player.pos, Color(0.2, 0.45, 0.8), 1.7]]
	for t in s.threats:
		who.append([t.pos, Color(0.6, 0.1, 0.1) if t.kind == "infected" else Color(0.15, 0.12, 0.1), 1.6 if t.kind == "infected" else 0.4])
	for w: Array in who:
		var c := CapsuleMesh.new()
		c.radius = 0.22
		c.height = maxf(0.45, w[2])
		_solid(c, w[1], w[0] + Vector3(0, c.height * 0.5, 0))

func _solid(mesh: Mesh, color: Color, pos: Vector3) -> void:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	mi.material_override = m
	mi.position = pos
	add_child(mi)
