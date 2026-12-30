'use strict';
// První útěk lesem (den 1): trasa, události cestou a krátké věty hrdiny. Čistá pravidla bez DOM; kresbu rekvizit dělá props().
// Trasa vede jen mezerami mezi stávajícími stromy – rozmístění lesa (a tím staré savy) se nemění.
(() => {
 const VERSION = 2, OLD_LEGS = 3; // stará trasa: run1 → run2 → escape
 const points = {utek0: [-14, 0, 33], utek1: [-9, 0, 37.2], utek2: [-4.5, 0, 35.2], utek3: [2.5, 0, 34.2], utek4: [8.5, 0, 40.5]};
 // „start“ je původní začátek stezky (10.5, 32.5); dál pokračuje původní trasa.
 const route = ['utek1', 'utek2', 'utek3', 'utek4', 'start', 'run1', 'run2', 'escape'], WORLD_Z = 43, REACH = 2.2;
 const LOG = {a: [-9.1, 35.3], b: [-7.2, 31.7], r: .34}, BAG = [.6, 0, 33.4];
 // near = [x, z, poloměr]; wake = id čekající krysy, jejíž vyražení událost spustí
 const events = [
  {id: 'start', near: [-14, 33, 9], text: 'Včera mi ten člověk od vedle ještě mával.'},
  {id: 'kmen', near: [-9.6, 36.7, 2.6], text: 'Kmen přes cestu. Kolem něj!'},
  {id: 'batoh', near: [-1.2, 35, 2.8], text: 'Něčí batoh. Nikdo se pro něj nevrátil.', look: 1.3},
  {id: 'krysy', wake: -3, text: 'Někdo tam křičí… Krysy! S nimi ta horečka přišla.', sound: 'howl', look: .7},
  {id: 'ticho', near: [8.5, 40.5, 3], text: 'Ticho. Ani jeden pták.'},
  {id: 'stromy', near: [11.2, 30, 2.6], text: 'Špatně lezou. Nahoře mám šanci.'},
  {id: 'kapradi', wake: -2, text: 'Další, v kapradí!', sound: 'bark'},
  {id: 'svetlo', near: [7.5, 14, 3.4], text: 'Mezi stromy je světlo. Tam!'}];
 const intro = () => ({mode: 'chase', trasa: VERSION, leg: 0, atClearing: false, escapeLeadGained: false, searchTime: 0, sleepTime: 0, seen: [], look: 0,
  // −2 a −3 čekají stranou a vyrazí, až hráč proběhne kolem (wait)
  rats: [{id: -1, x: -17.2, z: 32, heading: .9, hp: 2, bite: .5}, {id: -2, x: 16, z: 20.5, heading: -Math.PI / 2, hp: 2, bite: .5, wait: true}, {id: -3, x: 1.3, z: 41.2, heading: 2.6, hp: 2, bite: .5, wait: true}],
  zombies: [{id: 0, x: -16.2, z: 30.9, heading: .9, bite: .6}, {id: 1, x: -17.7, z: 34.2, heading: .9, bite: .6}]});
 const allPoints = pts => ({...points, ...pts});
 // Další úsek trasy: přeskočí i vynechané body, když hráč doběhne rovnou k některému dalšímu.
 function advance(leg, x, z, pts) { const P = allPoints(pts), last = route.length - 1; let n = Math.max(0, Math.min(last, leg | 0));
  for (let k = last - 1; k >= n; k--) { const p = P[route[k]]; if (Math.hypot(x - p[0], z - p[2]) < REACH) return k + 1; } return n; }
 // Rychlost pronásledovatele: daleko za hráčem (mimo obraz) dotahuje, ale vždy pomaleji než sprint 5,1 m/s – kdo běží, uteče.
 const speed = (rat, id, dist) => dist > 15 ? 4.5 : rat ? (id < -1 ? 3.3 : 2.45) : 1.55;
 // Vrátí nejvýš jednu novou událost a zapíše ji do intro.seen (součást savu, neopakuje se).
 function tick(i, x, z) { const seen = i.seen ||= [];
  for (const e of events) { if (seen.includes(e.id)) continue;
   const hit = e.wake ? i.rats.some(r => r.id === e.wake && !r.wait) : Math.hypot(x - e.near[0], z - e.near[1]) < e.near[2];
   if (hit) { seen.push(e.id); if (e.look) i.look = e.look; return e; } }
  return null; }
 // Save ze staré kratší trasy: úsek přečíslovat, události už nespouštět.
 function migrate(i) { if (!i) return i; const last = route.length - 1;
  if (i.trasa !== VERSION) { i.leg = Number.isInteger(i.leg) ? Math.min(last, Math.max(0, i.leg) + route.length - OLD_LEGS) : last; i.seen = events.map(e => e.id); i.trasa = VERSION; }
  i.leg = Math.max(0, Math.min(last, i.leg | 0)); if (!Array.isArray(i.seen)) i.seen = []; if (!Number.isFinite(i.look)) i.look = 0; return i; }
 const length = pts => { const P = allPoints(pts); let l = 0, a = points.utek0; for (const k of route) { const b = P[k]; l += Math.hypot(b[0] - a[0], b[2] - a[2]); a = b; } return l; };
 const logObstacles = () => Array.from({length: 9}, (_, k) => ({x: LOG.a[0] + (LOG.b[0] - LOG.a[0]) * k / 8, z: LOG.a[1] + (LOG.b[1] - LOG.a[1]) * k / 8, r: LOG.r, lv: 0}));
 function props({T, scene, col, barkMat, obstacles, decal}) {
  const g = new T.Group(); scene.add(g);
  const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const dx = LOG.b[0] - LOG.a[0], dz = LOG.b[1] - LOG.a[1], len = Math.hypot(dx, dz), dir = new T.Vector3(dx / len, 0, dz / len);
  const wood = new T.MeshStandardMaterial({map: barkMat && barkMat.map || null, color: col(0xc09a72), roughness: 1});
  const log = add(new T.CylinderGeometry(.27, .37, len + .5, 14), wood, (LOG.a[0] + LOG.b[0]) / 2, .3, (LOG.a[1] + LOG.b[1]) / 2); log.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
  for (const [t, s, y] of [[.25, 1, .8], [.5, -1, .7], [.7, 1, .9], [.85, -1, .6]]) { const b = add(new T.CylinderGeometry(.03, .06, .8, 6), wood, LOG.a[0] + dx * t + dir.z * .2 * s, .3 + y * .4, LOG.a[1] + dz * t - dir.x * .2 * s); b.rotation.set(-dir.x * .8 * s, 0, -dir.z * .8 * s); }
  if (decal) { decal(log.position.x, log.position.z, 2.4, len * .9, .5); decal(BAG[0], BAG[2], 1, .9, .7); }
  obstacles.push(...logObstacles());
  const cloth = new T.MeshStandardMaterial({color: col(0xb4472e), roughness: .9}), dark = new T.MeshStandardMaterial({color: col(0x3a2c20), roughness: .9}), paper = new T.MeshStandardMaterial({color: col(0xe8dcb6), roughness: .9});
  const bag = new T.Group(); bag.position.set(BAG[0], 0, BAG[2]); bag.rotation.set(0, .7, 0); g.add(bag);
  const part = (geo, mat, x, y, z, sx, sy, sz) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; bag.add(m); return m; };
  const sph = new T.SphereGeometry(1, 16, 12), box = new T.BoxGeometry(1, 1, 1);
  part(sph, cloth, 0, .24, 0, .23, .27, .17); part(sph, cloth, 0, .16, .15, .16, .13, .08); part(box, dark, 0, .34, .15, .3, .03, .05); part(box, dark, -.13, .2, -.17, .05, .34, .03); part(box, dark, .13, .2, -.17, .05, .34, .03);
  for (const [x, z, r] of [[.5, .2, .4], [.62, -.12, 1.1], [.38, .45, 2]]) part(box, paper, x, .015, z, .2, .012, .15).rotation.y = r;
  return g; }
 // Titulek s větou hrdiny (jen v prohlížeči).
 let line = null, timer = 0;
 function say(text, ms = 2600) { if (!line) { line = document.createElement('p'); line.id = 'run-line'; line.setAttribute('role', 'status'); document.body.append(line); }
  clearTimeout(timer); line.textContent = text; line.classList.toggle('on', !!text); if (text) timer = setTimeout(() => line.classList.remove('on'), ms); }
 function fire(e) { say(e.text); if (e.sound) window.KA?.play(e.sound, {d: 5, dx: e.id === 'krysy' ? -5 : 5}); }
 const api = {VERSION, points, route, WORLD_Z, LOG, BAG, events, intro, advance, speed, tick, migrate, length, logObstacles, props, say, fire};
 if (typeof module !== 'undefined') module.exports = api; else window.EscapeRun = api;
})();
