'use strict';
// První útěk lesem (den 1): trasa, závora, úkryt před hlídkou, pronásledování a krátké věty hrdiny.
// Čistá pravidla bez DOM; kresbu rekvizit dělá props(), titulek say(). Rozmístění lesa (a tím staré savy) se nemění:
// trasa vede mezerami mezi stávajícími stromy, závora z padlých kmenů existuje jen první den.
(() => {
 const VERSION = 4;
 // Body trasy [x, y, z]; start, run1, run2 a escape jsou body z platform.js. Jeden velký oblouk bez prudkých otoček:
 // na severovýchod přes závoru, kolem úkrytu a obloukem zpět k mýtině. Pravidla plynulosti hlídá escape-menu.test.cjs.
 const points = {utek0: [-27, 0, 23], u1: [-21.5, 0, 25], zavora: [-17.9, 0, 27], u2: [-15.3, 0, 29.4], u3: [-12, 0, 32.2], u4: [-8, 0, 35], u5: [-3.2, 0, 37.9], ukryt: [2.6, 0, 40.5],
  u6: [4.8, 0, 40.9], u7: [7.2, 0, 40.1], k1: [8.9, 0, 38.2], k2: [9.9, 0, 35.6], u8: [12.3, 0, 20], u9: [10.3, 0, 17]};
 const route = ['u1', 'zavora', 'u2', 'u3', 'u4', 'u5', 'ukryt', 'u6', 'u7', 'k1', 'k2', 'start', 'run1', 'u8', 'u9', 'run2', 'escape'];
 const base = {start: [10.5, 0, 32.5], run1: [13, 0, 23], run2: [7.5, 0, 14], escape: [2, 0, 6]}, WORLD_Z = 43, REACH = 1.6;
 const at = k => route.indexOf(k), allPoints = pts => ({...base, ...points, ...pts});
 // Závora: dva kmeny mezi dvěma stromy. Kratší a nebezpečnější je přelézt (držet akci), delší je oběhnout.
 const BAR = {a: [-19.7, 28.5], m: [-15.2, 27.7], b: [-11.3, 27.35], r: .36, climb: 1.4, reach: 1.7, along: .8};
 const barZ = x => { const [p, q] = x < BAR.m[0] ? [BAR.a, BAR.m] : [BAR.m, BAR.b]; return p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); };
 // Hlídka: projde uvnitř oblouku kolem úkrytu a zmizí na západ, směr dalšího běhu nechává volný. safe = kde tě za kmenem nevidí, sight = na kolik metrů vidí mimo úkryt.
 const HIDE = {trigger: 8, safe: 1.15, grace: 3.2, sight: 9, max: 9}, PATROL = [[8.2, 32.6], [4, 32.8], [-.6, 35.1], [-3.4, 34.2], [-10, 33.4], [-16, 31]], PATROL_SPEED = 1.9;
 const BAG = [-8.7, 0, 32.4];
 const events = [
  {id: 'start', near: [-27, 23, 9], text: 'Včera mi ten člověk od vedle ještě mával.'},
  {id: 'zavora', near: [-17.9, 27, 2.4], text: 'Padlé kmeny! Přelézt, nebo oběhnout?'},
  {id: 'batoh', near: [-10.4, 33.4, 1.9], text: 'Něčí batoh. Nikdo se pro něj nevrátil.', look: 1.3},
  {id: 'ticho', near: [2.6, 40.5, .9], text: 'Ticho. Ani jeden pták.'},
  {id: 'krysy', wake: -3, text: 'Někdo tam křičí… Krysy! S nimi ta horečka přišla.', sound: 'howl', look: .7},
  {id: 'stromy', near: [10.8, 31.3, 1.6], text: 'Špatně lezou. Nahoře mám šanci.'},
  {id: 'kapradi', wake: -2, text: 'Další, v kapradí!', sound: 'bark'},
  {id: 'svetlo', near: [6.1, 12, 1.8], text: 'Mezi stromy je světlo. Tam!'}];
 const say1 = {prelez: 'Zůstali za kmeny. Neumí lézt!', hlidka: 'Jdou naproti! Za kmen a ani se nehnout.', pryc: 'Přešli. Teď!', videli: 'Vidí mě! Běž!'};
 // Úseky, od kterých se po dopadení pokračuje; from = směr, odkud běží pronásledovatelé.
 const sections = [{leg: 0, p: 'utek0', from: [-1, .05]}, {leg: at('u3'), p: 'u2', from: [-.6, -.8]}, {leg: at('u7'), p: 'u6', from: [-1, -.2]}, {leg: at('run1'), p: 'start', from: [-.2, 1]}, {leg: at('u8'), p: 'run1', from: [-.2, 1]}];
 const mob = (id, x, z, extra) => ({id, x, z, heading: 1.5, bite: .6, ...extra});
 const intro = () => ({mode: 'chase', trasa: VERSION, leg: 0, check: 0, atClearing: false, escapeLeadGained: false, searchTime: 0, sleepTime: 0, seen: [], look: 0, crouch: 0,
  climb: 0, climbed: false, hide: {state: 'idle', t: 0}, trail: [], trail0: 0,
  // −2 a −3 čekají na vnější straně oblouku a vyrazí, až hráč probíhá kolem (wait) – skončí mu za zády, ne v cestě
  rats: [mob(-1, -30.2, 22.4, {hp: 2}), mob(-2, 18, 19.5, {hp: 2, wait: true}), mob(-3, 15.4, 37.2, {hp: 2, wait: true})],
  zombies: [mob(0, -29.8, 24.2), mob(1, -30.6, 23.4)]});
 // Další úsek: trasa se nikde nevrací k sobě, takže stačí nejbližší úsek k hráči (nebo dosažený bod) a nikdy zpět. Kdo závoru oběhne
 // nebo si oblouk zkrátí, toho značka neposílá nazpátek. Za úkryt až po hlídce – nebo když hráč opravdu doběhl dál.
 function advance(leg, x, z, pts, i) { const P = allPoints(pts), last = route.length - 1, hide = at('ukryt'), n = Math.max(0, Math.min(last, leg | 0)); let best = n, bd = 1e9;
  for (let k = n; k <= last; k++) { const a = P[k ? route[k - 1] : 'utek0'], b = P[route[k]], ux = b[0] - a[0], uz = b[2] - a[2], f = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[2]) * uz) / (ux * ux + uz * uz))), d = Math.hypot(a[0] + ux * f - x, a[2] + uz * f - z);
   if (d < bd - 1e-6) { bd = d; best = k; } }
  while (best < last && Math.hypot(x - P[route[best]][0], z - P[route[best]][2]) < REACH) best++;
  if (i && i.hide.state !== 'done' && n <= hide && best > hide && Math.hypot(x - points.ukryt[0], z - points.ukryt[2]) < 3) return hide;
  return best; }
 const speed = (rat, id, dist) => dist > 15 ? 4.5 : rat ? (id < -1 ? 3.3 : 2.45) : id > 1 ? 2.4 : 1.55;
 const ratSide = r => r.id < -1;
 // Stopa hráče: pronásledovatelé běží po ní, nenadbíhají mu napříč obloukem.
 function track(i, x, z) { const t = i.trail, e = t[t.length - 1]; if (e && Math.hypot(x - e[0], z - e[1]) < 1.1) return; t.push([+x.toFixed(2), +z.toFixed(2)]); if (t.length > 60) { t.shift(); i.trail0++; } }
 // Kam a jak rychle se nakažený nebo krysa právě pohne; null = stojí.
 function pursue(i, m, rat, x, z) { const dist = Math.hypot(x - m.x, z - m.z);
  if (m.patrol) { const p = PATROL[m.pi || 0]; if (!p) return null; const q = [p[0] + (m.id === 3 ? 1.1 : 0), p[1] - (m.id === 3 ? .7 : 0)]; if (Math.hypot(q[0] - m.x, q[1] - m.z) < .3) m.pi = (m.pi || 0) + 1; return {x: q[0], z: q[1], v: PATROL_SPEED}; }
  if (m.stuck) { const tx = Math.max(-18.5, Math.min(-12, m.x)), tz = barZ(tx) - .85; return Math.hypot(tx - m.x, tz - m.z) < .15 ? null : {x: tx, z: tz, v: 1.55}; }
  if (!rat && i.climbed && m.id < 2 && m.z < barZ(m.x)) { m.stuck = true; return null; } // špatně lezou: za kmeny se nedostanou
  if (i.hide.state === 'go' && dist > 1.2) return null; // ztratili stopu
  const v = speed(rat, m.id, dist); if (dist < 4.5 || !i.trail.length) { delete m.c; return {x, z, v}; }
  const end = i.trail0 + i.trail.length; if (!(m.c >= i.trail0 && m.c < end)) { let b = 0, bd = 1e9; i.trail.forEach((t, k) => { const d = Math.hypot(t[0] - m.x, t[1] - m.z); if (d < bd) { bd = d; b = k; } }); m.c = i.trail0 + b; }
  let t = i.trail[m.c - i.trail0]; if (Math.hypot(t[0] - m.x, t[1] - m.z) < .5) { m.c++; t = i.trail[m.c - i.trail0]; } return t ? {x: t[0], z: t[1], v} : {x, z, v}; }
 const active = m => !m.wait && !m.stuck && !m.patrol;
 // Závora: hold = hráč drží akci. Vrací polohu při přelézání, jinak null.
 const nearBar = (i, x, z) => !i.climbed && x > BAR.a[0] + 1.2 && x < BAR.b[0] - 1.2 && barZ(x) - z > 0 && barZ(x) - z < BAR.reach;
 function climb(i, x, z, hold, dt) { if (!i.climb && !(hold && nearBar(i, x, z))) return null; if (hold) x += BAR.along * dt / BAR.climb; // šikmo ve směru běhu
  if (!i.climb) i.climbZ = z; i.climb = hold ? Math.min(1, i.climb + dt / BAR.climb) : 0; const f = i.climb, b = barZ(x);
  if (f >= 1) { i.climb = 0; i.climbed = true; return {x, y: 0, z: b + .85, done: true}; }
  return {x, y: Math.sin(Math.PI * f) * .8, z: f < .2 ? i.climbZ + (b - .75 - i.climbZ) * f / .2 : b - .75 + 1.6 * (f - .2) / .8, done: false}; }
 // Úkryt: spustí hlídku, hlídá, jestli je hráč schovaný; vrací text věty, když se něco stane.
 function hide(i, x, z, dt) { const h = i.hide, p = points.ukryt, d = Math.hypot(x - p[0], z - p[2]);
  if (h.state === 'idle') { if (d < HIDE.trigger && i.leg >= at('u4') && i.leg <= at('ukryt')) { h.state = 'go'; h.t = 0; i.zombies = i.zombies.filter(m => m.id < 2); i.zombies.push(...[2, 3].map((id, k) => mob(id, PATROL[0][0] + k, PATROL[0][1] + k * .4, {patrol: true, pi: 1}))); return say1.hlidka; } return ''; }
  if (h.state !== 'go') return ''; h.t += dt; const g = i.zombies.filter(m => m.patrol), near = Math.min(99, ...g.map(m => Math.hypot(m.x - x, m.z - z)));
  if (h.t > HIDE.grace && d > HIDE.safe && near < HIDE.sight) { h.state = 'done'; g.forEach(m => { m.patrol = false; }); return say1.videli; }
  if (!g.length || g.every(m => (m.pi || 0) >= 3) || h.t > HIDE.max) { h.state = 'done'; return say1.pryc; } return ''; }
 const hiding = (i, x, z) => i.hide.state === 'go' && Math.hypot(x - points.ukryt[0], z - points.ukryt[2]) < HIDE.safe;
 // Jeden krok pravidel cestou; vrací {text, sound} nové události, nebo null.
 function step(i, x, z, dt) { track(i, x, z); const past = i.hide.state === 'go' && i.leg > at('ukryt'); if (past) i.hide.t = HIDE.grace + 1; const t = hide(i, x, z, dt); i.crouch += ((hiding(i, x, z) ? 1 : 0) - i.crouch) * Math.min(1, dt * 7);
  if (i.leg > at('ukryt') && i.hide.state !== 'done') i.hide.state = 'done';
  i.zombies = i.zombies.filter(m => !(m.patrol && i.hide.state === 'done' && Math.hypot(m.x - x, m.z - z) > 17));
  sections.forEach((s, k) => { if (i.leg >= s.leg) i.check = Math.max(i.check | 0, k); });
  return t ? {id: 'ukryt', text: t} : tick(i, x, z); }
 // Vrátí nejvýš jednu novou událost a zapíše ji do intro.seen (součást savu, neopakuje se).
 function tick(i, x, z) { const seen = i.seen ||= [];
  for (const e of events) { if (seen.includes(e.id)) continue;
   const hit = e.wake ? i.rats.some(r => r.id === e.wake && !r.wait) : Math.hypot(x - e.near[0], z - e.near[1]) < e.near[2];
   if (hit) { seen.push(e.id); if (e.look) i.look = e.look; return e; } }
  return null; }
 // Po dopadení: začátek posledního dosaženého úseku, pronásledovatelé s odstupem za zády.
 function retry(old) { const k = Math.max(0, Math.min(sections.length - 1, old && old.check | 0)), s = sections[k], p = allPoints()[s.p], i = intro(), n = Math.hypot(...s.from), dx = s.from[0] / n, dz = s.from[1] / n;
  Object.assign(i, {leg: s.leg, check: k, climbed: k > 0, seen: [...(old && old.seen || [])]}); if (k > 1) i.hide.state = 'done';
  const next = allPoints()[route[s.leg]], out = {x: p[0], z: p[2], heading: Math.atan2(next[0] - p[0], next[2] - p[2]), intro: i}; if (!k) return out;
  const back = (m, d, side) => { m.x = p[0] + dx * d - dz * side; m.z = p[2] + dz * d + dx * side; m.wait = false; };
  back(i.rats[0], 4.2, .4); if (k > 1) back(i.rats[2], 5.2, -.8); i.zombies.forEach((m, j) => { m.stuck = true; m.x = -15.5 + j * 1.6; m.z = barZ(m.x) - .85; }); return out; }
 // Save ze starší trasy: úsek přečíslovat podle jména bodu. Trasa 3 vedla k úkrytu skoro stejně, proto si nechá závoru, hlídku i věty;
 // z jejích smyček se pokračuje rovnou k run1. U starších se nové překážky a události už nespouštějí.
 const OLD = {1: ['run1', 'run2', 'escape'], 2: ['u4', 'u5', 'u7', 'u7', 'start', 'run1', 'run2', 'escape'],
  3: ['u1', 'zavora', 'u2', 'u3', 'u4', 'u5', 'ukryt', 'u6', 'u7', 'k1', 'k2', 'start', ...Array(13).fill('run1'), 'u8', 'run2', 'escape']};
 function migrate(i) { if (!i) return i; const last = route.length - 1;
  if (i.trasa !== VERSION) { const names = OLD[i.trasa] || OLD[1], v3 = i.trasa === 3; i.leg = Number.isInteger(i.leg) ? at(names[Math.max(0, Math.min(names.length - 1, i.leg))]) : last;
   Object.assign(i, {trasa: VERSION, check: 0}, v3 ? {} : {seen: events.map(e => e.id), climbed: true, climb: 0, hide: {state: 'done', t: 0}, trail: [], trail0: 0});
   if (v3) for (const r of i.rats || []) { const n = r.wait && intro().rats.find(q => q.id === r.id); if (n) Object.assign(r, {x: n.x, z: n.z}); } // čekající krysy ze staré trasy by stály v cestě
   sections.forEach((s, k) => { if (i.leg >= s.leg) i.check = k; }); }
  i.leg = Math.max(0, Math.min(last, i.leg | 0)); if (!Array.isArray(i.seen)) i.seen = []; if (!Array.isArray(i.trail)) i.trail = []; i.trail0 |= 0; i.check |= 0; i.climb = 0; i.climbed = !!i.climbed;
  if (!i.hide || !['idle', 'go', 'done'].includes(i.hide.state)) i.hide = {state: 'done', t: 0}; for (const k of ['look', 'crouch']) if (!Number.isFinite(i[k])) i[k] = 0; return i; }
 const polyline = pts => { const P = allPoints(pts); return ['utek0', ...route].map(k => [P[k][0], P[k][2]]); };
 const length = pts => polyline(pts).reduce((l, p, k, a) => k ? l + Math.hypot(p[0] - a[k - 1][0], p[1] - a[k - 1][1]) : 0, 0);
 // Texty panelu úkolu pro zvláštní chvíle: [krok, nadpis, rada, popisek akce].
 function panel(i, x, z) { if (i.hide.state === 'go') return ['01 / 03', 'Schovej se!', hiding(i, x, z) ? 'Ani se nehni. Počkej, až přejdou.' : 'Zastav u značky za kmenem a počkej, až přejdou.'];
  if (i.climb || nearBar(i, x, z)) return ['01 / 03', 'Padlé kmeny', 'Při přelézání chvíli stojíš, ale nakažení za tebou nepřelezou. Oběhnout jde zprava, jen poběží dál s tebou.', i.climb ? 'Lezeš, drž dál…' : 'Podržet E: přelézt'];
  return null; }
 const obstacles = () => [[BAR.a, BAR.m], [BAR.m, BAR.b]].flatMap(([p, q], j) => Array.from({length: 13}, (_, k) => ({x: p[0] + (q[0] - p[0]) * k / 12, z: p[1] + (q[1] - p[1]) * k / 12, r: BAR.r, lv: 0, d1: true}))); // jen první den
 // Kmeny leží jen první den; překážky se podle toho vkládají a odebírají, takže výpravám a obyvatelům později nevadí.
 function sync(list, on) { const has = list.some(o => o.d1); if (on && !has) list.push(...obstacles()); else if (!on && has) for (let k = list.length - 1; k >= 0; k--) if (list[k].d1) list.splice(k, 1); }
 function props({T, scene, col, barkMat, decal}) {
  const g = new T.Group(); scene.add(g); const wood = new T.MeshStandardMaterial({map: barkMat && barkMat.map || null, color: col(0xc09a72), roughness: 1});
  const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const trunk = (p, q, y, r) => { const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), m = add(new T.CylinderGeometry(r * .78, r, len + .3, 14), wood, (p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx / len, 0, dz / len)); return m; };
  trunk(BAR.a, BAR.m, .34, .36); trunk(BAR.b, BAR.m, .34, .38); trunk([-18.4, 28.5], [-12.4, 27.3], .84, .23);
  for (let k = 0; k < 14; k++) { const x = -19.2 + k * .58, s = k % 2 ? 1 : -1; if (Math.abs(x + 17.4) < 1.3) continue; const b = add(new T.CylinderGeometry(.025, .055, 1.1 + k % 3 * .2, 6), wood, x, .8, barZ(x) + s * .3); b.rotation.set(s * (.7 + k % 3 * .15), 0, (k % 5 - 2) * .22); }
  const cloth = new T.MeshStandardMaterial({color: col(0xb4472e), roughness: .9}), dark = new T.MeshStandardMaterial({color: col(0x3a2c20), roughness: .9}), paper = new T.MeshStandardMaterial({color: col(0xe8dcb6), roughness: .9});
  const bag = new T.Group(); bag.position.set(...BAG); bag.rotation.set(0, .7, 0); g.add(bag);
  const part = (geo, mat, x, y, z, sx, sy, sz) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; bag.add(m); return m; };
  const sph = new T.SphereGeometry(1, 16, 12), box = new T.BoxGeometry(1, 1, 1);
  part(sph, cloth, 0, .24, 0, .23, .27, .17); part(sph, cloth, 0, .16, .15, .16, .13, .08); part(box, dark, 0, .34, .15, .3, .03, .05); part(box, dark, -.13, .2, -.17, .05, .34, .03); part(box, dark, .13, .2, -.17, .05, .34, .03);
  for (const [x, z, r] of [[.5, .2, .4], [.62, -.12, 1.1], [.38, .45, 2]]) part(box, paper, x, .015, z, .2, .012, .15).rotation.y = r;
  return g; }
 // Póza hrdiny: ohlédnutí za běhu, přikrčení za kmenem, přelézání.
 function pose(i) { if (!i) return null; const l = Math.min(1, (i.look || 0) * 3), c = i.crouch > .02 ? i.crouch : 0, f = i.climb || 0; if (!l && !c && !f) return null;
  return a => { if (l) { a.head[1] = 1.05 * l; a.spine_02[1] = .45 * l; }
   if (c) { for (const s of ['l', 'r']) { a['thigh_' + s][0] = -1.05 * c; a['calf_' + s][0] = 1.75 * c; a['foot_' + s][0] = -.6 * c; a['upperarm_' + s][0] = -.5 * c; a['lowerarm_' + s][0] = -.8 * c; } a.spine_01[0] = .4 * c; a.head[0] = -.15 * c; }
   if (f) { const k = Math.sin(Math.PI * f); for (const [s, o] of [['l', .3], ['r', -.3]]) { a['upperarm_' + s][0] = -1.1 * k; a['lowerarm_' + s][0] = -.6 * k; a['thigh_' + s][0] = -(1 + o) * k; a['calf_' + s][0] = 1.5 * k; } a.spine_01[0] = .7 * k; } }; }
 const drop = i => i ? .3 * (i.crouch || 0) : 0;
 let line = null, timer = 0;
 function say(text, ms = 2800) { if (!line) { line = document.createElement('p'); line.id = 'run-line'; line.setAttribute('role', 'status'); document.body.append(line); }
  clearTimeout(timer); if (text) line.textContent = text; line.classList.toggle('on', !!text); if (text) timer = setTimeout(() => line.classList.remove('on'), ms); }
 function fire(e) { say(e.text); if (e.sound) window.KA?.play(e.sound, {d: 5, dx: 5}); }
 const api = {VERSION, points, route, WORLD_Z, BAR, BAG, HIDE, PATROL, events, sections, lines: say1, barZ, intro, advance, speed, track, pursue, active, nearBar, climb, hide, hiding, step, tick, retry, migrate, polyline, length, panel, obstacles, sync, props, pose, drop, say, fire};
 if (typeof module !== 'undefined') module.exports = api; else window.EscapeRun = api;
})();
