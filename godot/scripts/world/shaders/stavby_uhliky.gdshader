shader_type spatial;
// Žhavé uhlíky: zuhelnatělé dřevo s pulzujícími žlutooranžovými prasklinami.
render_mode cull_back;
#include "res://scripts/world/shaders/stavby_fade.gdshaderinc"

uniform sampler3D noise_tex : filter_linear, repeat_enable;
instance uniform float glow = 1.0;
instance uniform float seed = 0.0;
varying vec3 lpos;

void vertex() {
	lpos = VERTEX;
}

void fragment() {
	if (!IN_SHADOW_PASS && stavby_faded(fade, FRAGCOORD.xy, TIME)) {
		discard;
	}
	float n = texture(noise_tex, lpos * 2.6 + vec3(seed)).r;
	float m = texture(noise_tex, lpos * 4.1 + vec3(0.0, TIME * 0.13, seed)).r;
	float e = smoothstep(0.42, 0.75, n * 0.55 + m * 0.55);
	ALBEDO = mix(vec3(0.015, 0.012, 0.01), vec3(0.12, 0.1, 0.09), smoothstep(0.5, 0.8, texture(noise_tex, lpos * 9.0).r));
	ROUGHNESS = 0.95;
	SPECULAR = 0.1;
	EMISSION = mix(vec3(0.9, 0.08, 0.0), vec3(1.0, 0.45, 0.05), e) * e * e * glow * (0.85 + 0.15 * sin(TIME * 2.3 + n * 30.0)) * 3.5;
}
