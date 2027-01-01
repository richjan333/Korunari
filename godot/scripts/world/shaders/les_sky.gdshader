shader_type sky;

uniform vec3 top : source_color = vec3(0.3, 0.45, 0.7);
uniform vec3 horizon : source_color = vec3(0.8, 0.75, 0.6);
uniform vec3 ground : source_color = vec3(0.2, 0.17, 0.12);
uniform vec3 disc_color : source_color = vec3(1.0, 0.85, 0.6);
uniform vec3 disc_dir = vec3(0.0, 0.5, 0.5);
uniform float disc_size = 0.02;
uniform float stars = 0.0;
uniform float clouds = 0.35;
uniform sampler2D noise : filter_linear_mipmap;

void sky() {
	vec3 d = EYEDIR;
	vec3 c = mix(horizon, top, pow(clamp(d.y, 0.0, 1.0), 0.55));
	c = mix(c, ground, smoothstep(0.02, -0.18, d.y));
	float s = max(dot(d, normalize(disc_dir)), 0.0);
	c += disc_color * (pow(s, 12.0) * 0.28 + smoothstep(cos(disc_size), cos(disc_size * 0.75), s) * 6.0);
	if (d.y > 0.0) {
		vec2 uv = d.xz / (d.y + 0.25);
		float n = texture(noise, uv * 0.13 + TIME * 0.002).r * 0.65 + texture(noise, uv * 0.41).r * 0.35;
		float k = smoothstep(0.75 - clouds * 0.6, 0.95 - clouds * 0.5, n) * smoothstep(0.0, 0.2, d.y);
		c = mix(c, mix(horizon, disc_color, pow(s, 4.0) * 0.6) * 1.05, k * 0.75);
		vec2 g = floor(uv * 190.0);
		float h = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453);
		c += vec3(0.8, 0.85, 1.0) * step(0.9975, h) * stars * (1.0 - k);
	}
	COLOR = c;
}
