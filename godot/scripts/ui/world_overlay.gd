extends Control
## Vše, co se váže k místu ve světě: značka cíle, šipka na okraji, průběh akce a bubliny řeči.

const BUBBLE_TIME := 6.0
const BUBBLE_WIDTH := 320.0
const HEAD := 1.75
const MARGIN := 46.0
const TOP := 130.0

var goal := {}
var keep_clear: Control       ## hlášení: bubliny jim uhýbají
var bubbles: Array[Dictionary] = []   ## {who, node, t}
var _progress := -1.0
var _action := ""

func _init() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE

func _ready() -> void:
	Hra.action_started.connect(func(a: GameAction) -> void:
		_action = a.label
		_progress = 0.0 if a.duration > 0.0 else -1.0)
	Hra.action_progress.connect(func(k: float) -> void: _progress = k)
	Hra.action_ended.connect(func(_done: bool) -> void: _progress = -1.0)

func reset() -> void:
	goal = {}
	_progress = -1.0
	for b in bubbles:
		b.node.queue_free()
	bubbles.clear()

func say(who: String, text: String) -> void:
	for b in bubbles.duplicate():
		if b.who == who:
			_drop(b)
	var p := UiKit.panel("PaperPanel", false)
	p.material = UiKit.paper_grain()
	var style := UiTheme.box(UiTheme.PAPER, Color("#8A6E45"), 1, 12, 14, 8, 8)
	p.add_theme_stylebox_override("panel", style)
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var col := UiKit.vbox(0)
	p.add_child(col)
	col.add_child(UiKit.label(UiKit.person_name(who), "PaperMuted"))
	var l := UiKit.label(text, "PaperLabel")
	l.add_theme_font_size_override("font_size", 17)
	if UiTheme.font_text().get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, 17).x > BUBBLE_WIDTH:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = BUBBLE_WIDTH
	col.add_child(l)
	p.position = Vector2(-2000, -2000)
	add_child(p)
	bubbles.append({"who": who, "node": p, "t": BUBBLE_TIME})

func _drop(b: Dictionary) -> void:
	bubbles.erase(b)
	b.node.queue_free()

func _camera() -> Camera3D:
	return get_viewport().get_camera_3d()

## Bod na obrazovce (v souřadnicích rozhraní) a zda je před kamerou a v obraze.
func _project(world: Vector3) -> Dictionary:
	var cam := _camera()
	var behind := cam.is_position_behind(world)
	var p := cam.unproject_position(world)
	if behind:
		p = size - p
	return {"p": p, "visible": not behind and Rect2(MARGIN, TOP, size.x - MARGIN * 2, size.y - TOP - MARGIN).has_point(p)}

func _speaker_pos(who: String) -> Variant:
	if who == "player":
		return Hra.s.player.pos
	var p := Hra.s.person(who)
	return p.get("pos") if not p.is_empty() else null

func _process(dt: float) -> void:
	queue_redraw()
	if Hra.s == null or _camera() == null:
		return
	var shown: Array[Dictionary] = []
	for b in bubbles.duplicate():
		if Hra.running:
			b.t -= dt
		var pos: Variant = _speaker_pos(b.who)
		if b.t <= 0.0 or pos == null:
			_drop(b)
			continue
		var node: PanelContainer = b.node
		node.reset_size()
		var anchor: Vector2 = _project(pos + Vector3(0, HEAD, 0)).p
		node.modulate.a = clampf(b.t / 0.4, 0.0, 1.0)
		shown.append({"node": node, "anchor": anchor})
	place_bubbles(shown)

