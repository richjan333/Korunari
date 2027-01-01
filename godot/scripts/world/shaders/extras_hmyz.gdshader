shader_type spatial;
// Můry (0), motýli (1) a ptáci (2): dráhu i mávání počítá shader z času a náhody instance.
render_mode cull_disabled, shadows_disabled;

uniform int mode = 0;
uniform float flap = 10.0;
uniform float amount = 1.0;

varying vec3 col;

vec3 path(vec4 c, float t) {
	if (mode == 0) { // můra krouží těsně kolem světla
		float s = t * (2.2 + c.x * 1.8) + c.y * 40.0;
		float r = 0.14 + c.z * 0.26 + 0.07 * sin(s * 2.3);
		return vec3(cos(s) * r, 0.14 * sin(s * 1.7 + c.w * 6.0) + (c.w - 0.5) * 0.2, sin(s) * r);
	}
	if (mode == 1) { // motýl se klikatě toulá po louce
		float s = t * (0.28 + c.x * 0.2) + c.y * 60.0;
		return vec3(sin(s) * 1.3 + sin(s * 2.7) * 0.4, 0.18 * sin(s * 5.0) + 0.2 * sin(s * 1.3), cos(s * 0.8) * 1.3 + cos(s * 3.1) * 0.35);
	}
	float s = t * (0.16 + c.x * 0.015) + c.y * 1.3; // hejno v širokém kruhu
	float r = 7.0 + c.z * 3.0;
	return vec3(cos(s) * r, sin(s * 2.0 + c.w * 6.0) * 0.8, sin(s) * r);
}

void vertex() {
	vec4 c = INSTANCE_CUSTOM;
	vec3 p = path(c, TIME);
	vec3 ahead = path(c, TIME + 0.08) - p;
	vec2 f = normalize(ahead.xz + vec2(0.0001, 0.0));
	float beat = sin(TIME * flap * (0.85 + c.w * 0.3) + c.y * 20.0);
	if (mode == 2) { // občas jen plachtí
		beat = mix(beat, 0.25, smoothstep(0.2, 0.7, sin(TIME * 0.5 + c.z * 12.0)));
	}
	float side = abs(VERTEX.x);
	float ang = beat * (mode == 2 ? 0.55 : 1.15);
	vec3 v = vec3(VERTEX.x * cos(ang), side * sin(ang), VERTEX.z);
	v = vec3(v.x * f.y + v.z * f.x, v.y, -v.x * f.x + v.z * f.y) * clamp(amount * 1.5, 0.0, 1.0);
	VERTEX = p + v;
	NORMAL = vec3(0.0, 1.0, 0.0);
	float edge = smoothstep(0.62, 0.9, UV.x);
	col = COLOR.rgb;
	if (mode == 1) {
		col = mix(col, col * 0.12, edge);
		col *= step(0.001, UV.x) * 0.85 + 0.15;
	}
}

void fragment() {
	ALBEDO = col;
	ROUGHNESS = 0.9;
	SPECULAR = 0.1;
	if (mode == 0) {
		EMISSION = col * 0.12;
	}
	BACKLIGHT = col * 0.5;
}
