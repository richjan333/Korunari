'use strict';
// Povrchy prostředí: textury CC0 (art/ph_*), reliéf, opotřebení hran, odstín kusů, mech, vlhkost v dešti a prosvítání listí.
// makeSurfaces({T, col, art}) → {dress, leaf, wood, cloth, metal, paint, earth, stone, bark, cut, cube, update}
// Kvádry z box() ve forest.js mají atribut aBox (číslo kusu): UV se jim počítá z rozměrů v metrech po délce kusu, takže se léta dřeva
// nenatahují, a hrany dostanou zkosení a špínu. Ostatním tvarům zůstává vlastní UV (volba rep je násobí).
window.makeSurfaces = function ({T, col, art}) {
 const U = {uWet: {value: 0}, uSky: {value: new T.Color(.3, .3, .3)}, uGnd: {value: new T.Color(.05, .05, .04)}};
 const tex = {}; for (const [k, n] of [['bark', 1], ['timber', 1], ['rust', 1], ['cloth', 0]]) tex[k] = {map: art('ph_' + k, true), normalMap: art('ph_' + k + '-n', false), roughnessMap: n ? art('ph_' + k + '-r', false) : null};
 tex.soil = {map: art('ph_soil', true), normalMap: art('ph_soil-n', false), roughnessMap: null};
 const F = v => Number(v).toFixed(4);
 // Krychle se sedmi čísly kusů; stejný kvádr má tak vždy stejný odstín, i když se hýbe.
 const cubes = Array.from({length: 7}, (_, i) => { const g = new T.BoxGeometry(1, 1, 1); g.setAttribute('aBox', new T.BufferAttribute(new Float32Array(24).fill(i + 1), 1)); return g; }); let next = 0;
 const cube = () => cubes[next++ % cubes.length], isCube = g => cubes.includes(g);

 // o: tile [šířka, délka] textury v metrech na kvádrech, rep násobek UV jinde, tint rozptyl odstínu, edge síla hran, moss mech shora, fold záhyby látky,
 //    trunk mech na kmeni (pata a severní strana), paint nátěr s rzí (barvu nese color), ground kaluže, wet savost 0…1
 function dress(m, o = {}) {
  const {tile = [.8, 1.1], rep = null, tint = 0, edge = 0, moss = 0, trunk = 0, paint = 0, ground = 0, wet = .4, lift = 0, fold = 0} = o;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey() + JSON.stringify(o), uvs = !!m.map;
  m.onBeforeCompile = (sh, r) => { prev && prev.call(m, sh, r); Object.assign(sh.uniforms, U);
   sh.vertexShader = 'attribute float aBox;\nvarying vec4 vKp; varying vec4 vKs; varying vec3 vKw; varying vec3 vKx; varying vec3 vKy;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
 #ifdef USE_INSTANCING
  mat4 kM = modelMatrix * instanceMatrix;
 #else
  mat4 kM = modelMatrix;
 #endif
 vec3 kS = vec3(length(kM[0].xyz), length(kM[1].xyz), length(kM[2].xyz)), kP = position * kS;
 vKw = (kM * vec4(position, 1.)).xyz; vKp = vec4(kP, aBox); vKs = vec4(kS, 0.);
 vKx = (viewMatrix * vec4(kM[0].xyz / kS.x, 0.)).xyz; vKy = (viewMatrix * vec4(kM[1].xyz / kS.y, 0.)).xyz;
 ${uvs ? `if (aBox > .5) { vec3 kA = abs(normal); vec2 kU; float kL = max(kS.x, max(kS.y, kS.z));
  if (kA.x > .5) { kU = kS.y >= kS.z ? kP.zy : kP.yz; vKs.w = step(kL, kS.x); } else if (kA.y > .5) { kU = kS.z >= kS.x ? kP.xz : kP.zx; vKs.w = step(kL, kS.y); } else { kU = kS.y >= kS.x ? kP.xy : kP.yx; vKs.w = step(kL, kS.z); }
  vUv = kU / vec2(${F(tile[0])}, ${F(tile[1])}) + vec2(aBox * .377, aBox * .713); }${rep ? ` else vUv *= vec2(${F(rep[0])}, ${F(rep[1])});` : ''}` : ''}`);
   sh.fragmentShader = 'uniform float uWet; uniform vec3 uSky, uGnd;\nvarying vec4 vKp; varying vec4 vKs; varying vec3 vKw; varying vec3 vKx; varying vec3 vKy;\nfloat koN(vec2 p){ return .5+.25*sin(p.x*1.7+1.3*sin(p.y*1.1+.4))+.25*sin(p.y*2.3+1.7*sin(p.x*.9)); }\nfloat koH(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }\nfloat koV(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(koH(i),koH(i+vec2(1.,0.)),f.x),mix(koH(i+vec2(0.,1.)),koH(i+1.),f.x),f.y); }\n' + sh.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
 float kBox = step(.5, vKp.w), kUp = dot(normalize(vNormal), (viewMatrix * vec4(0., 1., 0., 0.)).xyz), kRough = 0., kPool = 0.;
 vec3 kD = .5 * vKs.xyz - abs(vKp.xyz); float kE = max(min(kD.x, kD.y), min(max(kD.x, kD.y), kD.z));
 ${paint ? `{ vec3 tx = diffuseColor.rgb / max(diffuse, vec3(.002)); float ma = max(tx.r, max(tx.g, tx.b)), sa = (ma - min(tx.r, min(tx.g, tx.b))) / max(ma, .001), ru = clamp(smoothstep(.45, .8, sa) * ${F(paint)} + kBox * (1. - smoothstep(0., .03, kE)) * ${F(.6 * paint)} * step(.35, sa + .3 * koV(vKw.xy * 9.)), 0., 1.);
  diffuseColor.rgb = mix(diffuse * (.62 + 1.6 * dot(tx, vec3(.33))), vec3(.17, .065, .026) * (.5 + 2.4 * dot(tx, vec3(.33))), ru); kRough += .35 * ru; }` : ''}
 ${tint ? `{ float h1 = fract(vKp.w * .618), h2 = fract(vKp.w * .377); diffuseColor.rgb *= 1. + kBox * ((h1 - .5) * ${F(2 * tint)} + (mix(vec3(1.05, 1., .9), vec3(.96, 1., 1.06), h2) - 1.)); }` : ''}
 ${edge ? `{ float no = koV(vKw.xz * 23. + vKw.y * 31.), g = smoothstep(0., .05, kE + .012 * no); diffuseColor.rgb *= mix(1., mix(.55, 1., g), kBox * ${F(edge)});
  float we = kBox * ${F(edge)} * (1. - smoothstep(.002, .012, kE)) * smoothstep(.35, .7, no); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + .03, we); diffuseColor.rgb *= 1. - .35 * vKs.w * kBox; }` : ''}
 ${lift ? `diffuseColor.rgb *= ${F(1 + lift)};` : ''}
 ${moss ? `{ float mo = smoothstep(.35, .85, koV(vKw.xz * 2.1 + vKw.y) * .7 + koV(vKw.xz * 11. + vKw.y * 9.) * .45) * smoothstep(.1, .8, kUp) * ${F(moss)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .085, .018) * (.6 + koV(vKw.xz * 60.)), mo); }` : ''}
 ${trunk ? `{ vec3 wn = normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz); float an = atan(wn.z, wn.x), no = koV(vec2(an * 5., vKw.y * 1.3) + floor(vKw.xz * .31)) * .65 + koV(vec2(an * 21., vKw.y * 6.)) * .45;
  float side = smoothstep(-.1, .9, dot(wn.xz, vec2(.52, .85))), foot = 1. - smoothstep(-.5, .9 + 2.4 * koV(vec2(an * 2.6, 0.) + floor(vKw.xz * .31) * 3.7), vKw.y), high = exp(-max(vKw.y - .6, 0.) * .28), mo = clamp((foot * .95 + side * high * .6) * ${F(trunk)}, 0., 1.);
  mo = smoothstep(.46, .86, mo * .75 + no * .62 - .16); float lu = dot(diffuseColor.rgb, vec3(.33)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .115, .024) * (.35 + 7. * lu), mo * .8); kRough += .1 * mo;
  diffuseColor.rgb *= mix(.62, 1., smoothstep(0., .5, vKw.y)) * (.86 + .28 * koV(vec2(an * 2., vKw.y * .5) + vKw.xz * .1)); }` : ''}
 ${ground ? `kPool = smoothstep(.6, .74, koV(vKw.xz * .55) * .75 + koV(vKw.xz * 2.3) * .3) * smoothstep(.35, .9, uWet) * ${F(ground)};` : ''}
 diffuseColor.rgb *= 1. - uWet * ${F(wet)} * (.55 + .45 * smoothstep(-.4, .6, kUp)); diffuseColor.rgb *= 1. - .45 * kPool;`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n KO_ROUGH')
    // zemina má vlastní výpočet drsnosti, proto se vlhkost přidává až před osvětlením
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 normal = normalize(mix(normal, geometryNormal, .85 * smoothstep(.45, .05, dot(geometryNormal, normalize(vViewPosition))))); // na obrysu bez reliéfu: jinak protisvětlo kreslí zubaté bílé linky
 roughnessFactor = clamp(roughnessFactor + kRough, .05, 1.); roughnessFactor = mix(roughnessFactor, ${F(ground ? .5 : .32)}, uWet * (.25 + .6 * smoothstep(-.2, .7, kUp))); roughnessFactor = mix(roughnessFactor, .07, kPool);
 ${fold ? `{ vec2 q = vKw.xz * 1.6 + vKw.y * 1.3; float e = .22, a = koV(q) + .4 * koV(q * 2.7), dx = koV(q + vec2(e, 0.)) + .4 * koV((q + vec2(e, 0.)) * 2.7) - a, dy = koV(q + vec2(0., e)) + .4 * koV((q + vec2(0., e)) * 2.7) - a; normal = normalize(normal - (normalize(vKx) * dx + normalize(cross(vKx, vKy)) * dy) * ${F(fold)}); }` : ''}
 ${ground ? 'normal = normalize(mix(normal, geometryNormal, kPool));' : ''}
 ${edge ? `if (kBox > .5) { vec3 w = (1. - smoothstep(vec3(0.), vec3(${F(.014 * edge)}), kD)) * sign(vKp.xyz); normal = normalize(normal + (normalize(vKx) * w.x + normalize(vKy) * w.y + normalize(cross(vKx, vKy)) * w.z) * .55); }` : ''}`)
    .replace('KO_ROUGH', '')
    // levný odraz okolí ze dvou barev (obloha, zem): kov není černý a mokré povrchy se lesknou i bez mapy prostředí
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 { vec3 kV = normalize(vViewPosition), kR = reflect(-kV, normal); float kG = 1. - material.specularRoughness, kF = pow(1. - saturate(dot(normal, kV)), 5.);
   vec3 kEnv = mix(uGnd, uSky, smoothstep(-.25, .75, dot(kR, (viewMatrix * vec4(0., 1., 0., 0.)).xyz)));
   reflectedLight.indirectSpecular += kEnv * (material.specularColor + (max(vec3(kG), material.specularColor) - material.specularColor) * kF) * mix(kG * kG, .45 + .55 * kG, metalnessFactor); }`); };
  m.customProgramCacheKey = () => 'povrch' + key; return m;
 }
 // Listí a jehličí proti světlu: světlo zezadu (už zastíněné) projde listem v teplejší zelené. Žádná nová textura ani vzorek stínu.
 function leaf(m, k = 1, tone = [1.25, 1.35, .5]) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => { prev && prev.call(m, sh, r);
   sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
 void koLeaf(const in IncidentLight L, const in GeometricContext g, const in PhysicalMaterial m, inout ReflectedLight o) {
  RE_Direct_Physical(L, g, m, o); float back = saturate(-dot(g.normal, L.direction)), thru = pow(saturate(dot(-g.viewDir, L.direction)), 3.);
  o.directDiffuse += L.color * m.diffuseColor * vec3(${tone.map(F).join(',')}) * (back * .35 + thru * 1.3) * ${F(k)}; }
 #undef RE_Direct
 #define RE_Direct koLeaf`); };
  m.customProgramCacheKey = () => 'list' + F(k) + tone + key; return m;
 }
 const std = (t, tint, extra = {}, n = 1) => { const m = new T.MeshStandardMaterial({map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, color: col(tint), roughness: 1, ...extra}); m.normalScale.setScalar(n); return m; };
 const wood = (tint, o = {}) => dress(std(tex.timber, tint, {}, 1.2), {tile: [.75, 1.15], tint: .2, edge: 1, wet: .42, ...o});
 const cloth = (tint, o = {}, extra = {}) => dress(std(tex.cloth, tint, extra, 1.6), {tile: [.55, .55], tint: .08, edge: .5, wet: .4, rep: [2, 2], lift: .5, fold: .7, ...o});
 const paint = (tint, o = {}, extra = {}) => dress(std(tex.rust, tint, {metalness: .1, roughness: .95, ...extra}, 1), {tile: [.9, .9], tint: .06, edge: .8, wet: .2, paint: 1, ...o});
 const metal = (tint, o = {}, extra = {}) => paint(tint, {paint: .55, ...o}, {metalness: .75, roughness: .6, ...extra});
 const earth = (tint, o = {}, extra = {}) => dress(std(tex.soil, tint, extra, 1.6), {tile: [.8, .8], wet: .45, lift: .8, ...o});
 const stone = (tint, o = {}) => { const m = earth(tint, {moss: .8, wet: .35, lift: 1.4, ...o}); return m; };
 const bark = (tint, o = {}, extra = {}) => dress(std(tex.bark, tint, extra, 1.6), {trunk: 1, wet: .42, ...o});
 // řez dřevem s letokruhy (čela válců mají kruhové UV)
 const rings = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#d8c4a4'; g.fillRect(0, 0, 128, 128);
  for (let r = 62; r > 1; r -= 3.1) { g.strokeStyle = `rgba(96,62,34,${.25 + .3 * Math.abs(Math.sin(r * 1.9))})`; g.lineWidth = 1.1 + Math.abs(Math.sin(r)); g.beginPath(); for (let a = 0; a <= 6.4; a += .2) { const q = r + 1.2 * Math.sin(a * 3 + r * .2); g.lineTo(65 + Math.cos(a) * q, 63 + Math.sin(a) * q); } g.stroke(); }
  for (const a of [.4, 2.3, 4.1]) { g.strokeStyle = 'rgba(50,30,16,.55)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(65, 63); g.lineTo(65 + Math.cos(a) * 46, 63 + Math.sin(a) * 46); g.stroke(); }
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; })();
 const cut = tint => dress(new T.MeshStandardMaterial({map: rings, color: col(tint), roughness: .9}), {wet: .4});
 // vlhkost dobíhá: rychle zmokne, pomalu schne
 function update(rain, dt, hemi) { const u = U.uWet, k = Math.max(0, Math.min(1, rain || 0)); u.value += (k - u.value) * Math.min(1, dt * (k > u.value ? .8 : .12)); if (hemi) { U.uSky.value.copy(hemi.color).multiplyScalar(hemi.intensity * .75); U.uGnd.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity * .5); } }
 return {dress, leaf, wood, cloth, paint, metal, earth, stone, bark, cut, cube, isCube, tex, uniforms: U, update};
};
