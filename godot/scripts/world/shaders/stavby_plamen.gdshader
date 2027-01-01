shader_type spatial;
// Objemový plamen: paprsek krokuje krabicí, hustota = tvar plamene rozervaný stoupajícím šumem.
render_mode unshaded, blend_premul_alpha, cull_front, depth_draw_never, depth_test_disabled, shadows_disabled, fog_disabled;

uniform sampler3D noise_tex : filter_linear, repeat_enable;
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest;
uniform vec3 box_size = vec3(0.6, 0.9, 0.6);
uniform float intensity = 3.0;
instance uniform float power = 1.0;
instance uniform float seed = 0.0;

varying vec3 cam_local;
varying vec3 pos_local;

void vertex() {
	pos_local = VERTEX;
	cam_local = (inverse(MODEL_MATRIX) * vec4(CAMERA_POSITION_WORLD, 1.0)).xyz;
}

float density(vec3 p, out float heat) {
	// p: x,z v -1..1, y v 0..1
	float t = TIME + seed * 7.31;
	float h = p.y / max(0.25, 0.4 + 0.6 * power);
	vec3 q = vec3(p.x, p.y * box_size.y / box_size.x * 1.1, p.z) * 0.55;
	float n1 = texture(noise_tex, q * vec3(1.0, 0.7, 1.0) + vec3(seed, -t * 0.95, seed * 0.37)).r;
	float n2 = texture(noise_tex, q * 2.3 + vec3(0.31, -t * 2.1, seed)).r;
	float n = n1 * 0.68 + n2 * 0.32;
	vec2 sway = vec2(texture(noise_tex, vec3(t * 0.31, seed, 0.2)).r, texture(noise_tex, vec3(0.7, t * 0.29, seed)).r) - 0.5;
	vec2 xz = p.xz + sway * h * 0.75 + (vec2(n1, n2) - 0.5) * h * 0.9;
	float radius = 0.78 * sqrt(clamp(h * 5.0 + 0.15, 0.0, 1.0)) * (1.0 - smoothstep(0.1, 1.0, h));
	float d = radius - length(xz);
	d += (n - 0.53) * (0.5 + h * 2.4);
	d *= smoothstep(1.0, 0.75, h) * smoothstep(0.0, 0.07, p.y);
	d *= smoothstep(1.0, 0.8, max(abs(p.x), abs(p.z)));
	heat = clamp(d * 2.2 + (1.0 - h) * 0.55 - 0.2, 0.0, 1.0);
	return smoothstep(0.02, 0.22, d);
}

void fragment() {
	vec3 ro = cam_local;
	vec3 rd = normalize(pos_local - cam_local);
	vec3 half_size = box_size * 0.5;
	vec3 center = vec3(0.0, half_size.y, 0.0);
	vec3 inv = 1.0 / rd;
	vec3 a = (center - half_size - ro) * inv;
	vec3 b = (center + half_size - ro) * inv;
	vec3 tmin = min(a, b);
	vec3 tmax = max(a, b);
	float t0 = max(max(max(tmin.x, tmin.y), tmin.z), 0.0);
	float t1 = min(min(tmax.x, tmax.y), tmax.z);
	// ořez hloubkou scény, ať plamen neprosvítá prkny a kmeny
	float depth = textureLod(depth_tex, SCREEN_UV, 0.0).r;
	vec4 view = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, depth, 1.0);
	vec3 scene_local = (inverse(MODEL_MATRIX) * INV_VIEW_MATRIX * vec4(view.xyz / view.w, 1.0)).xyz;
	t1 = min(t1, dot(scene_local - ro, rd));
	if (t1 <= t0 || power <= 0.001) {
		discard;
	}
	const int STEPS = 36;
	float dt = (t1 - t0) / float(STEPS);
	float t = t0 + dt * fract(52.98 * fract(dot(FRAGCOORD.xy, vec2(0.0671, 0.00584)) + fract(TIME * 13.0)));
	vec3 col = vec3(0.0);
	float alpha = 0.0;
	for (int i = 0; i < STEPS; i++) {
		vec3 p = ro + rd * t;
		vec3 q = vec3(p.x / half_size.x, p.y / box_size.y, p.z / half_size.z);
		float heat;
		float d = density(q, heat);
		if (d > 0.001) {
			vec3 c = mix(vec3(0.55, 0.03, 0.0), vec3(0.95, 0.19, 0.005), smoothstep(0.0, 0.45, heat));
			c = mix(c, vec3(1.0, 0.46, 0.03), smoothstep(0.5, 0.82, heat));
			c = mix(c, vec3(1.0, 0.76, 0.25), smoothstep(0.86, 1.0, heat));
			float sa = clamp(d * dt * 16.0 / box_size.x * 0.6, 0.0, 1.0);
			col += (1.0 - alpha) * sa * c * (0.45 + heat * 0.85);
			alpha += (1.0 - alpha) * sa * 0.75;
		}
		t += dt;
	}
	ALBEDO = col * intensity;
	ALPHA = clamp(alpha, 0.0, 1.0);
}
