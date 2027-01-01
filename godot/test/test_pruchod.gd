extends GutTest
## Krátký průchod robotem: útěk (den 1) a dny 2–6 jen prostředky hráče. Delší běhy: tools/robot.gd.

const Brain := preload("res://tools/robot_brain.gd")

var _dir := ""

func before_each() -> void:
	_dir = Saves.dir
	Saves.dir = "user://test_robot"

func after_each() -> void:
	Saves.dir = _dir
	Hra._offers.clear()
	Hra.cancel_action()
	Hra.running = false
	Hra.s = null
	Hra.set_process(true)

func test_robot_dojde_do_dne_6() -> void:
	var t0 := Time.get_ticks_msec()
	var brain := Brain.new()
	brain.end_day = 6
	Hra.start(Escape.new_game())
	brain.start()
	var steps := 0
	while not brain.finished and steps < 100_000 and Time.get_ticks_msec() - t0 < 55_000:
		brain.frame()
		steps += 1
	var day: int = Hra.s.day
	var company := People.count_here(Hra.s)
	brain.stop()
	assert_true(day >= 6, "robot došel jen do dne %d" % day)
	assert_eq(brain.deaths, [] as Array[String])
	assert_eq(brain.problems, [] as Array[String])
	assert_true(company >= 2, "nikdo se nepřidal")
