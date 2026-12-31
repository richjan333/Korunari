'use strict';
// Rozmístění rozšířeného lesa: čistá data a pravidla bez scény (kreslí forest-extra.js, kolize bere forest.js, testy běží v Node).
// HOME = původní pochozí svět. Všechno v něm zůstává, kde bylo: stromy, cesty, místa příběhu, trasa útěku. Lidé z osady chodí jen v něm.
// WORLD = nový svět, přibyl východní les (x 16,5 až 44) se čtyřmi místy a pěšinami. Za jeho okrajem les pokračuje jen jako kulisa.
(() => {
 const HOME = [-30, -7.5, 16.5, 44], WORLD = [-30, -7.5, 44, 44], EAST = 17.6; // od EAST dál už nejsou žádné původní stromy
 // Místa: střed, poloměr mýtiny bez stromů. Pravidla a odměny jsou ve scrap.js (FOREST).
 const PLACES = {boruvky: [29, 0, 11, 5.4], posed: [38.5, 0, 22, 4.2], koryto: [27.5, 0, 34, 3.4], autobus: [35, 0, -1.2, 4]};
 // Pěšiny: [body, půlšířka bez kmenů]. První a třetí navazují na místa u staré hranice (plachta, mýtina ze startu, rozcestník k městu).
 const TRAILS = [
  [[[13.2, 16.6], [17, 17.2], [21, 15.2], [25, 12.6], [29, 11], [33, 14], [35.6, 18], [38.5, 22]], 1.5],
  [[[38.5, 22], [38.4, 27], [34.8, 31.4], [31, 33.2], [27.5, 34], [22, 33], [17, 32], [10.5, 32.5]], 1.5],
  [[[35.4, 1.4], [35.8, 4], [32.8, 7.4], [29, 11]], 1.5]];
 const ROAD = [[14.2, -2.6], [20, -3.7], [27, -3.6], [35, -3.4], [44, -2.6], [60, 0]], ROAD_W = 2.5; // stará silnice od rozcestníku k městu
 const BED = [[22.6, 20.5], [25, 25], [26.6, 30], [27.6, 34.6], [30.6, 39], [31.6, 44], [30.4, 60]], BED_W = 2.3; // vyschlé koryto
 const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
 const lineD = (x, z, pts) => { let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segD(x, z, pts[i - 1], pts[i])); return d; };
 const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
 // pomalá vlna −1..1: shluky, světliny a pásma druhů
 const wave = (x, z, k = 0) => Math.sin(x * .21 + Math.sin(z * .17 + k) * 1.9 + k) * .55 + Math.sin(z * .26 - x * .11 + k * 2.3) * .45;
 const inRect = (r, x, z, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
 const outDist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - z, 0, z - r[3]));

 // Terén: v pochozím světě a kolem základny přesně 0 (kolize i chůze počítají s rovinou), za okrajem se zvedají mírné vlny.
 const FLAT = [WORLD[0] - 1.5, -21, WORLD[2] + 1.5, WORLD[3] + 1.5];
 function height(x, z) { const d = outDist(FLAT, x, z); if (d <= 0) return 0; const k = Math.min(1, d / 16), s = k * k * (3 - 2 * k);
  return s * (1.5 + 1.1 * wave(x * 1.3, z * 1.3, 4) + .5 * Math.sin(x * .33 + 1) * Math.sin(z * .29) + Math.min(2.2, d * .035)) * (1 - .8 * Math.max(0, 1 - Math.min(lineD(x, z, ROAD), lineD(x, z, BED)) / 5)); }

 // Druh podle pásma: smrky všude, borovice na jihovýchodě a v ostrůvcích, břízy u světlin, buky vzácně.
 function species(x, z, u) { const p = wave(x, z, 1.7), b = wave(x * 1.4, z * 1.4, 5.1), near = Math.min(...Object.values(PLACES).map(q => Math.hypot(x - q[0], z - q[2]) - q[3]));
  if (b > .5 && u < .55 || near < 3.5 && u < .3) return 'briza'; if (p > .52 && u < .75 || x > 33 && z > 14 && u < .4) return 'borovice'; if (p < -.72 && u > .55) return 'buk'; return 'smrk'; }
 const RADIUS = {smrk: [.27, .5], borovice: [.27, .4], briza: [.13, .21], buk: [.26, .46]}; // poloměr kmene u země
 function makeTree(x, z, R, big = 1) { const sp = species(x, z, R()), [a, b] = RADIUS[sp], k = R(), thin = R() < .22; // občas tyčkový, mladší kmen
  return {x, z, y: height(x, z), sp, r: (a + (b - a) * k * k * big) * (thin && sp !== 'briza' ? .62 : 1), h: (sp === 'briza' ? 15 : 21) + 7 * R(), lean: (sp === 'briza' ? .07 : .035) * R() * R() * 1.6, la: R() * 6.283, yaw: R() * 6.283, v: Math.floor(R() * 1e6)}; }

 let cache = null;
 // Východní les: kmeny, balvany, kmeny na zemi, pařezy a stromky. Mezi každými dvěma pevnými věcmi zbývá aspoň GAP, takže nikde není past.
 const GAP = .8;
 function east() { if (cache) return cache; const R = rng(90210), trees = [], logs = [], rocks = [], stumps = [], saplings = [], solids = [...placeSolids()];
  const room = (x, z, r, gap = GAP) => solids.every(o => Math.hypot(o.x - x, o.z - z) >= o.r + r + gap);
  const free = (x, z, m = 0) => TRAILS.every(([p, w]) => lineD(x, z, p) > w + m) && lineD(x, z, ROAD) > ROAD_W + m && lineD(x, z, BED) > BED_W + m && Object.values(PLACES).every(p => Math.hypot(x - p[0], z - p[2]) > p[3] + m);
  const inside = (x, z) => x > EAST + .8 && x < WORLD[2] - .4 && z > WORLD[1] + .4 && z < WORLD[3] - .4;
  // padlé kmeny a balvany mají přednost, kmeny stromů je pak obejdou
  for (const [x, z, a, len, r] of [[22.2, 21.6, .5, 4.6, .3], [33.6, 25.4, 2.5, 5, .33], [24.2, 6.4, 1.9, 4.4, .28], [40.6, 9.4, .9, 5.2, .34], [21.4, 38.6, 2.8, 4.8, .3], [38.2, 37.4, .2, 5.4, .36], [39.8, 14.8, 2.2, 3.8, .26], [20.4, 1.6, 2.6, 4.2, .28]]) {
   const log = {x, z, a, len, r}, c = logSolids(log); if (!c.every(o => free(o.x, o.z, o.r) && inside(o.x, o.z) && room(o.x, o.z, o.r))) continue; logs.push(log); solids.push(...c); }
  const step = 2.15; for (let gx = EAST + 1; gx < WORLD[2]; gx += step) for (let gz = WORLD[1] + .6; gz < WORLD[3]; gz += step) {
   const x = gx + (R() - .5) * 1.9, z = gz + (R() - .5) * 1.9, dens = .62 + .5 * wave(x, z), u = R(), t = makeTree(x, z, R), r = t.r + .1;
   if (u > dens || !inside(x, z) || !free(x, z, r) || !room(x, z, r)) continue; trees.push(t); solids.push({x, z, r}); }
  for (let i = 0; i < 400 && rocks.length < 26; i++) { const x = EAST + 1.4 + R() * 25, z = -6.6 + R() * 50, s = .3 + R() * R() * .75, r = s * .85; if (!inside(x, z) || !free(x, z, r) || !room(x, z, r) || wave(x, z, 3) < -.1 && R() < .7) continue; rocks.push({x, z, s, yaw: R() * 6.283, v: i}); solids.push({x, z, r}); }
  for (let i = 0; i < 300 && stumps.length < 11; i++) { const x = EAST + 1.4 + R() * 25, z = -6.6 + R() * 50, s = .55 + R() * .45, r = .42 * s + .06; if (!inside(x, z) || !free(x, z, r) || !room(x, z, r)) continue; stumps.push({x, z, s, yaw: R() * 6.283}); solids.push({x, z, r}); }
  for (let i = 0; i < 1400 && saplings.length < 150; i++) { const x = EAST + .6 + R() * 26, z = -7 + R() * 50.6, h = .7 + 2.6 * R() * R(); if (wave(x, z, 2) < .05 || !free(x, z, .5 + h * .25) || !room(x, z, .05, .5) || Object.values(PLACES).some(p => Math.hypot(x - p[0], z - p[2]) < p[3] + 1.5)) continue; saplings.push({x, z, y: 0, h, yaw: R() * 6.283, v: i, pine: wave(x, z, 1.7) > .5}); }
  return cache = {trees, logs, rocks, stumps, saplings, solids}; }
 const logSolids = l => { const n = Math.ceil(l.len / .5); return Array.from({length: n + 1}, (_, k) => { const t = (k / n - .5) * (l.len - .3); return {x: l.x + Math.cos(l.a) * t, z: l.z + Math.sin(l.a) * t, r: l.r}; }); };
 // Pevné části nových míst. Řetězce kruhů jsou husté (rozteč pod průměr), takže je nejde proskočit.
 const chain = (a, b, r) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / (r * .9))); return Array.from({length: n + 1}, (_, k) => ({x: a[0] + (b[0] - a[0]) * k / n, z: a[1] + (b[1] - a[1]) * k / n, r})); };
 const BUS = {x: 35.2, z: -4.1, a: .1, len: 8.4, w: 2.3}; // osa podél silnice, předek k městu (+x)
 const STAND = {x: 39.6, z: 20.2, a: 2.45}; // zřícená budka posedu
 function placeSolids() { const c = Math.cos(BUS.a), s = Math.sin(BUS.a), out = []; for (const v of [-.45, .45]) out.push(...chain([BUS.x - c * 3.35 - s * v, BUS.z - s * 3.35 + c * v], [BUS.x + c * 3.35 - s * v, BUS.z + s * 3.35 + c * v], .8));
  out.push({x: STAND.x, z: STAND.z, r: .95}, ...chain([STAND.x + .9, STAND.z - .7], [STAND.x + 2.6, STAND.z - 2], .16)); // budka a zlomené nohy
  out.push({x: 28.9, z: 36.2, r: .62}, {x: 25.9, z: 32.2, r: .4}); // korba a pneumatiky v korytě
  return out.map(o => ({...o, place: true})); }

 // Kulisa za okrajem: kmeny a hustý mladý les. avoid = místa už stojících stromů, base = okolí základny (tam se nic nepřidává).
 function outer(avoid = []) { const R = rng(4177), trees = [], saplings = [], cell = new Map(), K = (x, z) => Math.floor(x / 3) * 4096 + Math.floor(z / 3), put = p => { const k = K(p.x, p.z); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(p); };
  avoid.forEach(put); const near = (x, z, d) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of cell.get(K(x + i * 3, z + j * 3)) || []) if (Math.hypot(p.x - x, p.z - z) < d) return true; return false; };
  const open = (x, z, m) => lineD(x, z, ROAD) > ROAD_W + m && lineD(x, z, BED) > BED_W + m && Math.hypot(x + 2, z + 2) > 21;
  for (let gx = WORLD[0] - 47; gx < WORLD[2] + 47; gx += 3.1) for (let gz = WORLD[1] - 47; gz < WORLD[3] + 47; gz += 3.1) { const x = gx + (R() - .5) * 2.8, z = gz + (R() - .5) * 2.8, d = outDist(WORLD, x, z), u = R(), t = makeTree(x, z, R, 1.1);
   if (d < .7 || u > .72 + .2 * wave(x, z) || !open(x, z, 0) || near(x, z, 1.7)) continue; t.edge = d; trees.push(t); put(t); }
  for (let i = 0; i < 14000 && saplings.length < 2300; i++) { const m = i % 3 ? 22 : 40, x = WORLD[0] - m + R() * (WORLD[2] - WORLD[0] + 2 * m), z = WORLD[1] - m + R() * (WORLD[3] - WORLD[1] + 2 * m), d = outDist(WORLD, x, z); if (d < 1.6 || wave(x, z, 2) < -.25 && R() < .8 || !open(x, z, 1.2) || near(x, z, .8)) continue;
   saplings.push({x, z, y: height(x, z), h: 1 + R() * (1.6 + Math.min(4.6, d * .3)), yaw: R() * 6.283, v: i, pine: wave(x, z, 1.7) > .5}); }
  return {trees, saplings}; }
 const api = {HOME, WORLD, EAST, PLACES, TRAILS, ROAD, ROAD_W, BED, BED_W, BUS, STAND, FLAT, GAP, segD, lineD, rng, wave, inRect, outDist, height, species, makeTree, east, outer, logSolids};
 if (typeof module !== 'undefined') module.exports = api; else window.ForestLayout = api;
})();
