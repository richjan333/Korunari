'use strict';
// Potok na východě mýtiny – jen vzhled a zvuk. Herní místa (Campaign.sites.brook/fetchStream/wheel/dynamo), kolize
// ani trasy se tu neurčují: modul staví do skupiny, kterou mu předá day2-scene.js (střed x = brook[0] + .55, z = 9).
// Lokální souřadnice skupiny: osa potoka cx(z) = −sin(.55 z)·.45, délka z ∈ ⟨−15,5; 15,5⟩ (stejná trasa jako dřív).
// Obsahuje: kamenité dno, tekoucí hladinu (posouvaná textura proudu + bump, průhledná u břehu, jemné vlnění),
// odlesky, pěnu u kamenů v proudu, mokré bláto na březích, fotoskenované mechové kameny a kapradí (Poly Haven, art/ph_*.glb;
// bez nich procedurální záloha), 3D stébla trávy a rákos s palicemi pohupované větrem, kontaktní stíny a vrhané stíny
// a tiché zurčení přes WebAudio z ../../audio.js (window.KA), hlasitější čím blíž je hráč.
window.makeBrook = function ({T, col, group, assets}) {
 // vlastní deterministická náhoda – nesmí ubírat čísla ze sdíleného rand() scény (posunula by jiné rozmístění)
 let seed = 0x5b0c7e; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
 const rr = (a, b) => a + (b - a) * rnd();
 const L = 15.5, SEG = 180;
 const cx = z => -Math.sin(z * .55) * .45;
 const hw = z => .54 + .1 * Math.sin(z * 1.7 + 1) + .05 * Math.sin(z * 3.1 + .4); // poloviční šířka vody
 const ox = group.position.x, oz = group.position.z;
 // místa akcí a vodní kolo: sem nedávat rostliny ani kameny (ať nic nezakrývá sud, vědro, kolo a naplavené dřevo)
 const S = window.Campaign && window.Campaign.sites || {};
 const keep = [[S.brook, .8], [S.dynamo, .75], [S.wheel && [S.wheel[0] + .7, 0, S.wheel[2]], 1.05]].filter(k => k[0]).map(([p, r]) => [p[0] - ox, p[2] - oz, r]);
 const free = (x, z, pad = 0) => keep.every(([kx, kz, r]) => Math.hypot(x - kx, z - kz) > r + pad);

 function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; } t.anisotropy = 4; return t;
 }
 // pás podél osy: a(z) a b(z) jsou příčné vzdálenosti od osy (záporné = západní břeh), u jde 0..1 přes šířku, v podél délky
 function ribbon(a, b, y, nx, vScale) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= SEG; j++) { const z = -L + 2 * L * j / SEG, c = cx(z), A = a(z), B = b(z);
   for (let i = 0; i <= nx; i++) { const u = i / nx; pos.push(c + A + (B - A) * u, typeof y === 'function' ? y(u, z) : y, z); uv.push(u, z * vScale); } }
  for (let j = 0; j < SEG; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); } // normála nahoru (pro u rostoucí s x)
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
 }

 // ---------- textury ----------
 // proud: podélné pruhy a vírky, světlé linky = drobné vlnky (slouží jako barva i bump)
 const flowTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#78898a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h, l = rr(10, 46), a = rr(.05, .22);
   g.strokeStyle = rnd() < .55 ? `rgba(235,245,240,${a})` : `rgba(40,60,62,${a})`; g.lineWidth = rr(1, 2.4);
   g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + rr(-6, 6), y + l * .33, x + rr(-6, 6), y + l * .66, x + rr(-3, 3), y + l); g.stroke();
   // kopie přes okraj, ať je dlaždice bez švu
   if (y + l > h) { g.beginPath(); g.moveTo(x, y - h); g.lineTo(x, y - h + l); g.stroke(); } }
 }, true);
 // odlesky: rozptýlené jasné tečky a krátké čárky, posouvané jinou rychlostí než proud
 const glintTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const x = rr(14, w - 14), y = rnd() * h, a = rr(.35, 1); g.fillStyle = `rgba(255,250,225,${a})`; g.fillRect(x, y, rr(1, 3), rr(2, 7)); }
 }, true);
 // průhlednost přes šířku: u břehu skoro čirá voda (je vidět dno), uprostřed sytá
 const edgeAlpha = canvasTex(64, 4, (g, w) => { const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, '#000'); gr.addColorStop(.1, '#3a3a3a'); gr.addColorStop(.3, '#c0c0c0'); gr.addColorStop(.5, '#e6e6e6'); gr.addColorStop(.7, '#c0c0c0'); gr.addColorStop(.9, '#3a3a3a'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, w, 4); });
 // dno: oblázky a písek
 const bedTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#5a4b36'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { const r = rr(2, 7), x = rnd() * w, y = rnd() * h, v = rr(.6, 1.15);
   g.fillStyle = `rgb(${110 * v | 0},${100 * v | 0},${82 * v | 0})`; g.beginPath(); g.ellipse(x, y, r, r * rr(.6, 1), rnd() * 3, 0, 7); g.fill(); }
 }, true);
 // bláto: tmavé mokré skvrny, okraj do ztracena (alpha přes u: 0 = u vody, 1 = venku)
 const mudTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#4a3826'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const v = rr(.55, 1.1); g.fillStyle = `rgba(${70 * v | 0},${54 * v | 0},${36 * v | 0},.7)`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rr(3, 12), rr(2, 6), rnd() * 3, 0, 7); g.fill(); }
 }, true);
 const mudAlpha = canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, '#fff'); gr.addColorStop(.45, '#d0d0d0'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // zubatý vnější okraj
  for (let i = 0; i < 60; i++) { const y = rnd() * h; g.fillStyle = rnd() < .5 ? '#000' : '#aaa'; g.fillRect(w * rr(.55, .9), y, w, rr(1, 4)); }
 }, true);
 // kapradí (záloha bez fotoskenu): list se zpeřením (alphaTest)
 const fernTex = canvasTex(64, 256, (g, w, h) => {
  g.strokeStyle = '#3b5a22'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 6); g.stroke();
  for (let y = h - 14; y > 8; y -= 9) { const k = Math.sin((h - y) / h * Math.PI) * .9 + .1, l = w * .46 * k;
   for (const s of [-1, 1]) { g.fillStyle = (y / 9 | 0) % 2 ? '#4f7a2c' : '#5e8a34'; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * l * .6, y - 7, w / 2 + s * l, y - 2); g.quadraticCurveTo(w / 2 + s * l * .5, y + 2, w / 2, y + 3); g.fill(); } }
 });

 // ---------- dno, hladina, odlesky ----------
 const bedMat = new T.MeshStandardMaterial({map: bedTex, color: col(0xb8a888), roughness: 1});
 bedTex.repeat.set(1, 1);
 const bed = new T.Mesh(ribbon(z => -hw(z) - .1, z => hw(z) + .1, (u) => .028 - .02 * Math.sin(u * Math.PI), 6, .45), bedMat);
 bed.receiveShadow = true; group.add(bed);
 const waterMat = new T.MeshStandardMaterial({color: col(0x2d5c63), map: flowTex, bumpMap: flowTex, bumpScale: .018, alphaMap: edgeAlpha,
  emissive: col(0x081c20), roughness: .12, metalness: .25, transparent: true, opacity: .92, depthWrite: false});
 const water = new T.Mesh(ribbon(z => -hw(z), z => hw(z), .058, 6, .5), waterMat);
 water.renderOrder = 3; water.receiveShadow = true; group.add(water);
 const glintMat = new T.MeshBasicMaterial({map: glintTex, alphaMap: edgeAlpha, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false});
 const glint = new T.Mesh(ribbon(z => -hw(z) * .9, z => hw(z) * .9, .062, 4, .35), glintMat);
 glint.renderOrder = 4; group.add(glint);
 const wp = water.geometry.attributes.position, wBase = Float32Array.from(wp.array);

 // ---------- bláto na březích ----------
 const mudMat = new T.MeshStandardMaterial({map: mudTex, bumpMap: mudTex, bumpScale: .012, alphaMap: mudAlpha, color: col(0x7c6c58), roughness: .55, metalness: .05, transparent: true, depthWrite: false, side: T.DoubleSide}); // západní pás má u proti směru x
 for (const s of [-1, 1]) { const inner = z => s * (hw(z) - .04), outer = z => s * (hw(z) + .42 + .16 * Math.sin(z * 2.3 + s * 2) + .08 * Math.sin(z * 5.7));
  const m = new T.Mesh(ribbon(inner, outer, .03, 3, .35), mudMat); m.renderOrder = 1; m.receiveShadow = true; group.add(m); }

 // ---------- vítr: jemné pohupování stébel ve vertex shaderu (výška nad zemí = výchylka) ----------
 const wind = {value: 0};
 function sway(mat, amp) {
  mat.onBeforeCompile = sh => { sh.uniforms.uWind = wind;
   sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    float hh = max(position.y, 0.0); vec3 wp0 = (modelMatrix * vec4(position, 1.0)).xyz;
    #ifdef USE_INSTANCING
    wp0 = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
    #endif
    transformed.x += sin(uWind * 1.7 + wp0.z * 1.3 + wp0.x * .7) * ${amp.toFixed(3)} * hh * hh;
    transformed.z += sin(uWind * 1.2 + wp0.x * 1.9) * ${(amp * .6).toFixed(3)} * hh * hh;`); };
  mat.customProgramCacheKey = () => 'brook-sway-' + amp; return mat;
 }
 // ---------- kontaktní stíny: měkká tmavá skvrna pod kameny a trsy (mimo dosah vrhaných stínů pomáhá „posadit“ věci na zem) ----------
 const blobTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.45, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
 const blobs = [];
 function blob(x, z, w, d, o, y = .036) { blobs.push({x, z, w, d, o, y}); }
 function flushBlobs() { // jeden mesh pro všechny skvrny
  const pos = [], uv = [], idx = [];
  for (const b of blobs) { const n = pos.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const w = b.w * (.7 + .3 * b.o), d = b.d * (.7 + .3 * b.o); pos.push(b.x + (u - .5) * w, b.y, b.z + (v - .5) * d); uv.push(u, v); } idx.push(n, n + 2, n + 1, n, n + 3, n + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // síla skvrny (o) určuje její velikost; tmavost dává alfa textury
  const m = new T.Mesh(g, new T.MeshBasicMaterial({color: 0x000000, alphaMap: blobTex, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1}));
  m.renderOrder = 2; group.add(m); return m;
 }

 // Pozn.: InstancedMesh v r128 ořezává podle obalu základní geometrie u počátku skupiny → všem instancím frustumCulled = false.
 // ---------- kameny: fotoskeny Poly Haven (ph_rock_moss_set_01), záložně procedurální ----------
 const ph = assets && assets.ph || {};
 const rockNames = ['rock_moss_set_01_rock01', 'rock_moss_set_01_rock02', 'rock_moss_set_01_rock03', 'rock_moss_set_01_rock04', 'rock_moss_set_01_rock05', 'rock_moss_set_01_rock06'];
 const meshOf = (src, name) => { let mesh = null; const node = src && src.getObjectByName(name); node && node.traverse(m => { if (!mesh && m.isMesh) mesh = m; }); return mesh; };
 const stoneM = [new T.MeshStandardMaterial({color: col(0x8a8378), roughness: .9, flatShading: true}), new T.MeshStandardMaterial({color: col(0x6f6c63), roughness: .85, flatShading: true}),
  new T.MeshStandardMaterial({color: col(0x667048), roughness: 1, flatShading: true})];
 const wetStone = new T.MeshStandardMaterial({color: col(0x55534d), roughness: .3, metalness: .1, flatShading: true});
 function stone(x, y, z, r, mat, sy = .6) {
  const g = new T.DodecahedronGeometry(r, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = .82 + .3 * Math.abs(Math.sin(p.getX(i) * 37 + p.getZ(i) * 19 + r * 50)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.position.set(x, y, z); m.scale.y = sy; m.rotation.y = rnd() * 6.3; m.castShadow = m.receiveShadow = true; group.add(m); return m;
 }
 // instancované fotoskeny: places = [{x,z,size,v,sink,yaw,tilt}], size = největší rozměr v metrech
 const phRocks = [];
 function rockSet(places, wet) {
  const byVar = new Map(), o = new T.Object3D();
  for (const p of places) { const mesh = meshOf(ph.rocks, rockNames[p.v % rockNames.length]); if (!mesh) return false;
   mesh.geometry.computeBoundingBox(); const bb = mesh.geometry.boundingBox, dim = ((bb.max.x - bb.min.x) + (bb.max.z - bb.min.z)) / 2, s = p.size / dim; // size = průměrný půdorys
   o.position.set(p.x, (-bb.min.y - (bb.max.y - bb.min.y) * p.sink) * s, p.z); o.rotation.set(p.tilt || 0, p.yaw, 0); o.scale.set(s, s * (p.flat || 1), s); o.updateMatrix();
   if (!byVar.has(mesh)) byVar.set(mesh, []); byVar.get(mesh).push(o.matrix.clone()); }
  for (const [mesh, list] of byVar) {
   let mat = mesh.material; if (wet) { mat = mat.clone(); mat.color = col(0x9a9890); mat.roughness = .28; mat.roughnessMap = null; mat.metalness = .05; }
   const im = new T.InstancedMesh(mesh.geometry, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; group.add(im); phRocks.push(im); }
  return true;
 }
 const bankRocks = [], streamRocks = [];
 for (let i = 0; i < 40; i++) { const z = rr(-L + .4, L - .4), s = rnd() < .5 ? -1 : 1, d = hw(z) + rr(-.06, .4), x = cx(z) + s * d; if (!free(x, z, .15)) continue;
  const big = rnd() < .25, size = big ? rr(.7, 1.0) : rr(.3, .5); bankRocks.push({x, z, size, v: i, sink: big ? .22 : .16, yaw: rnd() * 6.3, flat: rr(.8, 1.05)});
  blob(x, z, size * 2.1, size * 1.9, big ? .9 : .7);
  if (rnd() < .45) { const a = rnd() * 6.3, q = size * rr(.6, .9); bankRocks.push({x: x + Math.cos(a) * q, z: z + Math.sin(a) * q, size: size * rr(.35, .55), v: i + 3, sink: .2, yaw: rnd() * 6.3}); } }
 const foams = [], foamTex = canvasTex(64, 128, (g, w, h) => { g.lineCap = 'round';
  for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(255,255,255,${rr(.6, .95)})`; g.lineWidth = rr(2, 4); g.beginPath(); g.arc(w / 2, h * .78, rr(10, 18), Math.PI + rr(.2, .6), 2 * Math.PI - rr(.2, .6)); g.stroke(); }
  for (let i = 0; i < 14; i++) { const x = w / 2 + rr(-14, 14), y = h * rr(.1, .7); g.strokeStyle = `rgba(255,255,255,${rr(.15, .5) * y / h * 1.4})`; g.lineWidth = rr(1, 2.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x - w / 2) * .3, y - rr(8, 22)); g.stroke(); } });
 const foamMat = new T.MeshBasicMaterial({map: foamTex, transparent: true, opacity: .55, depthWrite: false});
 for (let i = 0; i < 14; i++) { const z = -L + 1.2 + i * (2 * L - 2.4) / 13 + rr(-.4, .4), x = cx(z) + rr(-.5, .5) * hw(z); if (!free(x, z, -.2)) continue;
  const size = rr(.28, .42); streamRocks.push({x, z, size, v: i * 2 + 1, sink: .32, yaw: rnd() * 6.3, flat: .8});
  const f = new T.Mesh(new T.PlaneGeometry(size * 1.5, size * 2.6), foamMat); f.rotation.x = -Math.PI / 2; f.position.set(x, .066, z - size * .55); f.renderOrder = 5;
  f.userData = {ph: rnd() * 6.3}; group.add(f); foams.push(f); }
 const scanned = !!ph.rocks && rockSet(bankRocks, false) && rockSet(streamRocks, true);
 if (!scanned) { for (const r of bankRocks) stone(r.x, .04, r.z, r.size * .45, stoneM[r.v % 3], .6); for (const r of streamRocks) stone(r.x, .035, r.z, r.size * .45, wetStone, .55); }
 // drobné oblázky na dně (prosvítají mělkou vodou u břehu)
 { const g = new T.DodecahedronGeometry(1, 0), pm = [new T.MeshStandardMaterial({color: col(0x7d7466), roughness: .5, flatShading: true}), new T.MeshStandardMaterial({color: col(0x9a8f7c), roughness: .5, flatShading: true})], o = new T.Object3D();
  for (const mat of pm) { const list = [];
   for (let i = 0; i < 70; i++) { const z = rr(-L + .2, L - .2), u = (rnd() < .5 ? -1 : 1) * rr(.45, 1) * hw(z); o.position.set(cx(z) + u, .018, z); o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); const r = rr(.025, .06); o.scale.set(r, r * .5, r * rr(.8, 1.3)); o.updateMatrix(); list.push(o.matrix.clone()); }
   const im = new T.InstancedMesh(g, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.receiveShadow = true; im.frustumCulled = false; group.add(im); } }

 // ---------- kapradí: fotosken Poly Haven (ph_fern_02), záložně listy z textury ----------
 const fernNames = ['fern_02_a', 'fern_02_b', 'fern_02_c', 'fern_02_d'], fernSpots = [];
 for (let i = 0; i < 40; i++) { const z = rr(-L + .5, L - .5), s = rnd() < .5 ? -1 : 1, d = hw(z) + rr(.45, 1.35), x = cx(z) + s * d; if (!free(x, z, .4)) continue;
  fernSpots.push({x, z, size: rr(1.0, 1.6) * (d < hw(z) + .6 ? .85 : 1.1), v: i, yaw: rnd() * 6.3}); blob(x, z, 1.1, 1.1, .55); }
 const ferns = [], fernMeshes = [];
 if (ph.fern) { const byVar = new Map(), o = new T.Object3D();
  for (const p of fernSpots) { const mesh = meshOf(ph.fern, fernNames[p.v % 4]); if (!mesh) continue; mesh.geometry.computeBoundingBox(); const bb = mesh.geometry.boundingBox,
    s = p.size / Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z); o.position.set(p.x, -bb.min.y * s, p.z); o.rotation.set(0, p.yaw, 0); o.scale.setScalar(s); o.updateMatrix();
   if (!byVar.has(mesh)) byVar.set(mesh, []); byVar.get(mesh).push(o.matrix.clone()); ferns.push(p); }
  for (const [mesh, list] of byVar) { const mat = sway(mesh.material.clone(), .05), im = new T.InstancedMesh(mesh.geometry, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m));
   im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
   // průsvitné listy: stín podle tvaru listu, ne celého čtyřúhelníku
   im.customDepthMaterial = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, map: mesh.material.map, alphaTest: mesh.material.alphaTest || .5});
   group.add(im); fernMeshes.push(im); } }
 if (!fernMeshes.length) { const list = [];
  for (const p of fernSpots) { const n = 6, a0 = rnd() * 6.3; for (let k = 0; k < n; k++) { const a = a0 + k * 6.283 / n, l = p.size * .6; list.push({x: p.x, z: p.z, w: l * .32, h: l, yaw: a + Math.PI / 2, tilt: rr(.75, 1.05), y: .02}); } ferns.push(p); }
  const pos = [], uv = [], idx = [];
  for (const c of list) { const ca = Math.cos(c.yaw), sa = Math.sin(c.yaw), tx = Math.sin(c.tilt) * c.h, ty = Math.cos(c.tilt) * c.h, n = pos.length / 3, px = [-c.w / 2, c.w / 2, c.w / 2, -c.w / 2], py = [0, 0, ty, ty], pz = [0, 0, tx, tx];
   for (let k = 0; k < 4; k++) { pos.push(c.x + px[k] * ca + pz[k] * sa, c.y + py[k], c.z - px[k] * sa + pz[k] * ca); uv.push(k === 1 || k === 2 ? 1 : 0, k < 2 ? 0 : 1); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshStandardMaterial({map: fernTex, color: col(0xc8dca8), alphaTest: .45, side: T.DoubleSide, roughness: .85})); m.castShadow = m.receiveShadow = true;
  m.customDepthMaterial = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, map: fernTex, alphaTest: .45}); group.add(m); fernMeshes.push(m); }

 // ---------- vlhká tráva a rákos: skutečná 3D stébla (zúžená, prohnutá, barva od tmavé báze ke světlé špičce) ----------
 const bp = [], bc = [], bn = [], bi = [], cA = new T.Color(), cB = new T.Color(), cc = new T.Color();
 function blade(x, z, h, w, yaw, lean, base, tip) {
  const dx = Math.cos(yaw), dz = Math.sin(yaw), sx = -dz, sz = dx, n0 = bp.length / 3, SEGS = 4; cA.setHex(base); cB.setHex(tip);
  for (let k = 0; k <= SEGS; k++) { const t = k / SEGS, bend = lean * t * t * h, ww = w * (1 - t * .92) * .5, y = h * t * (1 - .25 * lean * lean * t), px = x + dx * bend, pz = z + dz * bend;
   cc.copy(cA).lerp(cB, Math.pow(t, .8)).convertSRGBToLinear(); // vertex barvy jsou lineární
   for (const side of [-1, 1]) { bp.push(px + sx * ww * side, y, pz + sz * ww * side); bc.push(cc.r, cc.g, cc.b); const nl = Math.hypot(dx * .6, 1, dz * .6); bn.push(-dx * .6 / nl, 1 / nl, -dz * .6 / nl); } }
  for (let k = 0; k < SEGS; k++) { const a = n0 + k * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
 }
 const grassPal = [[0x1c2a12, 0x4f7a26], [0x1f2e14, 0x5f8a2e], [0x243318, 0x6e8f34], [0x3a3a22, 0x9a8a50]];
 let tufts = 0;
 for (let i = 0; i < 210; i++) { const z = rr(-L + .2, L - .2), s = rnd() < .5 ? -1 : 1, d = hw(z) + rr(.05, 1.1), x = cx(z) + s * d; if (!free(x, z)) continue;
  if (bankRocks.some(r => Math.hypot(r.x - x, r.z - z) < r.size * .55)) continue; // tráva neroste skrz kameny
  const wet = d < hw(z) + .45, n = 9 + (rnd() * 8 | 0), hmax = rr(.25, .5) * (wet ? 1.2 : 1); tufts++;
  for (let k = 0; k < n; k++) { const pal = grassPal[rnd() < .1 ? 3 : (rnd() * 3 | 0)], a = rnd() * 6.3;
   blade(x + rr(-.07, .07), z + rr(-.07, .07), hmax * rr(.55, 1), rr(.03, .05), a, rr(.25, .7), pal[0], pal[1]); }
  if (rnd() < .35) blob(x, z, .5, .5, .4); }
 // rákos: dlouhé úzké listy + stonky s palicemi, jen těsně u vody
 const reedSpots = [];
 for (let i = 0; i < 16; i++) { const z = rr(-L + 1, L - 1), s = rnd() < .5 ? -1 : 1, x0 = cx(z) + s * (hw(z) + rr(-.08, .12)); if (!free(x0, z, .3)) continue;
  reedSpots.push([x0, z]); for (let k = 0; k < 11; k++) blade(x0 + rr(-.12, .12), z + rr(-.12, .12), rr(.6, 1.15), rr(.04, .06), rnd() * 6.3, rr(.15, .45), 0x2c3a1a, 0x6f7f3a); blob(x0, z, .7, .7, .5); }
 const bladeG = new T.BufferGeometry(); bladeG.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bladeG.setAttribute('color', new T.Float32BufferAttribute(bc, 3)); bladeG.setAttribute('normal', new T.Float32BufferAttribute(bn, 3)); bladeG.setIndex(bi);
 const blades = new T.Mesh(bladeG, sway(new T.MeshStandardMaterial({vertexColors: true, side: T.DoubleSide, roughness: .75}), .09));
 blades.castShadow = blades.receiveShadow = true;
 // stín stébel se pohupuje spolu s nimi
 blades.customDepthMaterial = sway(new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking}), .09); group.add(blades);
 const reeds = [];
 { const stemG = new T.CylinderGeometry(.006, .01, 1, 5), headG = new T.CylinderGeometry(.024, .024, .16, 8), tipG = new T.CylinderGeometry(.003, .005, .12, 4);
  stemG.translate(0, .5, 0); headG.translate(0, .08, 0); tipG.translate(0, .06, 0);
  const sm = [], hm = [], tm = [], o = new T.Object3D();
  for (const [x0, z] of reedSpots) for (let k = 0; k < 3; k++) { const h = rr(.9, 1.35), x = x0 + rr(-.08, .08), zz = z + rr(-.08, .08), rx = rr(-.08, .08), rz = rr(-.08, .08);
   o.position.set(x, 0, zz); o.rotation.set(rx, 0, rz); o.scale.set(1, h, 1); o.updateMatrix(); sm.push(o.matrix.clone());
   const top = new T.Vector3(0, h, 0).applyEuler(new T.Euler(rx, 0, rz)); o.position.set(x + top.x, top.y - .2, zz + top.z); o.scale.set(1, 1, 1); o.updateMatrix(); hm.push(o.matrix.clone());
   o.position.y += .16; o.updateMatrix(); tm.push(o.matrix.clone()); reeds.push(1); }
  const add = (g, mat, list) => { const im = new T.InstancedMesh(g, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; group.add(im); };
  add(stemG, sway(new T.MeshStandardMaterial({color: col(0x6f7d3e), roughness: .8}), .05), sm);
  add(headG, new T.MeshStandardMaterial({color: col(0x5a3a22), roughness: .95}), hm); add(tipG, new T.MeshStandardMaterial({color: col(0x7a6a44), roughness: .9}), tm); }
 for (const r of bankRocks.concat(streamRocks)) if (r.size > .35) blob(r.x, r.z, r.size * 2.4, r.size * 2.2, .6);
 flushBlobs();

 // ---------- zvuk: tiché zurčení (WebAudio z audio.js, respektuje jeho hlasitost Okolí a ztlumení) ----------
 let snd = null;
 function sound(s) {
  const KA = window.KA, ac = KA && KA.ctx && KA.ctx(); if (!ac || ac.state !== 'running') return;
  if (!snd) { const n = ac.sampleRate * 2, buf = ac.createBuffer(1, n, ac.sampleRate), dd = buf.getChannelData(0); let b = 0;
   for (let i = 0; i < n; i++) { b = .97 * b + .03 * (Math.random() * 2 - 1); dd[i] = (Math.random() * 2 - 1) * .5 + b * 4; }
   const out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
   const layer = (f, q, lfo, depth, v) => { const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = .9 + Math.random() * .2;
    const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = v;
    const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = lfo; og.gain.value = depth; o.connect(og); og.connect(fl.frequency); o.start();
    src.connect(fl); fl.connect(g); g.connect(out); src.start(0, Math.random()); };
   layer(520, .8, .19, 160, .9); layer(1500, 1.6, .53, 600, .45); layer(3200, 2.5, 1.3, 900, .18);
   snd = {out}; }
  // vzdálenost k ose potoka (ve světových souřadnicích); výš na plošině je potok tišší
  const lx = s.x - ox, lz = Math.max(-L, Math.min(L, s.z - oz)), dx = Math.max(0, Math.abs(lx - cx(lz)) - hw(lz)), dz = Math.max(0, Math.abs(s.z - oz) - L);
  const d = Math.hypot(dx, dz, (s.y || 0) * .7), near = Math.max(0, 1 - d / 13) ** 1.7, v = KA.vol || {};
  const target = KA.muted ? 0 : .11 * near * (v.a == null ? .6 : v.a) * (v.m == null ? .8 : v.m);
  snd.out.gain.setTargetAtTime(target, ac.currentTime, .6); KA.amb = KA.amb || {}; KA.amb.brook = target;
 }

 // ---------- animace ----------
 const t0 = performance.now();
 function update(s, dt) {
  const t = (performance.now() - t0) / 1000;
  flowTex.offset.y = (t * .55) % 1;      // proud teče k −z
  glintTex.offset.y = (t * .38) % 1; glintTex.offset.x = Math.sin(t * .7) * .02;
  const dark = s && s.dark || 0; glintMat.opacity = (.45 + .2 * Math.sin(t * 2.3)) * (1 - .8 * dark);
  for (let i = 0; i < wp.count; i++) { const x = wBase[i * 3], z = wBase[i * 3 + 2]; wp.array[i * 3 + 1] = wBase[i * 3 + 1] + .006 * Math.sin(z * 4.1 + t * 3.2 + x * 6) * Math.sin(z * 1.3 - t * 1.7); }
  wp.needsUpdate = true;
  for (const f of foams) { const w = Math.sin(t * 2.6 + f.userData.ph); f.scale.set(1 + .08 * w, 1 + .12 * Math.sin(t * 1.9 + f.userData.ph), 1); f.rotation.z = .06 * w; }
  foamMat.opacity = .45 + .12 * Math.sin(t * 3.1);
  wind.value = t;
  if (s) sound(s);
 }
 // jen pro testy/ladění: počty prvků a hlasitost zurčení
 const info = () => ({scanned, tufts, ferns: ferns.length, fernMeshes: fernMeshes.length, rocks: bankRocks.length + streamRocks.length, foams: foams.length, reeds: reeds.length, blobs: blobs.length, flow: +flowTex.offset.y.toFixed(3), sound: snd ? +(window.KA.amb.brook || 0).toFixed(4) : null});
 return {update, info, water, cx, hw};
};