## Bubliny nad hlavami: spodní zůstávají, výše položené uhýbají; vše zůstane v obraze a nepřekrývá se.
func place_bubbles(shown: Array[Dictionary]) -> void:
	shown.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.anchor.y > b.anchor.y)
	var placed: Array[Rect2] = []
	if keep_clear:
		for c: Control in keep_clear.get_children():
			if not c.is_queued_for_deletion():
				placed.append(c.get_global_rect())
	var area := Rect2(10, TOP, size.x - 20, size.y - TOP - 10)
	for e in shown:
		var node: Control = e.node
		var s := node.size
		var r := Rect2(e.anchor - Vector2(s.x * 0.5, s.y + 10), s)
		r.position = r.position.clamp(area.position, (area.end - s).max(area.position))
		for attempt in 24:
			var hit := Rect2()
			for other in placed:
				if r.intersects(other.grow(4)):
					hit = other
					break
			if not hit.has_area():
				break
			if hit.position.y - s.y - 6 >= area.position.y:
				r.position.y = hit.position.y - s.y - 6
			elif hit.end.x + 6 + s.x <= area.end.x:
				r.position.x = hit.end.x + 6
			else:
				r.position.x = maxf(area.position.x, hit.position.x - s.x - 6)
		placed.append(r)
		node.position = r.position.round()

func _draw() -> void:
	if Hra.s == null or _camera() == null:
		return
	_draw_goal()
	if _progress >= 0.0:
		_draw_progress()

func _draw_goal() -> void:
	if not goal.has("at"):
		return
	var at: Vector3 = goal.at
	var here: Vector3 = Hra.s.player.pos
	var dist := Vector2(at.x - here.x, at.z - here.z).length()
	var pr := _project(at + Vector3(0, 0.9, 0))
	var font := UiTheme.font_bold()
	var label := "%d m" % roundi(dist)
	var tw := font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
	var dark := Color("#1A140C")
	if pr.visible:
		var p: Vector2 = pr.p
		p.y += sin(Time.get_ticks_msec() / 260.0) * 4.0
		var pts := PackedVector2Array([p + Vector2(0, 4), p + Vector2(-13, -16), p + Vector2(0, -28), p + Vector2(13, -16)])
		draw_colored_polygon(pts, UiTheme.AMBER)
		pts.append(pts[0])
		draw_polyline(pts, dark, 2.5, true)
		draw_circle(p + Vector2(0, -15), 4.0, dark, true, -1.0, true)
		if dist > 2.0:
			_tag(p + Vector2(-tw * 0.5, -38), label, tw)
		return
	var c := size * 0.5
	var dir: Vector2 = (pr.p - c).normalized()
	if dir.is_zero_approx():
		dir = Vector2.DOWN
	# šipka sedí na okraji volné plochy (pod lištou, nad tlačítky)
	var half := Vector2(size.x * 0.5 - MARGIN - 20, 0)
	var limit_y := (c.y - TOP - 20) if dir.y < 0 else (size.y - c.y - 190)
	var k := minf(half.x / maxf(absf(dir.x), 0.001), limit_y / maxf(absf(dir.y), 0.001))
	var e := c + dir * k
	var side := dir.orthogonal()
	var tri := PackedVector2Array([e + dir * 22, e - dir * 8 + side * 15, e - dir * 1, e - dir * 8 - side * 15])
	draw_colored_polygon(tri, UiTheme.AMBER)
	tri.append(tri[0])
	draw_polyline(tri, dark, 2.5, true)
	var t := e - dir * 40
	_tag(t + Vector2(-tw * 0.5, 6), label, tw)

func _tag(baseline: Vector2, text: String, width: float) -> void:
	draw_style_box(UiTheme.box(Color(UiTheme.DEEP, 0.9), UiTheme.EDGE, 1, 6), Rect2(baseline + Vector2(-8, -18), Vector2(width + 16, 25)))
	draw_string(UiTheme.font_bold(), baseline, text, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, UiTheme.TEXT)

func _draw_progress() -> void:
	var pos: Vector3 = Hra.s.player.pos
	var p: Vector2 = _project(pos + Vector3(0, 1.0, 0)).p
	p.x += 52
	draw_circle(p, 27.0, Color(UiTheme.DEEP, 0.9), true, -1.0, true)
	draw_arc(p, 20.0, 0, TAU, 48, Color(UiTheme.EDGE, 0.8), 6.0, true)
	if _progress > 0.005:
		draw_arc(p, 20.0, -PI / 2, -PI / 2 + TAU * _progress, 48, UiTheme.AMBER, 6.0, true)
	var font := UiTheme.font_bold()
	var w := font.get_string_size(_action, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
	_tag(p + Vector2(-w * 0.5, 52), _action, w)
