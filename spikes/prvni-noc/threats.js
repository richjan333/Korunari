'use strict';
// Hrozby na zemi (GAME_DESIGN „dole není bezpečno“): krysy velikosti psa přes den, zombie v noci.
// Jen vykreslení – pozice a stav čte ze s.d2.rats / s.d2.zombies (vlastní je platform.js).
window.makeThreats = function ({T, scene, col, shadeTex, rand}) {
 const root = new T.Group(); scene.add(root);
 const fur = new T.MeshStandardMaterial({color: col(0x3b3a3c), roughness: .85});
 const furDark = new T.MeshStandardMaterial({color: col(0x1c1b1d), roughness: .9});
 const skin = new T.MeshStandardMaterial({color: col(0xd49a8c), roughness: .7});
 const eye = new T.MeshStandardMaterial({color: col(0x220806), emissive: col(0xd0281a), emissiveIntensity: 2.4});
 const tooth = new T.MeshStandardMaterial({color: col(0xe8dcb6), roughness: .5});
 const sph = new T.SphereGeometry(1, 14, 10), cyl = new T.CylinderGeometry(1, 1, 1, 7);
 const part = (g, geo, m, x, y, z, sx, sy, sz) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
 const shadowMat = new T.MeshBasicMaterial({map: shadeTex, transparent: true, opacity: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, fog: false});

 // ---------- krysa velikosti psa (~0,85 m bez ocasu, kohoutek ~0,38 m), dopředu = +z ----------
 function makeRat() {
  const g = new T.Group(), b = new T.Group(); g.add(b);
  part(b, sph, fur, 0, .3, -.05, .21, .19, .4);          // trup
  part(b, sph, fur, 0, .34, -.25, .23, .21, .26);        // zadek – krysy mají těžkou zadní část
  part(b, sph, furDark, 0, .41, -.1, .14, .06, .32);     // hřbet (tmavší pruh)
  const head = new T.Group(); head.position.set(0, .34, .33); b.add(head);
  part(head, sph, fur, 0, 0, .05, .13, .12, .17);
  part(head, sph, fur, 0, -.025, .2, .075, .07, .12);     // čenich
  part(head, sph, skin, 0, -.02, .31, .028, .024, .025);  // nos
  for (const sx of [-1, 1]) {
   part(head, sph, eye, sx * .07, .045, .14, .022, .022, .022);
   const ear = part(head, sph, skin, sx * .09, .11, .0, .055, .065, .018); ear.rotation.y = sx * .5;
   part(head, cyl, tooth, sx * .012, -.075, .27, .008, .04, .006);
   for (let w = 0; w < 3; w++) { const m = part(head, cyl, furDark, sx * .09, -.02 + w * .012, .24, .002, .16, .002); m.rotation.z = sx * (1.35 + w * .12); m.rotation.x = .2; m.castShadow = false; }
  }
  const legs = [];
  for (const [x, z, s] of [[-.12, .17, 1], [.12, .17, -1], [-.15, -.27, -1], [.15, -.27, 1]]) {
   const l = new T.Group(); l.position.set(x, .26, z); b.add(l); part(l, cyl, fur, 0, -.1, 0, .045, .2, .045); part(l, sph, skin, 0, -.21, .03, .04, .018, .06); l.userData.s = s; legs.push(l);
  }
  // lysý šupinatý ocas
  const pts = []; for (let i = 0; i <= 10; i++) { const f = i / 10; pts.push(new T.Vector3(Math.sin(f * 3) * .08, .3 - f * .24 + f * f * .1, -.45 - f * .75)); }
  const tail = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, .022, 6), skin); tail.castShadow = true; b.add(tail);
  const sh = new T.Mesh(new T.PlaneGeometry(.75, 1.2), shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = .006; g.add(sh);
  g.userData = {b, head, legs, tail, phase: rand() * 6, heading: 0};
  g.scale.setScalar(1.15); root.add(g); return g;
 }
 const rats = new Map();

 // ---------- zombie: kopie riggu přeživšího, zešedlá kůže, ruce před sebou, šoupavá chůze ----------
 const zombies = []; let zLoading = false;
 function loadZombies() {
  if (zLoading || !T.GLTFLoader || !window.makeSurvivorAnimator) return; zLoading = true;
  const loader = new T.GLTFLoader(), tints = [0x8a9a7a, 0x7d8c84, 0x9a927a, 0x86917a];
  tints.forEach((tint, i) => loader.load('art/survivor_rig.glb?v=6', gl => {
   const g = gl.scene; g.scale.setScalar(.86 * (.95 + i * .03));
   g.traverse(m => { if (!m.isMesh) return; m.castShadow = true; m.frustumCulled = false;
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map(src => { const c = src.clone(); c.color.multiply(col(tint)); c.color.multiplyScalar(.6); c.color.lerp(col(0x6f8a5a), .35); c.roughness = 1; return c; });
    m.material = Array.isArray(m.material) ? mats : mats[0]; });
   const z = new T.Group(), body = new T.Group(); z.add(body); body.add(g); root.add(z); z.visible = false;
   const anim = window.makeSurvivorAnimator(T, g), bones = {};
   g.traverse(o => { if (o.isBone) bones[o.name] = o; });
   if (bones.head) for (const sx of [-1, 1]) { const e = new T.Mesh(new T.SphereGeometry(.018, 8, 6), eye); e.position.set(sx * .035, .07, .09); bones.head.add(e); } // bone space ~ m/škála riggu
   const sh = new T.Mesh(new T.PlaneGeometry(.9, .75), shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = .006; z.add(sh);
   zombies[i] = {z, body, anim, bones, heading: 0, x: 0, zz: 0};
  }, undefined, () => {}));
 }
 // zombie póza: ruce natažené před sebe, svěšená a nakloněná hlava, předklon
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
   const run = Math.min(1, sp / 2.4); u.phase += dt * (4 + sp * 5);
   u.legs.forEach(l => { l.rotation.x = Math.sin(u.phase + (l.userData.s > 0 ? 0 : Math.PI)) * .8 * run; });
   u.b.position.y = Math.abs(Math.sin(u.phase)) * .04 * run;
   u.head.rotation.x = r.stun > 0 ? -.4 : Math.sin(t * 9 + r.id) * .06 + (r.bite < .25 && !run ? .35 : 0); // čenichání / kousnutí
   u.tail.rotation.y = Math.sin(t * 3 + r.id) * .25;
   if (r.dead > 0) { u.b.rotation.z = Math.min(Math.PI / 2, u.b.rotation.z + dt * 6); u.b.position.y = 0; g.scale.setScalar((Math.min(1, r.dead / .6) * .3 + .7) * 1.15); }
   else { u.b.rotation.z = r.stun > 0 ? Math.sin(t * 30) * .15 : 0; g.scale.setScalar(1.15); }
  }
  for (const [id, g] of rats) if (!seen.has(id)) { root.remove(g); rats.delete(id); }
  // zombie
  if (d.zombies.length) loadZombies();
  d.zombies.forEach((zs, i) => {
   const z = zombies[i]; if (!z) return; z.z.visible = true; z.z.position.set(zs.x, 0, zs.z);
   let dh = zs.heading - z.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); z.heading += dh * Math.min(1, dt * 3); z.z.rotation.y = z.heading;
   z.body.position.y = z.anim.update({x: zs.x, z: zs.z, dt: dt * .55, moving: zs.moving, climbing: 0, climbPhase: 0, harvesting: false, working: false, pose: zPose(i)}) * .86;
   z.body.rotation.z = Math.sin(t * 1.7 + i) * .09; z.body.rotation.x = .12; // kymácení a předklon
  });
  zombies.forEach((z, i) => { if (z && !d.zombies[i]) z.z.visible = false; });
  root.userData.zombiesShown = zombies.filter(z => z && z.z.visible).length; window.__zombiesShown = root.userData.zombiesShown;
 }
 return {update};
};
