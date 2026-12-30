'use strict';
// Atmosféra lesa: denní doba (den → soumrak → měsíční noc → svítání), mlha u země a ve směru slunce, teplé světlo ohně se stínem.
// Volá se z day2-scene.js až PO nastavení základních světel ve forest.js, takže jejich hodnoty jen přepisuje; pravidel hry se netýká.
(() => {
 const clamp = v => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
 // Mihotání ohně: součet nesoudělných sinů, plynulé, 0…1 (kolem .5), bez viditelného opakování.
 const flicker = t => .5 + .2 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + .16 * Math.sin(t * 12.7 + 2 * Math.sin(t * 1.9)) + .14 * Math.sin(t * 2.3 + .7);
 // a = vyhlazené s.dark; vrací hloubku noci (0 den … 1 noc) a váhu soumraku. První noc zůstává světlejší (útěk musí být čitelný).
 const phases = (a, day) => { const night = smooth(.6, .88, a) * (day >= 2 ? 1 : .7); return {night, dusk: smooth(.28, .6, a) * (1 - night)}; };

 // Mlha: PBR materiály mají navíc přízemní opar a teplejší nádech proti slunci. Ostatní materiály zůstávají u původní lineární mlhy.
 function patchFog(T) {
  const C = T.ShaderChunk; if (C.fog_vertex.includes('vFogY')) return;
  C.fog_pars_vertex += '\n#if defined(USE_FOG) && defined(STANDARD)\nvarying float vFogY; varying float vFogS;\n#endif';
  C.fog_vertex += `\n#if defined(USE_FOG) && defined(STANDARD)
 vFogY = dot(viewMatrix[1].xyz, mvPosition.xyz) + cameraPosition.y;
 vFogS = max(0., dot(normalize(mvPosition.xyz), (viewMatrix * vec4(-.5272, .0, -.8497, 0.)).xyz));
#endif`;
  C.fog_pars_fragment += '\n#if defined(USE_FOG) && defined(STANDARD)\nvarying float vFogY; varying float vFogS;\n#endif';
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
  fogTone *= 1. + vFogS * vFogS * vFogS * mix(vec3(.15, .2, .25), vec3(.85, .5, .1), smoothstep(.2, .36, fogColor.r));
 #endif
 gl_FragColor.rgb = mix( gl_FragColor.rgb, fogTone, fogFactor );
#endif`;
 }

 function create({T, scene, col, fireLight, firePos}) {
  let sun, hemi, fill, self, a = null, dawn = 0, ready = false, info = {night: 0, dusk: 0}, frame = 0, exposure = 1, casterAt = -1e9, shadowNear = false, fogBase = null;
  const sc = document.createElement('canvas'); sc.width = 64; sc.height = 128; const sky = new T.CanvasTexture(sc); sky.encoding = T.sRGBEncoding; let skyKey = '';
  const C = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, col(v)])), tmp = new T.Color(), sph = new T.Sphere(), dir = new T.Vector3();
  // paleta fází: slunce/měsíc, obloha, odraz od země, výplň od kamery
  const DAY = C({sun: 0xffc284, sky: 0xc4b89a, ground: 0x5a4128, fill: 0xc9b08a}), DUSK = C({sun: 0xff7a3c, sky: 0x9a84a0, ground: 0x4a3328, fill: 0xa98a94}),
   DAWN = C({sun: 0xffa088, sky: 0xa6a4bc, ground: 0x4a3a34, fill: 0xb79ca0}), NIGHT = C({sun: 0x86a8ea, sky: 0x5877b4, ground: 0x1d2638, fill: 0x5c78b4});
  const I = {day: [3.8, 1.75, .9], dusk: [2.4, 1.25, .62], night: [1.5, 1, .42]};
  const SKY = {day: [[58, 62, 54], [126, 122, 94], [62, 74, 68]], dusk: [[54, 42, 58], [128, 90, 74], [58, 46, 50]], dawn: [[62, 62, 80], [128, 104, 104], [62, 62, 70]], night: [[14, 22, 44], [36, 54, 90], [14, 22, 38]]};
  const mix3 = (d, u, n) => d.map((v, i) => { const x = v + (u[i] - v) * info.dusk; return x + (n[i] - x) * info.night; });
  const mixCol = (out, k) => out.copy(DAY[k]).lerp(tmp.copy(DUSK[k]).lerp(DAWN[k], dawn), info.dusk).lerp(NIGHT[k], info.night);
  // měkká záře kolem ohně (náhrada bloomu za jeden sprite)
  const gc = document.createElement('canvas'); gc.width = gc.height = 64; { const g = gc.getContext('2d'), r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, 'rgba(255,190,110,.8)'); r.addColorStop(.3, 'rgba(255,140,60,.28)'); r.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
  const glow = new T.Sprite(new T.SpriteMaterial({map: new T.CanvasTexture(gc), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false})); glow.position.set(firePos[0], firePos[1] + .75, firePos[2]); glow.visible = false; scene.add(glow);
  // kapky tříštící se o zem kolem hráče
  const N = 150, sg = new T.BufferGeometry(), sp = new Float32Array(N * 3); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
  const splash = new T.Points(sg, new T.PointsMaterial({color: col(0xb4c8e4), size: .07, transparent: true, opacity: .6, depthWrite: false, fog: false})); splash.frustumCulled = false; splash.visible = false; scene.add(splash);

  function paintSky() {
   const S = SKY.dusk.map((c, i) => c.map((v, j) => v + (SKY.dawn[i][j] - v) * dawn)), [top, mid, low] = [0, 1, 2].map(i => mix3(SKY.day[i], S[i], SKY.night[i]).map(Math.round)), key = [top, mid, low].join();
   if (key === skyKey) return; skyKey = key;
   const g = sc.getContext('2d'), v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, `rgb(${top})`); v.addColorStop(.5, `rgb(${mid})`); v.addColorStop(1, `rgb(${low})`); g.fillStyle = v; g.fillRect(0, 0, 64, 128);
   const n = info.night, r = g.createRadialGradient(54, 16, 1, 54, 16, 70); r.addColorStop(0, `rgba(${n > .5 ? '150,180,235' : '255,190,115'},${.75 * Math.abs(1 - 2 * n) * (n > .5 ? .5 : 1)})`); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 128); sky.needsUpdate = true;
   fogBase = new T.Color(mid[0] / 255, mid[1] / 255, mid[2] / 255); // r128 míchá mlhu až po převodu do sRGB, barva je proto přímo zobrazovaná
  }
  // Do stínu ohně patří jen blízké jednotlivé objekty (vrstva 1): žádná tráva ani vzdálený les.
  function markCasters() {
   scene.traverse(o => { if (!o.isMesh) return; let on = false;
    if (o.castShadow && !o.isInstancedMesh && o.geometry) { if (o.isSkinnedMesh) on = o.getWorldPosition(dir).distanceTo(glow.position) < 7; else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); sph.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); on = sph.radius > .2 && sph.center.y > firePos[1] - .5 && sph.center.distanceTo(glow.position) < sph.radius + 3.6; } }
    if (on) o.layers.enable(1); else o.layers.disable(1); });
  }
  // Rozpočet stínů: slunce/měsíc a oheň se střídají po snímcích, takže druhý zdroj stínu skoro nic nestojí.
  function installShadows(renderer) {
   const sm = renderer.shadowMap, orig = sm.render;
   sm.render = function (lights, sceneArg, cam) {
    frame++; const main = lights.filter(l => l !== fireLight), fire = lights.includes(fireLight);
    if (main.some(l => !l.shadow.map) || frame % 2 === 0) orig.call(sm, main, sceneArg, cam);
    if (fire && fireLight.intensity > .05 && (!fireLight.shadow.map || shadowNear && frame % 6 === 1)) {
     if (performance.now() - casterAt > 1500) { casterAt = performance.now(); markCasters(); }
     const mask = cam.layers.mask; cam.layers.mask = 2; try { orig.call(sm, [fireLight], sceneArg, cam); } finally { cam.layers.mask = mask; } }
   };
  }
  function init() {
   ready = true; for (const o of scene.children) { if (o.isDirectionalLight) { if (o.castShadow || !sun && o.shadow.mapSize.x > 512) sun = o; else fill = o; } else if (o.isHemisphereLight) hemi = o; else if (o.isPointLight) self = self || o; }
   Object.assign(fireLight.shadow.camera, {near: .12, far: 9}); fireLight.shadow.mapSize.set(512, 512); fireLight.shadow.bias = -.006; fireLight.shadow.normalBias = .03; fireLight.shadow.radius = 2;
   let hooked = false; scene.onBeforeRender = r => { if (!hooked) { hooked = true; installShadows(r); } fireLight.castShadow = r.shadowMap.enabled && r.shadowMap.type === T.PCFSoftShadowMap; r.toneMappingExposure = exposure; };
  }
  function update(s, dt) {
   if (!ready) init(); if (!sun || !hemi || !fill) return;
   const d = s.d2, step = Math.min(dt || 0, .1);
   // Soumrak i svítání se rozloží do několika vteřin; ráno má vlastní chladně růžový tón.
   if (a === null) a = s.dark; dawn += ((s.dark < a - .02 ? 1 : 0) - dawn) * Math.min(1, step * (s.dark < a - .02 ? 3 : .25)); a += (s.dark - a) * Math.min(1, step * .8);
   info = phases(a, s.day); const {night, dusk} = info, rain = d ? clamp(d.rain || 0) : 0, [si, hi, fi] = mix3(I.day, I.dusk, I.night);
   sun.intensity = si * (1 - .35 * rain); hemi.intensity = hi * (1 + .08 * rain); fill.intensity = fi;
   mixCol(sun.color, 'sun'); mixCol(hemi.color, 'sky'); mixCol(hemi.groundColor, 'ground'); mixCol(fill.color, 'fill');
   // slunce se večer sklání (dlouhé stíny), měsíc stojí výš
   dir.set(-.62, .43 - .1 * dusk + .4 * night, -1).normalize(); sun.position.copy(sun.target.position).addScaledVector(dir, 40);
   exposure = 1.1 - .06 * dusk + .02 * night;
   paintSky(); if (scene.background !== sky) scene.background = sky;
   if (scene.fog) { scene.fog.color.copy(fogBase); scene.fog.near -= 1 + 1.5 * rain; scene.fog.far -= 6 + 8 * rain; }
   if (self) { self.color.copy(col(0xffd0a0)); self.intensity = 1.25 * night; }
   scene.userData.atmosphere = info;
   // oheň
   const lit = d && d.firePit && d.fuel > 0, k = lit ? Math.min(1, d.fuel * 2.2) : 0, f = flicker(s.time);
   fireLight.intensity = k * (1.5 + .8 * dusk + 2.5 * night) * (.8 + .4 * f); fireLight.distance = 9 + 3 * night;
   fireLight.position.set(.05 * Math.sin(s.time * 5.1), .74 + .05 * f, .05 * Math.sin(s.time * 6.7 + 1));
   shadowNear = lit && night + dusk > .05 && Math.hypot(s.x - firePos[0], s.z - firePos[2]) < 16;
   glow.visible = k > 0; glow.material.opacity = k * (.12 + .2 * dusk + .5 * night) * (.75 + .5 * f); glow.scale.setScalar(2.3 + .5 * f);
   splash.visible = rain > .05; if (splash.visible) { splash.material.opacity = .55 * rain; for (let i = 0; i < N; i++) { const u = s.time * 3.4 + i * .618, c = Math.floor(u), q = u - c, h = Math.sin((i + 1) * 127.1 + c * 311.7) * 43758.5453, g = Math.sin((i + 1) * 269.5 + c * 183.3) * 43758.5453;
    sp[i * 3] = s.x + (h - Math.floor(h) - .5) * 18; sp[i * 3 + 1] = .05 + .32 * q * (1 - q); sp[i * 3 + 2] = s.z + (g - Math.floor(g) - .5) * 18; } sg.attributes.position.needsUpdate = true; }
  }
  return {update, info: () => info};
 }
 const api = {create, phases, flicker, patchFog};
 if (typeof module !== 'undefined') module.exports = api; else { window.Atmosphere = api; if (window.THREE) patchFog(window.THREE); }
})();
