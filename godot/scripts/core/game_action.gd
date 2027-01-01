class_name GameAction
extends RefCounted
## Nabídka akce u hráče. Nedostupná akce zůstává v nabídce a říká proč (reason).

var id := ""
var label := ""
var reason := ""          ## prázdné = akci lze provést
var duration := 0.0       ## s; 0 = hned; odchod z dosahu akci zruší a nic nestojí
var priority := 0         ## vyšší je dřív; první v seznamu je klávesa E
var at := Vector3.ZERO    ## místo akce (natočení postavy, ukazatel)
var anim := "interact"    ## klip postavy během trvání
var run := Callable()     ## func(s: GameState) -> void; volá se po doběhnutí, sama ještě jednou ověří cenu

static func make(p_id: String, p_label: String, p_at: Vector3, p_run: Callable, p_duration := 0.0, p_reason := "", p_priority := 0, p_anim := "interact") -> GameAction:
	var a := GameAction.new()
	a.id = p_id; a.label = p_label; a.at = p_at; a.run = p_run; a.duration = p_duration
	a.reason = p_reason; a.priority = p_priority; a.anim = p_anim
	return a

func ok() -> bool:
	return reason.is_empty()
