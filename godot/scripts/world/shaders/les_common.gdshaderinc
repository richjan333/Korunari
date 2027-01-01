// Společné pro shadery lesa. Globální parametry přidává LesGlobals.ensure() za běhu.
global uniform float les_wet;
global uniform vec3 les_player;

// Šum pro jemné rozpouštění (TAA ho vyhladí).
// Vzor se každý snímek posouvá, takže z něj TAA udělá hladké zprůhlednění.
float les_dither(vec2 px, float time) {
	px += 5.588238 * mod(floor(time * 60.0), 64.0);
	return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
}

// Jak moc schovat bod w před kamerou cam, aby nezakrýval hráče a plošiny nad ním (0..1).
float les_hide(vec3 w, vec3 cam, float foliage) {
	vec3 cp = les_player + vec3(0.0, 1.2, 0.0) - cam;
	float len = max(length(cp), 1.0);
	float t = dot(w - cam, cp) / (len * len);
	float d = length(w - cam - cp * clamp(t, 0.0, 1.0));
	float h = 0.0;
	if (t < 0.96) {
		float r = mix(1.5, 2.2, foliage);
		h = 1.0 - smoothstep(r, r * mix(1.3, 1.9, foliage), d);
	}
	if (foliage > 0.5) {
		float high = smoothstep(les_player.y + 2.5, les_player.y + 3.6, w.y);
		h = max(h, (1.0 - smoothstep(8.5, 10.5, length(w.xz - les_player.xz))) * high);
		h = max(h, 1.0 - smoothstep(4.0, 6.5, distance(w, cam)));
		// koruny před hráčem: volný kužel uprostřed záběru, po okrajích zůstanou jako rám
		if (t > 0.0 && t < 1.05) {
			h = max(h, (1.0 - smoothstep(0.24, 0.40, d / max(t * len, 1.0))) * high);
		}
	}
	return h;
}
