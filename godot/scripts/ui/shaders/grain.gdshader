shader_type canvas_item;
// Jemná struktura plátna / papíru na panelech; kresbu StyleBoxu jen lehce zrní.
uniform float strength = 0.07;
uniform float weave = 0.035;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void fragment() {
	vec2 p = floor(FRAGCOORD.xy);
	float n = hash(p) - 0.5;
	float w = (mod(p.x, 3.0) == 0.0 ? 0.5 : -0.25) + (mod(p.y, 3.0) == 0.0 ? 0.5 : -0.25);
	COLOR.rgb = clamp(COLOR.rgb * (1.0 + n * strength * 2.0 + w * weave), 0.0, 1.0);
}
