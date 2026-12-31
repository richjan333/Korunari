'use strict';
// Přestavba plošin, etapa 3: pohyb po novém světě (s.world, platforms.js) – jedna pravidla pro hráče, Martu i osadníky.
// Patro postavy (actor.level) = n plošiny, 0 = země. Na plošině se chodí uvnitř obdélníku mimo kmeny a nábytek;
// mezi patry vedou přechody (žebřík ze země, žebřík / průlez mezi plošinami, lávka). Cesta přes víc plošin: graf Platforms.route
// + na palubě hledání cesty po buňkách mřížky (obchází kmeny a nábytek). Čistá pravidla bez scény; v Node přes require.
(() => {
 const isNode = typeof module !== 'undefined';
 const P = isNode ? require('./platforms.js') : window.Platforms;
 const EDGE = .08, BODY = .2;
 const node = (s, level) => level ? (P.byLevel(s, level) || {}).id || null : 'ground';
 const levelOf = (s, id) => id === 'ground' ? 0 : (P.get(s, id) || {}).n;
 // Patro bodu [x,y,z]: plošina pod bodem (±35 cm výšky), jinak země.
 const levelAt = (s, p) => { const v = P.at(s, p); return v && v.state === 'built' ? v.n : 0; };
 const itemBoxes = v => v.items.map(i => { const [w, d] = P.dims(i.type, i.rot), C = P.CELL; return [v.rect[0] + i.col * C, v.rect[1] + i.row * C, v.rect[0] + (i.col + w) * C, v.rect[1] + (i.row + d) * C]; });
 // Smí postava stát v bodě x,z na plošině v? (uvnitř okraje, mimo kmeny, mimo nábytek)
 function free(v, x, z) {
  const [l, b, r, f] = v.rect; if (x < l + EDGE - 1e-9 || x > r - EDGE + 1e-9 || z < b + EDGE - 1e-9 || z > f - EDGE + 1e-9) return false;
  if (v.supports.some(t => Math.hypot(t.x - x, t.z - z) < t.r + .1 + BODY * .6)) return false;
  return !itemBoxes(v).some(([a, c, e, g]) => x > a - BODY * .5 && x < e + BODY * .5 && z > c - BODY * .5 && z < g + BODY * .5);
 }
 // Krok chůze po patře: celý, jinak jen po x, jinak jen po z (klouže po překážce). Země: bez omezení (překážky řeší hra).
 function walk(s, level, x, z, dx, dz) {
  if (!level) return [x + dx, z + dz];
  const v = P.byLevel(s, level); if (!v) return [x, z];
  if (!free(v, x, z)) { const [l, b, r, f] = v.rect; return [Math.min(r - EDGE, Math.max(l + EDGE, x + dx)), Math.min(f - EDGE, Math.max(b + EDGE, z + dz))]; } // uvízl (nábytek postavený pod ním): pustí ho ven
  for (const [a, c] of [[dx, dz], [dx, 0], [0, dz]]) if (free(v, x + a, z + c)) return [x + a, z + c];
  return [x, z];
 }
 // Nejbližší volné místo k bodu (x,z) na plošině v; bez volného místa původní bod.
 function nearFree(v, x, z) { if (free(v, x, z)) return [x, z]; for (let R = .15; R < 3; R += .15) for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, q = [x + Math.cos(a) * R, z + Math.sin(a) * R]; if (free(v, ...q)) return q; } return [x, z]; }
 // Přechody z patra: nahoru/na lávku ke každé plošině, jejíž spojení začíná tady, a zpět po vlastním spojení.
 function transits(s, level) {
  const out = [], here = node(s, level);
  for (const v of P.all(s)) { if (v.state !== 'built') continue; const L = v.link, sag = L.kind === 'bridge' ? Math.min(.3, .05 + .04 * L.len) : 0;
   if (v.parent === here) out.push({link: v.id, kind: L.kind, hatch: !!L.hatch, from: level, to: v.n, start: L.a, end: L.b, sag, name: v.name, up: L.b[1] > L.a[1] + .05});
   if (v.id === here) { const back = v.parent === 'ground' ? 0 : levelOf(s, v.parent), pv = back ? P.byLevel(s, back) : null;
    out.push({link: v.id, kind: L.kind, hatch: !!L.hatch, from: level, to: back, start: L.b, end: L.a, sag, name: pv ? pv.name : 'zem', up: L.a[1] > L.b[1] + .05}); } }
  return out;
 }
 const nearTransit = (s, level, x, z, r = .7, noBridge = false) => transits(s, level).filter(t => !noBridge || t.kind !== 'bridge').map(t => ({...t, d: Math.hypot(t.start[0] - x, t.start[2] - z)})).filter(t => t.d <= r).sort((a, b) => a.d - b.d)[0] || null;
 const duration = t => t.kind === 'bridge' ? Math.max(1, Math.hypot(t.end[0] - t.start[0], t.end[2] - t.start[2]) / 1.7) : Math.max(.7, Math.abs(t.end[1] - t.start[1]) * .6);
 function startTransit(a, t) { a.wlink = {link: t.link, kind: t.kind, t: 0, a: t.start.slice(), b: t.end.slice(), to: t.to, sag: t.sag, dur: duration(t)};
  [a.x, a.y, a.z] = t.start; }
 // Jeden krok přechodu; vrací true, když postava dorazila na cílové patro.
 function stepTransit(a, dt, speed = 1) {
  const c = a.wlink; if (!c) return true; c.t = Math.min(1, c.t + dt * speed / c.dur);
  for (let i = 0; i < 3; i++) a[['x', 'y', 'z'][i]] = c.a[i] + (c.b[i] - c.a[i]) * c.t;
  if (c.kind === 'bridge') a.y -= c.sag * Math.sin(Math.PI * c.t);
  const hx = c.b[0] - c.a[0], hz = c.b[2] - c.a[2]; if (Math.hypot(hx, hz) > .05) a.heading = Math.atan2(hx, hz);
  a.climbing = c.kind === 'ladder' && c.t < 1; a.moving = true;
  if (c.t >= 1) { a.level = c.to; [a.x, a.y, a.z] = c.b; a.wlink = null; a.climbing = false; return true; }
  return false;
 }
 // Lávka je pochozí: kdo u jejího začátku (do 55 cm) jde směrem po ní, vstoupí na ni (bez tlačítka). a.wbridge = {t: přechod, u: 0..1}.
 function bridgeEnter(s, a, dx, dz) {
  const m = Math.hypot(dx, dz); if (m < 1e-6 || a.wbridge || a.wlink) return false;
  for (const t of transits(s, a.level | 0)) { if (t.kind !== 'bridge') continue;
   const ux = t.end[0] - t.start[0], uz = t.end[2] - t.start[2], L = Math.hypot(ux, uz) || 1;
   if (Math.hypot(t.start[0] - a.x, t.start[2] - a.z) > .55 || (dx * ux + dz * uz) / (m * L) < .5) continue;
   a.wbridge = {t, u: 0}; bridgeStep(a, dx, dz); return true; }
  return false;
 }
 // Krok po lávce: posun podél lávky (průmět pohybu do jejího směru); na konci postava stojí na cílové plošině, na začátku zpět na výchozí.
 function bridgeStep(a, dx, dz) {
  const B = a.wbridge; if (!B) return; const t = B.t, ux = t.end[0] - t.start[0], uz = t.end[2] - t.start[2], L2 = ux * ux + uz * uz || 1;
  const du = (dx * ux + dz * uz) / L2; B.u += du; a.moving = Math.abs(du) > 1e-6; if (a.moving) a.heading = Math.atan2(Math.sign(du) * ux, Math.sign(du) * uz);
  if (B.u <= 0) { [a.x, a.y, a.z] = t.start; a.level = t.from; a.wbridge = null; return; }
  if (B.u >= 1) { [a.x, a.y, a.z] = t.end; a.level = t.to; a.wbridge = null; return; }
  for (let i = 0; i < 3; i++) a[['x', 'y', 'z'][i]] = t.start[i] + (t.end[i] - t.start[i]) * B.u;
  a.y -= t.sag * Math.sin(Math.PI * B.u);
 }
 // Cesta po palubě mezi dvěma body: buňky mřížky (kmeny a nábytek se obcházejí), na konci přesný bod. null = nedá se dojít.
 function deckPath(v, from, to) {
  const C = P.CELL, cell = (x, z) => [Math.min(v.cols - 1, Math.max(0, Math.floor((x - v.rect[0]) / C))), Math.min(v.rows - 1, Math.max(0, Math.floor((z - v.rect[1]) / C)))];
  const g = P.grid(v), open = (c, r) => c >= 0 && r >= 0 && c < v.cols && r < v.rows && (!g[c][r] || g[c][r] === 'access');
  const center = ([c, r]) => [v.rect[0] + (c + .5) * C, v.rect[1] + (r + .5) * C];
  let a = cell(...from); const goal = cell(...to), k = (c, r) => c * 1000 + r;
  const goals = open(...goal) ? [goal] : [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dc, dr]) => [goal[0] + dc, goal[1] + dr]).filter(c => open(...c));
  if (!goals.length) return null;
  // Start v nábytku (kus postavený pod postavou) nebo v kapse uzavřené nábytkem, odkud se nedá k nástupu: cesta začíná v nejbližší buňce, odkud se k cíli dojít dá.
  const flood = from => { const seen = new Set(from.map(c => k(...c))), q = [...from]; while (q.length) { const u = q.shift(); for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = [u[0] + dc, u[1] + dr]; if (open(...w) && !seen.has(k(...w))) { seen.add(k(...w)); q.push(w); } } } return seen; };
  const inside = !open(...a), away = !inside && !flood(goals).has(k(...a)); let climb = inside;
  if (away) { const mine = flood([a]); climb = !v.access.some(e => mine.has(k(...e.cell))); }
  if (climb) { const ok = flood(goals); let best = null, bd = 1e9; for (let c = 0; c < v.cols; c++) for (let r = 0; r < v.rows; r++) if (ok.has(k(c, r))) { const p = center([c, r]), d = Math.hypot(p[0] - from[0], p[1] - from[1]); if (d < bd) { bd = d; best = [c, r]; } } if (best) a = best; }
  const prev = new Map([[k(...a), null]]), q = [a]; let end = null;
  while (q.length) { const u = q.shift(); if (goals.some(gq => gq[0] === u[0] && gq[1] === u[1])) { end = u; break; }
   for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = [u[0] + dc, u[1] + dr]; if (open(...w) && !prev.has(k(...w))) { prev.set(k(...w), u); q.push(w); } } }
  if (!end) return null;
  const cells = []; for (let u = end; u; u = prev.get(k(...u))) cells.unshift(u);
  const pts = cells.slice(climb ? 0 : 1).map(center), last = open(...goal) && free(v, ...to) ? to : center(end);
  pts.push(last); return pts;
 }
 // Plán z {level,x,z} do {level,x,z}: kroky {walk:[x,z], level} a {transit}. null = cíl je nedosažitelný.
 function plan(s, from, to) {
  const A = node(s, from.level), B = node(s, to.level); if (!A || !B) return null;
  const route = P.route(s, A, B); if (!route) return null;
  const steps = []; let level = from.level, pos = [from.x, from.z];
  const walkTo = (lv, p) => { if (lv) { const v = P.byLevel(s, lv), path = deckPath(v, pos, p); if (!path) return false; for (const q of path) steps.push({walk: q, level: lv}); }
   else steps.push({walk: p, level: 0}); pos = p; return true; };
  for (let i = 1; i < route.length; i++) { const next = levelOf(s, route[i]), t = transits(s, level).find(x => x.to === next);
   if (!t || !walkTo(level, [t.start[0], t.start[2]])) return null; steps.push({transit: t}); level = next; pos = [t.end[0], t.end[2]]; }
  if (!walkTo(level, [to.x, to.z])) return null;
  return steps;
 }
 // Dojít postavou na cíl {level,x,z}: plánuje sama (plán se přepočítá při změně světa nebo cíle). true = je na místě.
 function go(s, a, target, dt, speed = 1.65) {
  if (a.wlink) { stepTransit(a, dt); return false; }
  const key = [s.world.rev, target.level, target.x.toFixed(3), target.z.toFixed(3)].join('|');
  if (a.wplanKey !== key || !a.wplan) { a.wplan = plan(s, {level: a.level | 0, x: a.x, z: a.z}, target); a.wplanKey = key; }
  if (!a.wplan) { a.moving = false; return false; }
  let budget = speed * dt;
  while (a.wplan.length && budget > 1e-6) { const st = a.wplan[0];
   if (st.transit) { if (budget < speed * dt - 1e-6) break; startTransit(a, st.transit); a.wplan.shift(); a.wplanKey = null; a.wplan = null; return false; }
   const [x, z] = st.walk, d = Math.hypot(x - a.x, z - a.z);
   if (d <= budget) { a.x = x; a.z = z; budget -= d; a.wplan.shift(); continue; }
   a.heading = Math.atan2(x - a.x, z - a.z); a.x += (x - a.x) / d * budget; a.z += (z - a.z) / d * budget; budget = 0; }
  if (a.level) a.y = (P.byLevel(s, a.level) || {}).y ?? a.y; else a.y = 0;
  a.moving = budget < speed * dt - 1e-6;
  if (a.wplan.length) return false;
  a.wplan = null; a.wplanKey = null; // cíl v nábytku: plán končí u něj, i to je „na místě“
  return a.level === target.level;
 }
 const api = {levelAt, free, nearFree, walk, transits, nearTransit, bridgeEnter, bridgeStep, startTransit, stepTransit, deckPath, plan, go, node};
 if (isNode) module.exports = api; else window.WorldWalk = api;
})();
