'use strict';
// Atmosféra lesa: denní doba (den → soumrak → měsíční noc → svítání), mlha u země a ve směru slunce, teplé světlo ohně se stínem.
// Dráha slunce a měsíce je čistá funkce času (sunAt, moonAt, skyAt); createSun drží stínové mapy, záři a paprsky.
// Volá se z day2-scene.js až PO nastavení základních světel ve forest.js, takže jejich hodnoty jen přepisuje; pravidel hry se netýká.
(() => {
 const clamp = v => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
 // Mihotání ohně: součet nesoudělných sinů, plynulé, 0…1 (kolem .5), bez viditelného opakování.
 const flicker = t => .5 + .2 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + .16 * Math.sin(t * 12.7 + 2 * Math.sin(t * 1.9)) + .14 * Math.sin(t * 2.3 + .7);
 // a = vyhlazené s.dark; vrací hloubku noci (0 den … 1 noc) a váhu soumraku. První noc zůstává světlejší (útěk musí být čitelný).
 const phases = (a, day) => { const night = smooth(.6, .88, a) * (day >= 2 ? 1 : .7); return {night, dusk: smooth(.28, .6, a) * (1 - night)}; };

 // ---------- dráha slunce a měsíce (čisté funkce, bez Three.js) ----------
 // Úhel azimutu se měří od směru „přímo proti výchozí kameře“ (za scénou); kladný = vpravo na obrazovce. Slunce tak celý den
 // svítí zezadu a z boku: postavy mají světlý obrys, stíny míří ke kameře a za den se přelijí zprava doleva.
 const L = Math.hypot(.618, .786), BACK = [-.618 / L, -.786 / L], RIGHT = [.786 / L, -.618 / L], DEG = Math.PI / 180;
 // cot = délka stínu dělená výškou předmětu; plynulá, ráno a večer dlouhá, v poledne krátká. Mění se rovnoměrně, takže ani nízké stíny nelítají.
 const point = (azimuth, cot) => { const h = 1 / Math.hypot(1, cot), c = Math.cos(azimuth), n = Math.sin(azimuth);
  return {dir: [(BACK[0] * c + RIGHT[0] * n) * cot * h, h, (BACK[1] * c + RIGHT[1] * n) * cot * h], azimuth, cot, elevation: Math.atan2(1, cot)}; };
 const NOON = .62, MORNING = 3.1, EVENING = 3.9;
 function sunAt(p) { p = clamp(p); const e = Math.pow(Math.abs(2 * p - 1), 1.7), low = smooth(1.05, 3, NOON + ((p < .5 ? MORNING : EVENING) - NOON) * e);
  return {...point((-70 + 134 * p) * DEG, NOON + ((p < .5 ? MORNING : EVENING) - NOON) * e), dawn: p < .5 ? low : 0, dusk: p < .5 ? 0 : low}; }
 // Měsíc: t = vteřiny od setmění; vychází vlevo (naproti západu) a zvolna stoupá doprava. Nikdy nedojde na konec, noc nemá pevnou délku.
 function moonAt(t) { const u = Math.max(0, t) / (Math.max(0, t) + 260); return point((-48 + 84 * u) * DEG, 1.35 - .65 * u); }
 // a = hloubka tmy (vyhlazené s.dark). Slunce nejdřív úplně zhasne, teprve potom se rozsvítí měsíc: směr světla se mění, když žádné není.
 function skyAt(a) { const q = clamp((a - .6) / .17); return {q, sun: 1 - smooth(0, .5, q), moon: smooth(.5, 1, q)}; }
 // Kolik dne uplynulo (0 ráno … 1 večer). První den nemá hodiny, jen úvodní fáze: útěk v pozdním odpoledni, stavba do západu.
 function dayPart(s, length) {
  if (!(s.day >= 2) || !s.d2) return clamp(.77 + .23 * (Math.max(.18, s.dark || 0) - .18) / .4);
  if (s.stage2 && !/day$/.test(s.stage2)) return 1;
  return clamp((s.d2.clock || 0) / length); }
 // Kam tma míří podle fáze hry; po načtení se použije hned, aby obloha nedobíhala.
 const darkAt = (s, length) => s.day >= 2 && s.d2 ? s.stage2 && !/day$/.test(s.stage2) ? .92 : .08 + .48 * dayPart(s, length) : Math.max(.18, s.dark || 0);

 // ---------- stíny a sluneční skvrny v shaderu ----------
 // Slunce drží tři stínové mapy: 0 = okolí hráče, 1 = daleký les, 2 = pohyblivé postavy. Světla 1 a 2 sama nesvítí,
 // jejich barva jen nese parametry: 1 = (síla skvrn, čas, měkkost), 2 = (šířka blízké, daleké a pohyblivé mapy v metrech).
 const RANGE = 170, BACKOFF = 105;
 const SUN_GLSL = `
#if defined( KOR_SUN ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
 float kTap(sampler2D m, vec2 size, vec2 uv, float z) { vec2 p = uv * size - .5, f = fract(p); vec2 b = (floor(p) + .5) / size, d = 1. / size;
  vec4 s = vec4(texture2DCompare(m, b, z), texture2DCompare(m, b + vec2(d.x, 0.), z), texture2DCompare(m, b + vec2(0., d.y), z), texture2DCompare(m, b + d, z));
  return mix(mix(s.x, s.y, f.x), mix(s.z, s.w, f.x), f.y); }
 // Polostín roste se vzdáleností předmětu, který stín vrhá: u nohou ostrý, od koruny měkký. grad = sklon plochy vůči světlu (bez akné při nízkém slunci).
 float kSun(sampler2D m, vec2 size, float bias, vec4 c, float ext, vec2 grad, float soft, out float gap) {
  gap = 0.; vec3 q = c.xyz / c.w; if (q.z >= 1.) return 1.; q.z += bias;
  float texel = ext / size.x, r = texel; grad *= ext / ${RANGE.toFixed(1)};
 #ifdef SHADOWMAP_TYPE_PCF_SOFT
  float wide = min(.32, soft * 14.) / ext, sum = 0., n = 0.;
  for (int i = 0; i < 8; i++) { float a = float(i) * 2.39996; vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 8.) * wide; float z = q.z + dot(grad, o), d = unpackRGBAToDepth(texture2D(m, q.xy + o)); if (d < z) { sum += z - d; n++; } }
  if (n < .5) return kTap(m, size, q.xy, q.z);
  gap = sum / n * ${RANGE.toFixed(1)}; r = clamp(gap * soft, texel * 1.1, .32);
  float s = 0.; for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996 + .6; vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 12.) * r / ext; s += kTap(m, size, q.xy + o, q.z + dot(grad, o)); }
  return s / 12.;
 #else
  gap = max(0., q.z - unpackRGBAToDepth(texture2D(m, q.xy))) * ${RANGE.toFixed(1)}; float s = 0.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 || i == 2 ? -.75 : .75, i < 2 ? -.75 : .75) * r / ext; s += kTap(m, size, q.xy + o, q.z + dot(grad, o)); }
  return s * .25;
 #endif
 }
 float kEdge(vec4 c, float w) { vec2 e = min(c.xy, 1. - c.xy); return smoothstep(0., w, min(e.x, e.y)); }
#endif
#ifdef KOR_SUN
 float kHash(vec2 p) { vec3 a = fract(vec3(p.xyx) * .1031); a += dot(a, a.yzx + 33.33); return fract((a.x + a.y) * a.z); }
 float kNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(kHash(i), kHash(i + vec2(1., 0.)), f.x), mix(kHash(i + vec2(0., 1.)), kHash(i + vec2(1., 1.)), f.x), f.y); }
 // Prosvítání skrz jehličí: vzor leží v rovině korun a na zem se promítá po směru slunce, takže se skvrny posouvají s ním.
 float kDapple(vec3 w, vec3 l, vec3 k, float shade, float crown) { vec2 p = w.xz + l.xz / max(l.y, .18) * (11. - w.y); p += .05 * vec2(sin(k.y * .9 + p.y), cos(k.y * .7 + p.x));
  float n = kNoise(p * 1.15) * .62 + kNoise(p * 2.7 + 7.) * .38, e = .07 + k.z * 1.2; float open = mix(1., .16 + 1.12 * smoothstep(.5 - e, .5 + e, n), k.x * smoothstep(9., 6., w.y));
  // koruna vysoko nad místem není deska: propouští skvrny světla; kmeny, plošiny a postavy níž stíní naplno
  return mix(shade * open, max(shade * open, (.32 + .68 * smoothstep(.53 - e, .53 + e, n)) * (1. - .45 * k.x * k.z * 10.)), crown); }
#endif
`;
 function patchLights(T) {
  const C = T.ShaderChunk; if (C.lights_fragment_begin.includes('KOR_SUN')) return;
  const loop = /DirectionalLight directionalLight;[\s\S]*?#pragma unroll_loop_end/;
  if (!loop.test(C.lights_fragment_begin)) return;
  C.shadowmap_pars_fragment += '\n#if NUM_DIR_LIGHTS == 4\n#define KOR_SUN\n#endif\n' + SUN_GLSL;
  C.lights_fragment_begin = C.lights_fragment_begin.replace(loop, m => `#ifdef KOR_SUN
 { vec3 kP = directionalLights[1].color, kL = directionalLights[0].direction, kLw = kL * mat3(viewMatrix), kW = cameraPosition - vViewPosition * mat3(viewMatrix); float kS = 1., kC = 0., kH = 0., kQ = 0.;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 3
  if (receiveShadow) {
   #ifdef FLAT_SHADED
   vec3 kN = normal;
   #else
   vec3 kN = normalize(vNormal);
   #endif
   vec3 kX = normalize(cross(viewMatrix[1].xyz, kL)), kY = cross(kL, kX), kE = directionalLights[2].color; float kZ = dot(kN, kL); kZ = kZ < 0. ? min(kZ, -.16) : max(kZ, .16);
   vec2 kG = vec2(dot(kN, kX), dot(kN, kY)) / kZ; kG = clamp(kG, -6., 6.);
   float kIn = kEdge(vDirectionalShadowCoord[0], .07);
   if (kIn > 0.) kS = kSun(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, vDirectionalShadowCoord[0], kE.x, kG, kP.z, kH);
   if (kIn < 1.) { float kF = mix(1., kSun(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, directionalLightShadows[1].shadowBias, vDirectionalShadowCoord[1], kE.y, kG, kP.z, kQ), kEdge(vDirectionalShadowCoord[1], .08)); kS = mix(kF, kS, kIn); kH = mix(kQ, kH, kIn); }
   kC = smoothstep(mix(3., 7., smoothstep(.3, .65, kLw.y)), mix(5.5, 9.5, smoothstep(.3, .65, kLw.y)), kW.y + kH * kLw.y) * step(.01, kH);
   float kM = 1.; if (kEdge(vDirectionalShadowCoord[2], .01) > 0.) kM = kSun(directionalShadowMap[2], directionalLightShadows[2].shadowMapSize, directionalLightShadows[2].shadowBias, vDirectionalShadowCoord[2], kE.z, kG, kP.z, kQ);
   kS = kDapple(kW, kLw, kP, kS, kC) * kM;
  } else
  #endif
  kS = kDapple(kW, kLw, kP, 1., 0.);
  if (kS > 0.) { directLight.color = directionalLights[0].color * kS; directLight.direction = kL; directLight.visible = true; RE_Direct( directLight, geometry, material, reflectedLight ); }
  directLight.color = directionalLights[3].color; directLight.direction = directionalLights[3].direction; directLight.visible = true; RE_Direct( directLight, geometry, material, reflectedLight ); }
#else
 ${m}
#endif`);
 }

 // Mlha: PBR materiály mají navíc přízemní opar a teplejší nádech proti slunci. Ostatní materiály zůstávají u původní lineární mlhy.
 function patchFog(T) {
  const C = T.ShaderChunk; if (C.fog_vertex.includes('vFogY')) return;
  C.fog_pars_vertex += '\n#if defined(USE_FOG) && defined(STANDARD)\nvarying float vFogY;\n#endif';
  C.fog_vertex += `\n#if defined(USE_FOG) && defined(STANDARD)
 vFogY = dot(viewMatrix[1].xyz, mvPosition.xyz) + cameraPosition.y;
#endif`;
  C.fog_pars_fragment += '\n#if defined(USE_FOG) && defined(STANDARD)\nvarying float vFogY;\n#endif';
  C.fog_fragment = `#ifdef USE_FOG
 #ifdef FOG_EXP2
  float fogFactor = 1.0 - exp( - fogDensity * fogDensity * fogDepth * fogDepth );
 #else
  float fogFactor = smoothstep( fogNear, fogFar, fogDepth );
 #endif
 vec3 fogTone = fogColor;
 #if defined(STANDARD) && !defined(FOG_EXP2)
  float fogLow = smoothstep(3.6, -.4, vFogY) * smoothstep(fogNear - 1., fogNear + 15., fogDepth);
  fogFactor = 1. - (1. - fogFactor) * (1. - .45 * fogLow);
  float vFogS = 0.;
  #if NUM_DIR_LIGHTS > 0
  { vec3 up = viewMatrix[1].xyz, l = directionalLights[0].direction, v = -vViewPosition; l -= up * dot(up, l); v -= up * dot(up, v); vFogS = max(0., dot(v, l) / max(length(v), 1e-3)); }
  #endif
  fogTone *= 1. + vFogS * vFogS * vFogS * mix(vec3(.15, .2, .25), vec3(.85, .5, .1), smoothstep(.2, .36, fogColor.r));
 #endif
 gl_FragColor.rgb = mix( gl_FragColor.rgb, fogTone, fogFactor );
#endif`;
 }

 function create({T, scene, col, fireLight, firePos}) {
  let sun, hemi, fill, self, a = null, ready = false, info = {night: 0, dusk: 0, dawn: 0}, exposure = 1, casterAt = -1e9, shadowNear = false, fogBase = null, part = 0, moonTime = 0, clouds = 0, lastTime = null, lastDay = null;
  const fast = typeof location !== 'undefined' && new URLSearchParams(location.search).get('rychle') === '1', length = s => window.Campaign ? window.Campaign.dayLength(s.day, fast) : 520;
  const sc = document.createElement('canvas'); sc.width = 64; sc.height = 128; const sky = new T.CanvasTexture(sc); sky.encoding = T.sRGBEncoding; let skyKey = '';
  const C = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, col(v)])), tmp = new T.Color(), sph = new T.Sphere(), dir = new T.Vector3();
  // paleta fází: slunce/měsíc, obloha, odraz od země, výplň od kamery
  const DAY = C({sun: 0xffdcaa, sky: 0xbcbca8, ground: 0x5a4a30, fill: 0xc4b494}), DUSK = C({sun: 0xffac62, sky: 0xaaa0a4, ground: 0x5c4430, fill: 0xb89c88}),
   DAWN = C({sun: 0xffc69a, sky: 0x93a6c4, ground: 0x46423c, fill: 0x9fa9b8}), NIGHT = C({sun: 0x86a8ea, sky: 0x5877b4, ground: 0x1d2638, fill: 0x5c78b4});
  const I = {day: [3.1, 1.5, .8], dusk: [8, 1.3, .7], dawn: [7, 1.35, .75], night: [2.5, 1, .42]};
  const SKY = {day: [[66, 74, 68], [128, 132, 112], [62, 76, 70]], dusk: [[66, 54, 62], [148, 112, 78], [66, 54, 50]], dawn: [[66, 76, 98], [142, 136, 134], [66, 72, 82]], night: [[14, 22, 44], [36, 54, 90], [14, 22, 38]]};
  // den → ráno nebo večer podle výšky slunce → noc; ranní a večerní váha se nikdy nesetkají
  const mix4 = K => K.day.map((v, i) => { const x = v + (K.dawn[i] - v) * info.dawn + (K.dusk[i] - v) * info.dusk; return x + (K.night[i] - x) * info.night; });
  const mixCol = (out, k) => out.copy(DAY[k]).lerp(DAWN[k], info.dawn).lerp(DUSK[k], info.dusk).lerp(NIGHT[k], info.night);
  // měkká záře kolem ohně (náhrada bloomu za jeden sprite)
  const gc = document.createElement('canvas'); gc.width = gc.height = 64; { const g = gc.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(255,190,110,.8)'); r.addColorStop(.3, 'rgba(255,140,60,.28)'); r.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
  const glow = new T.Sprite(new T.SpriteMaterial({map: new T.CanvasTexture(gc), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false})); glow.position.set(firePos[0], firePos[1] + .75, firePos[2]); glow.visible = false; scene.add(glow);
  // kapky tříštící se o zem kolem hráče
  const N = 150, sg = new T.BufferGeometry(), sp = new Float32Array(N * 3); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const splash = new T.Points(sg, new T.PointsMaterial({color: col(0xb4c8e4), size: .07, transparent: true, opacity: .6, depthWrite: false, fog: false})); splash.frustumCulled = false; splash.visible = false; scene.add(splash);

  function paintSky() {
   const [top, mid, low] = [0, 1, 2].map(i => { const c = mix4({day: SKY.day[i], dawn: SKY.dawn[i], dusk: SKY.dusk[i], night: SKY.night[i]}), g = (c[0] + c[1] + c[2]) / 3; return c.map(v => Math.round((v + (g - v) * .55 * clouds) * (1 - .12 * clouds))); }), key = [top, mid, low].join();
   if (key === skyKey) return; skyKey = key;
   const g = sc.getContext('2d'), v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, `rgb(${top})`); v.addColorStop(.5, `rgb(${mid})`); v.addColorStop(1, `rgb(${low})`); g.fillStyle = v; g.fillRect(0, 0, 64, 128);
   sky.needsUpdate = true; // záři slunce kreslí createSun ve světě, na správné straně i po otočení kamery
   fogBase = new T.Color(mid[0] / 255, mid[1] / 255, mid[2] / 255); // r128 míchá mlhu až po převodu do sRGB, barva je proto přímo zobrazovaná
  }
  // Do stínu ohně patří jen blízké jednotlivé objekty (vrstva 1): žádná tráva ani vzdálený les.
  function markCasters() {
   scene.traverse(o => { if (!o.isMesh) return; let on = false;
    if (o.castShadow && !o.isInstancedMesh && o.geometry) { if (o.isSkinnedMesh) on = o.getWorldPosition(dir).distanceTo(glow.position) < 7; else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); on = sph.radius > .2 && sph.center.y > firePos[1] - .5 && sph.center.distanceTo(glow.position) < sph.radius + 3.6; } }
    if (on) o.layers.enable(1); else o.layers.disable(1); });
  }
  // Stín ohně se kreslí jen do zvlášť označených předmětů a každý třetí snímek; slunce a měsíc má na starosti createSun.
  function fireShadow(draw, lights, cam, frame) {
   if (!lights.includes(fireLight) || fireLight.intensity <= .05 || fireLight.shadow.map && !(shadowNear && frame % 3 === 1)) return;
   if (performance.now() - casterAt > 1500) { casterAt = performance.now(); markCasters(); }
   draw([fireLight], 2);
  }
  function init() {
   ready = true; for (const o of scene.children) { if (o.isDirectionalLight) { const n = o.userData.role; if (n === 'sun') sun = o; else if (n === 'fill') fill = o; } else if (o.isHemisphereLight) hemi = o; else if (o.isPointLight) self = self || o; }
   Object.assign(fireLight.shadow.camera, {near: .12, far: 9}); fireLight.shadow.mapSize.set(512, 512); fireLight.shadow.bias = -.006; fireLight.shadow.normalBias = .03; fireLight.shadow.radius = 2;
   scene.userData.fireShadow = fireShadow;
   scene.onBeforeRender = r => { fireLight.castShadow = r.shadowMap.enabled && r.shadowMap.type === T.PCFSoftShadowMap; r.toneMappingExposure = exposure; };
  }
  function update(s, dt) {
   if (!ready) init(); if (!sun || !hemi || !fill) return;
   const d = s.d2, step = Math.min(dt || 0, .1);
   // Načtení, nový začátek nebo smrt: čas skočí, obloha se srovná hned. Jinak vše dobíhá plynule.
   const len = length(s), target = dayPart(s, len), snap = a === null || s.time < lastTime - .01 || s.time > lastTime + 3 || lastDay === 1 && s.day > 2;
   lastTime = s.time; lastDay = s.day;
   if (snap) { a = darkAt(s, len); part = target; moonTime = 0; }
   a += (s.dark - a) * Math.min(1, snap ? 0 : step * (s.dark < a - .1 ? .45 : .6));
   const mixL = skyAt(a); if (mixL.sun <= 0) part = target; else part += (target - part) * Math.min(1, step * 1.5);
   moonTime = mixL.moon > 0 ? moonTime + step : 0;
   const track = sunAt(part), ph = phases(a, s.day), night = ph.night, moonlit = mixL.q >= .5, dusk = track.dusk * (1 - night), dawn = track.dawn * (1 - night);
   // Před deštivou nocí se odpoledne zvolna zatáhne; po ránu se mraky rozpouštějí.
   const rainy = d && window.Campaign && window.Campaign.rainyNight && window.Campaign.rainyNight(s.day), rain = d ? clamp(d.rain || 0) : 0, cover = Math.max(rain, rainy ? .75 * smooth(.6, .95, target) : 0);
   clouds += (cover - clouds) * (snap ? 1 : Math.min(1, step * (cover > clouds ? .4 : .12)));
   const [mixed, hi, fi] = mix4(I), si = moonlit ? I.night[0] : mixed, body = moonlit ? moonAt(moonTime) : track;
   info = {night, dusk, dawn, clouds, moonlit, dir: body.dir, elevation: body.elevation, light: moonlit ? mixL.moon : mixL.sun, part};
   sun.intensity = si * info.light * (1 - .65 * clouds); hemi.intensity = hi * (1 + .12 * clouds); fill.intensity = fi;
   mixCol(sun.color, 'sun'); if (moonlit) sun.color.copy(NIGHT.sun); mixCol(hemi.color, 'sky'); mixCol(hemi.groundColor, 'ground'); mixCol(fill.color, 'fill');
   { const g = (sun.color.r + sun.color.g + sun.color.b) / 3; sun.color.lerp(tmp.setRGB(g, g, g), .5 * clouds); }
   exposure = 1.1 - .06 * dusk + .02 * night;
   paintSky(); if (scene.background !== sky) scene.background = sky;
   if (scene.fog) { scene.fog.color.copy(fogBase); scene.fog.near -= 1 + 1.5 * clouds + 1.5 * dawn; scene.fog.far -= 6 + 8 * clouds + 9 * dawn; }
   if (self) { self.color.copy(col(0xffd0a0)); self.intensity = 1.25 * night; }
   scene.userData.atmosphere = info;
   // oheň
   const lit = d && d.firePit && d.fuel > 0, k = lit ? Math.min(1, d.fuel * 2.2) : 0, f = flicker(s.time);
   fireLight.intensity = k * (1.5 + .8 * dusk + 2.5 * night) * (.8 + .4 * f); fireLight.distance = 9 + 3 * night;
   fireLight.position.set(.05 * Math.sin(s.time * 5.1), .74 + .05 * f, .05 * Math.sin(s.time * 6.7 + 1));
   shadowNear = lit && night + dusk > .05 && Math.hypot(s.x - firePos[0], s.z - firePos[2]) < 16;
   glow.position.set(firePos[0], firePos[1] + .75, firePos[2]); glow.visible = k > 0; glow.material.opacity = k * (.12 + .2 * dusk + .5 * night) * (.75 + .5 * f); glow.scale.setScalar(2.3 + .5 * f);
   splash.visible = rain > .05; if (splash.visible) { splash.material.opacity = .55 * rain; for (let i = 0; i < N; i++) { const u = s.time * 3.4 + i * .618, c = Math.floor(u), q = u - c, h = Math.sin((i + 1) * 127.1 + c * 311.7) * 43758.5453, g = Math.sin((i + 1) * 269.5 + c * 183.3) * 43758.5453;
    sp[i * 3] = s.x + (h - Math.floor(h) - .5) * 18; sp[i * 3 + 1] = .05 + .32 * q * (1 - q); sp[i * 3 + 2] = s.z + (g - Math.floor(g) - .5) * 18; } sg.attributes.position.needsUpdate = true; }
  }
  return {update, info: () => info};
 }

 // ---------- slunce ve scéně: stínové mapy, záře, paprsky ----------
 // Stojící předměty se do map kreslí jen párkrát za vteřinu (posun slunce, posun výřezu, stavba), pohyblivé v každém snímku do vlastní malé mapy.
 // Výřezy jsou zaokrouhlené na texely, takže stíny při chůzi ani otáčení kamery neplavou.
 const LEVELS = [null, {near: [1024, 26], far: [1024, 72], move: [1024, 22]}, {near: [2048, 26], far: [2048, 84], move: [1024, 22]}, {near: [4096, 28], far: [3072, 90], move: [2048, 24]}];
 function createSun({T, scene, renderer, sun, far, move, glowTex, shafts, col}) {
  const DYN = 1 << 2, FIX = 1 << 3, seen = new WeakMap(), dir = new T.Vector3(.3, .8, -.5), want = new T.Vector3(), here = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), v = new T.Vector3(), up = new T.Vector3(0, 1, 0), center = {near: new T.Vector3(1e9, 0, 0), far: new T.Vector3(1e9, 0, 0)};
  let lv = LEVELS[2], frame = 0, clock = 0, nearAt = -1e9, farAt = -1e9, nearFrame = -99, farFrame = -99, redoNear = true, redoFar = true, turned = true, stats = {near: 0, far: 0, move: 0, dynamic: 0};
  sun.userData.role = 'sun'; const cams = {near: sun, far, move};
  const glow = (size, tex) => { const g = new T.Sprite(new T.SpriteMaterial({map: tex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, opacity: 0})); g.scale.set(size, size, 1); scene.add(g); return g; };
  const halo = glow(34, glowTex), core = glow(11, glowTex);
  // paprsky: pevná místa ve světě, která se kolem výřezu opakují, aby byly v celém lese
  const CELL = 26; { const base = shafts.slice(); let n = 5; const r = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) { const m = base[i % base.length].clone(); m.material = m.material.clone(); m.position.set(r() * CELL, 0, r() * CELL); m.scale.set(.7 + r() * 1.9, 18, 1); m.userData.o = .05 + r() * .07; scene.add(m); shafts.push(m); } }
  for (const m of shafts) { m.userData.at = [m.position.x, m.position.z]; m.frustumCulled = false; m.renderOrder = 5; }
  function quality(level) {
   lv = LEVELS[level]; for (const k of ['near', 'far', 'move']) { const l = cams[k], sh = l.shadow; l.castShadow = !!lv; if (sh.map) { sh.map.dispose(); sh.map = null; } if (!lv) continue;
    const [px, ext] = lv[k]; sh.mapSize.set(px, px); Object.assign(sh.camera, {left: -ext / 2, right: ext / 2, top: ext / 2, bottom: -ext / 2, near: .5, far: .5 + RANGE}); sh.camera.updateProjectionMatrix();
    sh.bias = -(.012 + .6 * ext / px) / RANGE; sh.normalBias = Math.min(.05, .008 + ext / px); }
   redoNear = redoFar = true; }
  // Co se od minule pohnulo, patří na chvíli mezi pohyblivé; kostry postav vždy.
  function sort(now) { let moving = 0; scene.traverse(o => { if (!o.isMesh) return; if (!o.castShadow) { o.layers.disable(2); o.layers.disable(3); return; }
    const e = o.matrixWorld.elements; let r = seen.get(o); if (!r) seen.set(o, r = {m: new Float32Array(16).fill(NaN), until: -1e9, first: true});
    let d = 0; if (!r.first) for (let i = 0; i < 15; i++) d = Math.max(d, Math.abs(e[i] - r.m[i])); r.first = false; r.m.set(e); if (d > .0005) r.until = now + 1.2;
    if (o.isSkinnedMesh || r.until > now) { if (Math.hypot(e[12] - here.x, e[14] - here.z) < lv.move[1] / 2 + 4) o.layers.enable(2); else o.layers.disable(2); o.layers.disable(3); moving++; } else { o.layers.disable(2); o.layers.enable(3); } }); stats.dynamic = moving; }
  function aim(light, c, ext, px) { const t = ext / px; X.crossVectors(up, dir).normalize(); Y.crossVectors(dir, X);
   v.set(0, 0, 0).addScaledVector(X, Math.round(c.dot(X) / t) * t).addScaledVector(Y, Math.round(c.dot(Y) / t) * t).addScaledVector(dir, c.dot(dir));
   light.target.position.copy(v); light.position.copy(v).addScaledVector(dir, BACKOFF); light.target.updateMatrixWorld(); light.updateMatrixWorld(); }
  // Přepnutí vykreslování stínů: maska vrstev vybere pohyblivé, stojící nebo ohněm osvětlené předměty.
  { const sm = renderer.shadowMap, orig = sm.render;
   sm.render = function (lights, sceneArg, cam) {
    if (sceneArg !== scene || !lights.length) return orig.call(sm, lights, sceneArg, cam);
    frame++; const mask = cam.layers.mask, draw = (list, bits) => { cam.layers.mask = bits; try { orig.call(sm, list, sceneArg, cam); } finally { cam.layers.mask = mask; } };
    if (lv && lights.includes(sun)) {
     // sdílené instance (větve, kapradí) mají hranice jen jednoho kusu: v úzkém výřezu by jejich stín mizel
     const loose = []; if (redoNear || redoFar) { sort(clock); scene.traverse(o => { if (o.isInstancedMesh && o.castShadow && o.frustumCulled) { o.frustumCulled = false; loose.push(o); } }); }
     if (redoNear && !(redoFar && frame % 2)) { redoNear = false; nearFrame = frame; stats.near++; draw([sun], FIX); } else if (redoFar) { redoFar = false; farFrame = frame; stats.far++; draw([far], FIX); }
     if (!far.shadow.map) { redoFar = false; draw([far], FIX); }
     for (const o of loose) o.frustumCulled = true;
     stats.move++; draw([move], DYN);
    }
    const rest = lights.filter(l => l !== sun && l !== far && l !== move && !l.isPointLight); if (rest.length) orig.call(sm, rest, sceneArg, cam);
    if (scene.userData.fireShadow) scene.userData.fireShadow(draw, lights, cam, frame);
   }; }
  // Každý snímek po spočítání atmosféry: rf = střed záběru, back = směr od středu ke kameře, dist = vzdálenost kamery.
  function place(info, dt, time, rf, back, dist, cam) {
   clock += Math.min(dt || 0, .1); want.set(...info.dir).normalize();
   // Směr se posouvá po drobných krocích (zhruba po šestině stupně a méně), mezi nimi je stín úplně klidný. Velká změna (svítání) jde hned.
   // Rozestup hlídají i snímky, jinak by pomalejší počítač kreslil mapy pořád dokola a zpomalil se ještě víc.
   const da = want.angleTo(dir), rested = frame - nearFrame > 6, due = rested && clock - nearAt > .4; turned = da > .02 || rested && da > .001 && clock - nearAt > .12 || due && da > .0003; if (turned) dir.copy(want);
   const h = Math.hypot(back.x, back.z) || 1, fx = -back.x / h, fz = -back.z / h;
   if (lv) {
    v.set(rf.x + fx * Math.min(5, dist * .3), rf.y, rf.z + fz * Math.min(5, dist * .3)); const moved = v.distanceTo(center.near) > 2.2;
    if (moved) center.near.copy(v); if (turned || moved || due) { nearAt = clock; redoNear = true; aim(sun, center.near, lv.near[1], lv.near[0]); }
    here.copy(v); const [px, ext] = lv.move; aim(move, v, ext, px);
    v.set(rf.x + fx * ext * .75, rf.y, rf.z + fz * ext * .75); const farMoved = v.distanceTo(center.far) > 6;
    if (farMoved) center.far.copy(v); if (farMoved || frame - farFrame > 14 && clock - farAt > .67 || da > .02) { farAt = clock; redoFar = true; aim(far, center.far, lv.far[1], lv.far[0]); }
   } else aim(sun, rf, 30, 1024);
   if (!lv) for (const l of [far, move]) { l.position.copy(sun.position); l.target.position.copy(sun.target.position); }
   const lit = info.light, low = info.dawn + info.dusk, night = info.moonlit ? 1 : 0;
   far.intensity = move.intensity = 1; far.color.setRGB((night ? .45 : .72 - .22 * low) * (1 - .7 * info.clouds), time, .012 + .016 * low + .06 * info.clouds + .01 * night); // síla skvrn, čas větru, tangens poloviny slunečního kotouče
   move.color.setRGB(lv ? lv.near[1] : 26, lv ? lv.far[1] : 80, lv ? lv.move[1] : 22);
   // záře na obloze: ve skutečném směru slunce, ale vždy v pásu mezi kmeny, kam kamera vidí
   const s = Math.hypot(dir.x, dir.z) || 1, el = Math.atan2(dir.y, s), y = 3 + 12 * Math.min(1, el / .9);
   const face = Math.max(0, (dir.x * fx + dir.z * fz) / s), k = lit * (1 - .8 * info.clouds);
   for (const [g, o, c] of [[halo, night ? .16 : .32 + .5 * low, night ? 0x7f9fe0 : null], [core, night ? .3 : .55 + .35 * low, night ? 0xc8d8ff : null]]) { g.position.set(rf.x + dir.x / s * 27, rf.y * .4 + y, rf.z + dir.z / s * 27); g.material.opacity = o * k; g.visible = o * k > .01; if (c) g.material.color.copy(col(c)); else g.material.color.copy(sun.color); }
   // paprsky míří po směru slunce a natáčejí se podél něj ke kameře
   const ray = (night ? .3 : .4 + 8 * low) * k * (.25 + .75 * face * face);
   for (const m of shafts) { const w = (p, c) => p - c - CELL * Math.round((p - c) / CELL), ox = w(m.userData.at[0], rf.x + fx * 5), oz = w(m.userData.at[1], rf.z + fz * 5), x = rf.x + fx * 5 + ox, z = rf.z + fz * 5 + oz;
    const edge = smooth(CELL / 2, CELL / 2 - 4, Math.max(Math.abs(ox), Math.abs(oz))), near = smooth(3, 7, Math.hypot(x - cam.position.x, z - cam.position.z)), o = m.userData.o * ray * edge * near * (.75 + .25 * Math.sin(time * .35 + m.userData.at[0] * 3));
    m.visible = o > .004; if (!m.visible) continue; m.material.opacity = o; m.material.color.copy(sun.color);
    m.position.set(x, 0, z).addScaledVector(dir, 8); v.copy(cam.position).sub(m.position); X.crossVectors(dir, v).normalize(); Y.crossVectors(X, dir); m.matrixAutoUpdate = true; basis.makeBasis(X, dir, Y); m.quaternion.setFromRotationMatrix(basis); }
  }
  const basis = new T.Matrix4();
  return {quality, place, stats: () => ({...stats, dir: dir.toArray(), maps: ['near', 'far', 'move'].map(k => ({matrix: cams[k].shadow.matrix.toArray(), size: cams[k].shadow.mapSize.x}))})};
 }
 const api = {create, createSun, phases, flicker, patchFog, patchLights, sunAt, moonAt, skyAt, dayPart, darkAt};
 if (typeof module !== 'undefined') module.exports = api; else { window.Atmosphere = api; if (window.THREE) { patchFog(window.THREE); patchLights(window.THREE); } }
})();
