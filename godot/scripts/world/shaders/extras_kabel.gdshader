shader_type spatial;
// Gumový kabel: tmavý, ošoupaný; pod proudem po něm pomalu putuje slabý teplý odlesk.

uniform sampler3D noise_tex : filter_linear, repeat_enable;
instance uniform float live = 0.0;

varying vec3 wpos;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	float n = texture(noise_tex, wpos * 1.7).r;
	float fine = texture(noise_tex, wpos * 9.0).r;
	vec3 col = mix(vec3(0.014, 0.015, 0.016), vec3(0.06, 0.05, 0.036), smoothstep(0.5, 0.75, n));
	ALBEDO = col * (0.75 + fine * 0.6);
	ROUGHNESS = 0.5 + 0.35 * smoothstep(0.4, 0.7, n);
	SPECULAR = 0.35;
	float pulse = pow(0.5 + 0.5 * sin((UV.y * 0.8 - TIME * 0.55) * 6.2831), 18.0);
	EMISSION = vec3(1.0, 0.62, 0.22) * live * (0.012 + pulse * 0.22);
}
