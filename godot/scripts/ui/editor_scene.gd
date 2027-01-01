class_name EditorScene
extends Node3D
## Zvýraznění editoru ve 3D scéně a přepočet mezi kurzorem a světem. Nic z toho se neukládá.

const OK := Color(0.45, 0.95, 0.45, 0.5)
const BAD := Color(1.0, 0.33, 0.22, 0.55)
const AMBER := Color(0.957, 0.741, 0.376, 0.9)
const PALE := Color(0.95, 0.91, 0.83, 0.22)
const BLUE := Color(0.5, 0.8, 1.0, 0.75)
const MODELS := "res://scripts/world/furniture_models.gd"

var base: Node3D      ## mřížka a trvalé značky
var live: Node3D      ## to, co sleduje kurzor
var _mats := {}
var _into: Node3D

func _ready() -> void:
	base = Node3D.new()
	add_child(base)
	live = Node3D.new()
	add_child(live)
	_into = live

# ---------- kurzor ↔ svět ----------

func camera() -> Camera3D:
	return get_viewport().get_camera_3d()

## Průsečík paprsku kurzoru s vodorovnou rovinou, nebo Vector3.INF.
func plane_hit(pos: Vector2, y: float) -> Vector3:
	var cam := camera()
	if cam == null:
		return Vector3.INF
	var from := cam.project_ray_origin(pos)
	var dir := cam.project_ray_normal(pos)
	if absf(dir.y) < 0.0001 or (y - from.y) / dir.y < 0.0:
		return Vector3.INF
	var p := from + dir * ((y - from.y) / dir.y)
	return Vector3(p.x, y, p.z)

## Nejbližší plošina pod kurzorem: {deck, point} nebo {}.
func deck_hit(s: GameState, pos: Vector2, built_only := true) -> Dictionary:
	var best := {}
	var dist := INF
	var cam := camera()
	for d in s.decks:
		if built_only and not d.built:
			continue
		var p := plane_hit(pos, d.y)
		if p != Vector3.INF and (d.rect as Rect2).has_point(Vector2(p.x, p.z)):
			var k := cam.global_position.distance_to(p)
			if k < dist:
				dist = k
				best = {"deck": d, "point": p}
	return best

func screen(p: Vector3) -> Vector2:
	var cam := camera()
	return Vector2.INF if cam == null or cam.is_position_behind(p) else cam.unproject_position(p)

# ---------- kreslení ----------

func clear(layer: Node3D) -> void:
	for c in layer.get_children():
		layer.remove_child(c)
		c.queue_free()
	_into = layer

func material(color: Color, on_top := false) -> StandardMaterial3D:
	var key := [color, on_top]
	if not _mats.has(key):
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_color = color
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		m.no_depth_test = on_top
		m.render_priority = 3 if on_top else 1
		m.disable_fog = true
		m.cull_mode = BaseMaterial3D.CULL_DISABLED
		_mats[key] = m
	return _mats[key]

func _add(mesh: Mesh, color: Color, on_top: bool) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = material(color, on_top)
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_into.add_child(m)
	return m

func block(center: Vector3, size: Vector3, color: Color, on_top := false) -> MeshInstance3D:
	var mesh := BoxMesh.new()
	mesh.size = size
	var m := _add(mesh, color, on_top)
	m.position = center
	return m

## Vodorovná plocha nad obdélníkem (x, z).
func quad(r: Rect2, y: float, color: Color, on_top := false) -> void:
	var c := r.get_center()
	block(Vector3(c.x, y, c.y), Vector3(r.size.x, 0.012, r.size.y), color, on_top)

func line(a: Vector3, b: Vector3, color: Color, thick := 0.03, on_top := true) -> void:
	var d := b - a
	if d.length() < 0.001:
		return
	var m := block((a + b) * 0.5, Vector3(thick, thick, d.length()), color, on_top)
	var z := d.normalized()
	var x := (Vector3.UP if absf(z.y) < 0.99 else Vector3.RIGHT).cross(z).normalized()
	m.basis = Basis(x, z.cross(x), z)

func outline(r: Rect2, y: float, color: Color, thick := 0.04) -> void:
	var c: Array[Vector3] = [Vector3(r.position.x, y, r.position.y), Vector3(r.end.x, y, r.position.y), Vector3(r.end.x, y, r.end.y), Vector3(r.position.x, y, r.end.y)]
	for i in 4:
		line(c[i], c[(i + 1) % 4], color, thick)

func grid(r: Rect2, y: float, color := PALE) -> void:
	for i in range(1, roundi(r.size.x / Balance.CELL)):
		var x := r.position.x + i * Balance.CELL
		line(Vector3(x, y, r.position.y), Vector3(x, y, r.end.y), color, 0.012, false)
	for i in range(1, roundi(r.size.y / Balance.CELL)):
		var z := r.position.y + i * Balance.CELL
		line(Vector3(r.position.x, y, z), Vector3(r.end.x, y, z), color, 0.012, false)
	outline(r, y, Color(color, 0.6), 0.025)

func ring(center: Vector3, radius: float, color: Color, thick := 0.05, on_top := true) -> void:
	var mesh := TorusMesh.new()
	mesh.inner_radius = radius - thick * 0.5
	mesh.outer_radius = radius + thick * 0.5
	mesh.rings = 40
	mesh.ring_segments = 8
	var m := _add(mesh, color, on_top)
	m.position = center

func dot(center: Vector3, radius: float, color: Color) -> void:
	var mesh := SphereMesh.new()
	mesh.radius = radius
	mesh.height = radius * 2.0
	var m := _add(mesh, color, true)
	m.position = center

## Průsvitný náhled kusu: model světa, když už existuje, jinak kvádry po buňkách.
func ghost(type: String, d: Dictionary, cell: Vector2i, rot: int, color: Color) -> void:
	var center := GameState.item_center(d, {"type": type, "cell": cell, "rot": rot})
	if ResourceLoader.exists(MODELS):
		var node: Node3D = load(MODELS).call("create", type)
		if node:
			node.position = center
			node.rotation.y = -rot * PI * 0.5
			_into.add_child(node)
			_tint(node, material(Color(color, 0.6)))
			return
	var h := 0.5
	for r in Nav.item_rects(d, type, cell, rot):
		var c := r.get_center()
		block(Vector3(c.x, d.y + h * 0.5, c.y), Vector3(r.size.x - 0.06, h, r.size.y - 0.06), Color(color, 0.45))

func _tint(n: Node, m: Material) -> void:
	if n is GeometryInstance3D:
		(n as GeometryInstance3D).material_override = m
		(n as GeometryInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if n is Light3D or n is GPUParticles3D or n is CPUParticles3D:
		(n as Node3D).visible = false
	for c in n.get_children():
		_tint(c, m)
