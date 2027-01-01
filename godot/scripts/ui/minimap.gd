extends Control
## Mapa: malá vpravo nahoře (kolem hráče, natočená s kamerou) nebo celá (big, sever nahoře).

const RANGE := 20.0
const NAMES := {"kameny": "Kameny", "plachta": "Plachta", "taboriste": "Tábořiště", "hlina": "Hlína", "potok": "Potok",
	"dodavka": "Dodávka", "kulna": "Kůlna", "plot": "Plot", "vozik": "Vozík", "pristresek": "Přístřešek", "boruvky": "Borůvky",
	"posed": "Posed", "koryto": "Koryto", "autobus": "Autobus", "kolo": "Vodní kolo"}
const DISCOVER := 6.0

## Místa, u kterých hráč byl (v rámci sezení) – doplňuje značky ze stavu.
static var seen := {}

var big := false
var goal := {}
var _t := 0.0

func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	clip_contents = true

static func discover(s: GameState) -> void:
	var here := Vector2(s.player.pos.x, s.player.pos.z)
	for id: String in WorldMap.SITES:
		if here.distance_to(WorldMap.SITES[id]) < DISCOVER:
			seen[id] = true

static func known(s: GameState, id: String) -> bool:
	return seen.has(id) or s.taken.has(id) or s.flags.has("seen_" + id)

func _process(dt: float) -> void:
	_t -= dt
	if _t <= 0.0:
		_t = 0.1
		queue_redraw()

func _draw() -> void:
	var s := Hra.s
	if s == null:
		return
	var here := Vector2(s.player.pos.x, s.player.pos.z)
	var center := size * 0.5
	var origin := here
	var k := size.x * 0.5 / RANGE
	var rot := 0.0
	var cam := get_viewport().get_camera_3d()
	if big:
		origin = WorldMap.BOUNDS.get_center()
		k = minf(size.x / WorldMap.BOUNDS.size.x, size.y / WorldMap.BOUNDS.size.y)
	elif cam:
		var f := -cam.global_basis.z
		if Vector2(f.x, f.z).length() > 0.01:
			rot = -PI / 2 - Vector2(f.x, f.z).angle()
	var to := func(w: Vector2) -> Vector2: return center + (w - origin).rotated(rot) * k
	var quad := func(r: Rect2) -> PackedVector2Array:
		return PackedVector2Array([to.call(r.position), to.call(Vector2(r.end.x, r.position.y)), to.call(r.end), to.call(Vector2(r.position.x, r.end.y))])

	draw_rect(Rect2(Vector2.ZERO, size), Color("#141A12"))
	draw_colored_polygon(quad.call(WorldMap.BOUNDS), Color("#2D3520"))
	var creek := PackedVector2Array()
	for p in WorldMap.CREEK:
		creek.append(to.call(p))
	draw_polyline(creek, Color("#4F7A86"), maxf(3.0, 0.9 * k), true)
	var view := Rect2(Vector2.ZERO, size).grow(8)
	for t in WorldMap.trees():
		var p: Vector2 = to.call(t.pos)
		if view.has_point(p):
			draw_circle(p, maxf(1.5, float(t.r) * k * 1.7), Color("#17240F"))
	for d in s.decks:
		var pts: PackedVector2Array = quad.call(d.rect)
		draw_colored_polygon(pts, Color("#A9793F") if d.built else Color("#A9793F55"))
		pts.append(pts[0])
		draw_polyline(pts, Color("#E7C58A"), 1.5, true)

	var font := UiTheme.font_bold()
	for id: String in WorldMap.SITES:
		if id in ["obchodnik", "host"] or not known(s, id) or (id == "kolo" and not s.flags.has("kolo")):
			continue
		var p: Vector2 = to.call(WorldMap.SITES[id])
		draw_circle(p, 5.0 if big else 4.0, Color("#E9DCB8"), true, -1.0, true)
		draw_arc(p, 5.0 if big else 4.0, 0, TAU, 20, Color("#2A2116"), 1.5, true)
		if big:
			_name(font, p, NAMES.get(id, id), size)
	if big:
		var home: Rect2 = s.decks[0].rect if not s.decks.is_empty() else Rect2()
		if home.has_area():
			_name(font, to.call(home.get_center()), "Osada", size)
	for person in s.people:
		if str(person.get("state", "here")) in ["left", "away"]:
			continue
		var p: Vector2 = to.call(Vector2(person.pos.x, person.pos.z))
		draw_circle(p, 4.5, Color("#8FD0C4"), true, -1.0, true)
		draw_arc(p, 4.5, 0, TAU, 20, Color("#10201C"), 1.5, true)
	if goal.has("at"):
		var p: Vector2 = to.call(Vector2(goal.at.x, goal.at.z))
		p = p.clamp(Vector2(12, 12), size - Vector2(12, 12))
		var r := 8.0 + sin(Time.get_ticks_msec() / 260.0) * 1.2
		var pts := PackedVector2Array([p + Vector2(0, -r), p + Vector2(r, 0), p + Vector2(0, r), p + Vector2(-r, 0)])
		draw_colored_polygon(pts, UiTheme.AMBER)
		pts.append(pts[0])
		draw_polyline(pts, Color("#2A1A08"), 2.0, true)

	var me: Vector2 = to.call(here)
	var yaw := float(s.player.yaw)
	var heading := Vector2(sin(yaw), cos(yaw)).rotated(rot)
	var side := heading.orthogonal()
	var arrow := PackedVector2Array([me + heading * 10, me - heading * 7 + side * 7, me - heading * 3, me - heading * 7 - side * 7])
	draw_colored_polygon(arrow, Color.WHITE)
	arrow.append(arrow[0])
	draw_polyline(arrow, Color("#1A140C"), 1.5, true)
	if not big:   # sever je −z
		var north := Vector2(0, -1).rotated(rot)
		var n := center + north * (minf(size.x, size.y) * 0.5 - 15)
		draw_circle(n, 10.0, Color(UiTheme.DEEP, 0.9), true, -1.0, true)
		draw_string(font, n + Vector2(-5, 5), "S", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, UiTheme.AMBER)
	draw_rect(Rect2(Vector2.ONE, size - Vector2.ONE * 2), UiTheme.EDGE, false, 2.0)

func _name(font: Font, p: Vector2, text: String, area: Vector2) -> void:
	var w := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x
	var at := Vector2(clampf(p.x - w * 0.5, 6, area.x - w - 6), maxf(18, p.y - 10))
	draw_string_outline(font, at, text, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, 5, Color("#11160EE0"))
	draw_string(font, at, text, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, UiTheme.TEXT)
