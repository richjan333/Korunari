extends Node3D
## Otáčející se rotor turbíny.
var speed := 1.0

func _process(dt: float) -> void:
	rotate_object_local(Vector3.BACK, dt * 3.2 * speed)
