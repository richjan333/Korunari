class_name Climb
## Akce lezení po žebříku (kap. 11). run nastaví pózu "climb"; výstup za Balance.CLIMB_TIME přehraje a dokončí player.gd.

static func actions(s: GameState) -> Array[GameAction]:
	var out: Array[GameAction] = []
	if s.player.pose != "" or s.phase == "sleep":
		return out
	for l in Nav.ladders_near(s, s.player.deck, s.player.pos):
		var up: bool = l.up
		var id := "climb_%s_%s" % [l.deck, "up" if up else "down"]
		var from: Vector3 = l.from
		var to: Vector3 = l.to
		var end: Vector3 = l.end
		var to_deck: String = l.to_deck
		var run := func(st: GameState) -> void:
			st.player.pose = "climb"
			st.player.climb = {"start": st.player.pos, "from": from, "end": end, "to": to, "deck": to_deck, "t": 0.0, "time": Balance.climb_time(end.y - from.y)}
		out.append(GameAction.make(id, "Vylézt nahoru" if up else "Slézt dolů", from, run, 0.0, "", 50))
	return out

## Posune rozdělaný výstup o dt; vrací podíl 0..1. Po dokončení nastaví patro a polohu.
static func advance(s: GameState, dt: float) -> float:
	var c: Dictionary = s.player.climb
	c.t = float(c.t) + dt
	var k := clampf(float(c.t) / float(c.get("time", Balance.CLIMB_TIME)), 0.0, 1.0)
	if k >= 1.0:
		s.player.deck = c.deck
		s.player.pos = c.to
		s.player.pose = ""
		s.player.erase("climb")
	return k
