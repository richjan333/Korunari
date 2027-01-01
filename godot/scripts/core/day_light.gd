class_name DayLight
## Denní doba pro vzhled: {part: 0..1 podíl dne, night, dusk, dawn: 0..1}. Dusk a dawn se nikdy nesejdou, v noci jsou 0.
static func phases(s: GameState) -> Dictionary:
	var part := s.day_part()
	if not s.is_day():
		return {"part": 1.0, "night": 1.0, "dusk": 0.0, "dawn": 0.0}
	return {"part": part, "night": smoothstep(0.93, 1.0, part) * 0.55, "dusk": smoothstep(0.58, 0.86, part), "dawn": 1.0 - smoothstep(0.0, 0.14, part)}
