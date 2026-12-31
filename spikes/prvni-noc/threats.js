'use strict';
// Hrozby na zemi (GAME_DESIGN „dole není bezpečno“): krysy velikosti psa přes den, zombie v noci.
// Jen vykreslení – pozice a stav čte ze s.d2.rats / s.d2.zombies (vlastní je platform.js).
window.makeThreats = function ({T, scene, col, shadeTex, rand}) {
 const root = new T.Group(); scene.add(root);
 const fur = new T.MeshStandardMaterial({color: col(0x3b3a3c), roughness: .85});
 const furDark = new T.MeshStandardMaterial({color: col(0x1c1b1d), roughness: .9});
 const skin = new T.MeshStandardMaterial({color: col(0xd49a8c), roughness: .7});
 const eye = new T.MeshStandardMaterial({color: col(0x220806), emissive: col(0xd0281a), emissiveIntensity: 2.4});
 const ratEye = new T.MeshStandardMaterial({color: col(0x120606), emissive: col(0x8a1a10), emissiveIntensity: .8, roughness: .15});
 const tooth = new T.MeshStandardMaterial({color: col(0xe8dcb6), roughness: .5});
 const sph = new T.SphereGeometry(1, 14, 10), cyl = new T.CylinderGeometry(1, 1, 1, 7);
 const part = (g, geo, m, x, y, z, sx, sy, sz) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
 const shadowMat = new T.MeshBasicMaterial({map: shadeTex, transparent: true, opacity: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false});

 // ---------- krysa velikosti psa (~0,85 m bez ocasu, kohoutek ~0,38 m), dopředu = +z ----------
 // Trup je jedna hladká síť (průřezy podél páteře), která se při cvalu ohýbá; srst dělá vrcholová barva a rozčepýřený obrys.
 const SPINE = [[-.47, .30, .05, .05], [-.42, .32, .13, .12], [-.32, .335, .19, .175], [-.18, .34, .205, .19], [-.02, .32, .18, .165], [.12, .31, .155, .15], [.23, .33, .125, .13], [.31, .35, .115, .12], [.40, .355, .105, .105], [.49, .335, .07, .072], [.57, .315, .042, .042], [.60, .31, .012, .012]];
 const ratGeo = (() => { const n = 20, m = 34, pos = [], colr = [], idx = [], c0 = col(0x4a4038), c1 = col(0x211c1b), c2 = col(0x7a6452), c3 = col(0xa8786a), c = new T.Color();
  const at = f => { const x = f * (SPINE.length - 1), i = Math.min(SPINE.length - 2, Math.floor(x)), k = x - i, a = SPINE[Math.max(0, i - 1)], b = SPINE[i], d = SPINE[i + 1], e = SPINE[Math.min(SPINE.length - 1, i + 2)]; return b.map((v, q) => v + .5 * k * (d[q] - a[q] + k * (2 * a[q] - 5 * v + 4 * d[q] - e[q] + k * (3 * (v - d[q]) + e[q] - a[q])))); }; // Catmull–Rom
  for (let j = 0; j <= m; j++) { const [z, y, w, h] = at(j / m); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, up = Math.sin(a), sh = 1 + .05 * Math.sin(i * 5.3 + j * 2.7) * (z < .3 ? 1 : .3), bell = up < 0 ? .92 : 1;
    pos.push(Math.cos(a) * w * sh, y + up * h * sh * bell, z); c.copy(c0).lerp(c1, Math.max(0, up) ** 2 * .85).lerp(c2, Math.max(0, -up - .2) * .8); if (z > .52) c.lerp(c3, (z - .52) / .08); const v = .85 + .3 * (Math.sin(i * 12.9 + j * 78.2) * 43758.5 % 1 + 1) / 2; colr.push(c.r * v, c.g * v, c.b * v); } }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
 const pelt = new T.MeshStandardMaterial({vertexColors: true, roughness: .92}); if (window.PeopleLook) window.PeopleLook.rim(pelt);
 const legGeo = (r0, r1, l) => { const g = new T.CylinderGeometry(r0, r1, l, 8); g.translate(0, -l / 2, 0); return g; }, thighG = legGeo(.055, .03, .13), shankG = legGeo(.027, .015, .12);
 const tailN = 9, tailSeg = Array.from({length: tailN}, (_, k) => { const g = new T.CylinderGeometry(.026 * (1 - k / tailN) + .004, .026 * (1 - (k + 1) / tailN) + .004, .1, 7); g.rotateX(Math.PI / 2); g.translate(0, 0, -.05); return g; });
 function makeRat() {
  const g = new T.Group(), b = new T.Group(); g.add(b); const geo = ratGeo.clone(), trunk = new T.Mesh(geo, pelt); trunk.castShadow = trunk.receiveShadow = true; b.add(trunk);
  const head = new T.Group(); head.position.set(0, .35, .36); b.add(head); // oči, uši, vousy; hlava samotná je součást trupu
  part(head, sph, skin, 0, -.035, .235, .02, .017, .018);
  for (const sx of [-1, 1]) {
   part(head, sph, ratEye, sx * .072, .035, .1, .0135, .0135, .0135);
   const ear = part(head, sph, skin, sx * .085, .105, -.02, .052, .062, .014); ear.rotation.set(-.2, sx * .55, sx * -.3); part(head, sph, furDark, sx * .087, .108, -.032, .05, .06, .012).rotation.copy(ear.rotation);
   part(head, cyl, tooth, sx * .011, -.082, .2, .007, .035, .006);
   for (let w = 0; w < 3; w++) { const m = part(head, cyl, furDark, sx * .09, -.03 + w * .012, .18, .0016, .15, .0016); m.rotation.z = sx * (1.35 + w * .12); m.rotation.x = .2; m.castShadow = false; }
  }
  const legs = [];
  for (const [x, z, front] of [[-.1, .17, 1], [.1, .17, 1], [-.14, -.27, 0], [.14, -.27, 0]]) {
   const hip = new T.Group(), knee = new T.Group(), paw = new T.Group(); hip.position.set(x, .27, z); knee.position.y = -.12; paw.position.y = -.115; const a = new T.Mesh(thighG, fur), c = new T.Mesh(shankG, fur); a.castShadow = c.castShadow = true; if (!front) a.scale.set(1.35, 1, 1.5);
   hip.add(a, knee); knee.add(c, paw); part(hip, sph, fur, 0, -.035, 0, front ? .055 : .07, front ? .1 : .115, front ? .075 : .1); part(knee, sph, fur, 0, 0, 0, .031, .034, .034); // rameno/stehno a kloub, noha drží u těla i ve skoku part(paw, sph, skin, 0, -.008, .03, .03, .013, .05); b.add(hip); legs.push({hip, knee, paw, front, side: x < 0 ? -1 : 1});
  }
  const tail = []; let par = b; for (let k = 0; k < tailN; k++) { const q = new T.Group(); q.position.set(0, k ? 0 : .3, k ? -.092 : -.45); const m = new T.Mesh(tailSeg[k], skin); m.castShadow = true; q.add(m); par.add(q); par = q; tail.push(q); }
  const sh = new T.Mesh(new T.PlaneGeometry(.75, 1.2), shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = .006; g.add(sh);
  g.userData = {b, head, legs, tail, trunk, base: ratGeo.attributes.position.array, phase: rand() * 6, heading: 0, run: 0, bend: 0};
  g.scale.setScalar(1.15); root.add(g); return g;
 }
 // běh: v klusu běží diagonální páry, ve cvalu se odrážejí zadní nohy spolu a páteř se krčí a natahuje
 function animateRat(u, r, t, dt, sp, dh) {
  u.run += (Math.min(1, sp / 2.2) - u.run) * Math.min(1, dt * 8); u.bend += (Math.max(-1, Math.min(1, dh * 1.6)) - u.bend) * Math.min(1, dt * 6); u.phase += dt * (sp > .05 ? 5 + sp * 4.2 : 0); const p = u.phase, k = u.run, still = 1 - k, sniff = Math.sin(t * 11 + r.id) * still, gal = Math.sin(p);
  u.legs.forEach(l => { const o = l.front ? (l.side > 0 ? .35 : 0) + Math.PI * (1 - k * .15) : (l.side > 0 ? 0 : .3), trot = (l.front ? 0 : Math.PI) + (l.side > 0 ? Math.PI : 0), a = p + (sp > 1.4 ? o : trot), s = Math.sin(a), c = Math.cos(a), w = Math.min(1, k * 1.6);
   l.hip.rotation.x = (l.front ? .15 : -.5) * (1 - w * .5) - s * .85 * w; l.knee.rotation.x = (l.front ? -.3 : .95) + (l.front ? -1 : 1) * Math.max(0, c) * .9 * w; l.paw.rotation.x = -l.hip.rotation.x - l.knee.rotation.x + Math.max(0, c) * .5 * w; });
  u.b.position.y = (.5 + .5 * Math.sin(p * 1 + .9)) * .055 * k; u.b.rotation.x = -gal * .09 * k;
  const P = u.trunk.geometry.attributes.position, A = P.array, B = u.base, arch = gal * .05 * k, breathe = 1 + .018 * Math.sin(t * 5 + r.id);
  for (let i = 0; i < A.length; i += 3) { const z = B[i + 2], q = z / .5, n = 1 - q * q; A[i] = B[i] * breathe + u.bend * .11 * q * Math.abs(q); A[i + 1] = B[i + 1] + arch * n + sniff * .008 * Math.max(0, q); A[i + 2] = z * (1 - gal * .06 * k); } P.needsUpdate = true;
  const bite = r.bite < .25 && k < .3 ? 1 : 0; u.head.position.set(u.bend * .06, .35 + arch * .3 + sniff * .008, .36 * (1 - gal * .06 * k)); u.head.rotation.x = r.stun > 0 ? -.35 : bite * .25 + sniff * .05; u.head.rotation.y = u.bend * .25;
  u.tail.forEach((q, i) => { q.rotation.y = Math.sin(t * 2.6 - i * .6 + r.id) * (.1 + .05 * i / tailN) - u.bend * .12; q.rotation.x = (i === 0 ? -.28 : i < 4 ? .07 : -.05) + Math.sin(p - i * .7) * .07 * k; });
 }
 const rats = new Map();

 // ---------- zombie: kopie riggu přeživšího, zešedlá kůže, ruce před sebou, šoupavá chůze ----------
 const zombies = []; let zLoading = false;
 function loadZombies() {
  if (zLoading || !T.GLTFLoader || !window.makeSurvivorAnimator) return; zLoading = true;
  const PL = window.PeopleLook; if (!PL) return; // různé tóny kůže a hadrů, jiná výška a jiné kulhání
  [[1, 1, 1], [.85, .95, 1.1], [1.15, .95, .8], [.9, 1.05, .85]].forEach((tint, i) => PL.load(T, 'nakazeny').then(src => {
   const g = PL.cloneSkinned(T, src); g.scale.setScalar(.86 * (.98 + (i * 7 % 4) * .035)); g.scale.x *= .93; g.scale.y *= 1.03; PL.dress(T, g, {zombie: tint, hide: i % 2 ? ['hood'] : []}); // vychrtlí, každý druhý s kapucí g.traverse(m => { if (m.isMesh) { m.receiveShadow = true; m.frustumCulled = false; } });
   const z = new T.Group(), body = new T.Group(); z.add(body); body.add(g); root.add(z); z.visible = false;
   const anim = window.makeSurvivorAnimator(T, g, {seed: .17 + i * .23, slouch: .1}), bones = {};
   g.traverse(o => { if (o.isBone) bones[o.name] = o; });
   if (bones.head) for (const sx of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(.0135, 8, 6), eye), h = bones.head; e.position.set(sx * .032, .075, .098).applyQuaternion(h.userData.rest.Wi); h.add(e); }
   const sh = new T.Mesh(new T.PlaneGeometry(.9, .75), shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = .006; z.add(sh);
   zombies[i] = {z, body, anim, bones, heading: 0, x: 0, zz: 0};
  }).catch(e => console.warn('Model nakaženého se nenačetl', e)));
 }
 // záložní póza bez klipů: ruce natažené před sebe, svěšená a nakloněná hlava, předklon
 const zPose = i => (acc, c) => {
  for (const [s, k] of [['l', 1], ['r', -1]]) { acc['upperarm_' + s][0] = -1.35 + Math.sin(c * 2.1 + i + (k > 0 ? 0 : 1.4)) * .14; acc['upperarm_' + s][2] = k * .1; acc['lowerarm_' + s][0] = -.15; acc['hand_' + s][0] = .25; }
  acc.head[0] = .45; acc.head[2] = .3 * Math.sin(c * .8 + i); acc.spine_02[0] = .22; acc.neck_01[0] = .2;
 };

 function update(s, dt) {
  const d = s.day === 1 ? s.intro : s.d2; root.visible = !!d; if (!d) return;
  const t = s.time;
  // krysy
  const seen = new Set();
  for (const r of d.rats) {
   seen.add(r.id); let g = rats.get(r.id); if (!g) { g = makeRat(); rats.set(r.id, g); g.userData.x = r.x; g.userData.z = r.z; }
   const u = g.userData, sp = Math.hypot(r.x - u.x, r.z - u.z) / Math.max(dt, 1e-3); u.x = r.x; u.z = r.z;
   g.position.set(r.x, 0, r.z);
   let dh = r.heading - u.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); u.heading += dh * Math.min(1, dt * 10); g.rotation.y = u.heading;
   animateRat(u, r, t, dt, sp, dh);
   if (r.dead > 0) { u.b.rotation.z = Math.min(Math.PI / 2, u.b.rotation.z + dt * 6); u.b.position.y = 0; g.scale.setScalar((Math.min(1, r.dead / .6) * .3 + .7) * 1.15); }
   else { u.b.rotation.z = r.stun > 0 ? Math.sin(t * 30) * .15 : 0; g.scale.setScalar(1.15); }
  }
  for (const [id, g] of rats) if (!seen.has(id)) { root.remove(g); g.userData.trunk.geometry.dispose(); rats.delete(id); }
  // zombie
  if (d.zombies.length) loadZombies();
  d.zombies.forEach((zs, i) => {
   const z = zombies[i]; if (!z) return; z.z.visible = true; z.z.position.set(zs.x, 0, zs.z);
   let dh = zs.heading - z.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); z.heading += dh * Math.min(1, dt * 3); z.z.rotation.y = z.heading;
   const clips = !!(window.PeopleMotion && window.PeopleMotion.ready), near = Math.hypot(zs.x - s.x, zs.z - s.z) < 1.3 && !s.level;
   z.body.position.y = z.anim.update({x: zs.x, z: zs.z, dt: clips ? dt : dt * .55, heading: z.heading, zombie: true, near, moving: zs.moving, climbing: 0, climbPhase: 0, harvesting: false, working: false, pose: clips ? null : zPose(i)}) * .86;
   z.body.rotation.z = clips ? 0 : Math.sin(t * 1.7 + i) * .09; z.body.rotation.x = clips ? .04 : .12; // kymácení a předklon
  });
  zombies.forEach((z, i) => { if (z && !d.zombies[i]) z.z.visible = false; });
  root.userData.zombiesShown = zombies.filter(z => z && z.z.visible).length; window.__zombiesShown = root.userData.zombiesShown;
 }
 return {update};
};
