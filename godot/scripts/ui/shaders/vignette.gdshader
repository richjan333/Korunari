shader_type canvas_item;
// Barevný okraj obrazu (zranění).
uniform vec4 tint : source_color = vec4(0.65, 0.09, 0.05, 1.0);
uniform float amount : hint_range(0.0, 1.0) = 0.0;

void fragment() {
	vec2 q = abs(UV - 0.5) * 2.0;
	float d = length(q * q) / 1.41;
	COLOR = vec4(tint.rgb, smoothstep(0.22, 0.95, d) * amount);
}
