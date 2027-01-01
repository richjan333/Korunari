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
	if (foliage < 0.5) {
		// kmen: široký měkký přechod a zůstane po něm řídký stín tvaru, žádný uříznutý pahýl
		h = (1.0 - smoothstep(0.7, 3.0, d)) * (1.0 - smoothstep(0.82, 1.04, t)) * 0.9;
		// i jinde uprostřed záběru kmeny nad hlavou prořídnou, ať je vidět na ostatní plošiny
		if (t > 0.0 && t < 1.25) {
			float high = smoothstep(les_player.y + 0.2, les_player.y + 3.4, w.y);
			h = max(h, (1.0 - smoothstep(0.14, 0.44, d / max(t * len, 1.0))) * high * 0.72);
		}
		return h;
	}
	if (t < 0.96) {
		h = 1.0 - smoothstep(2.2, 2.2 * 1.9, d);
	}
	float high = smoothstep(les_player.y + 2.5, les_player.y + 3.6, w.y);
	h = max(h, (1.0 - smoothstep(8.5, 10.5, length(w.xz - les_player.xz))) * high);
	h = max(h, 1.0 - smoothstep(6.0, 11.0, distance(w, cam)));
	// koruny před hráčem: volný kužel uprostřed záběru, po okrajích zůstanou jako rám
	if (t > 0.0 && t < 1.05) {
		h = max(h, (1.0 - smoothstep(0.24, 0.40, d / max(t * len, 1.0))) * high);
	}
	return h;
}
