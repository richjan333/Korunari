'use strict';
// Přestavba plošin, etapa 2: kreslení KAŽDÉ plošiny nového světa (s.world, platforms.js) jedním kódem –
// paluba s otvory pro kmeny, obvodové trámy, vzpěry, zábradlí s mezerou u nástupů, žebřík (ze země, přes hranu, průlezem),
// visutá lávka, střecha (plachta uvázaná ke kmeni) a nábytek (modely z day2-scene). Jen grafika; pravidla jsou v platforms.js.
// Svět plošin je jediný svět hry (forest.js scénu vytvoří a volá update každý snímek).
window.makeWorldScene = function (ctx) {
 const {T, scene, box, beamBetween, boards, beam, col, occluders, furnModel, shelfLoad, showLoad, surf, firePos, sawPos} = ctx;
 const root = new T.Group(); root.name = 'world'; scene.add(root);
 // lampy na plošinách: jas žárovky podle Wires.state, jedno bodové světlo u nejbližší svítící lampy
 const lampLight = new T.PointLight(0xffd890, 0, 8, 1.6); lampLight.castShadow = false; root.add(lampLight); let wireT = 0, wireLamps = null;
 const surface = (c, extra = {}) => new T.MeshStandardMaterial({color: col(c), roughness: .9, ...extra}), wood = c => surf ? surf.wood(c) : surface(c), cloth0 = (c, extra = {}, o) => surf ? surf.cloth(c, o, extra) : surface(c, extra), metal = c => surf ? surf.metal(c, {paint: .7}) : surface(c, {metalness: .6, roughness: .55});
 const rope = cloth0(0xa58f64, {}, {fold: 0}), rail = wood(0xb98f55), rungM = wood(0xdcb87c);
 const tarp = cloth0(0x6f7f5a, {side: T.DoubleSide, transparent: true}), ghost = new T.MeshBasicMaterial({color: col(0xffe2a0), transparent: true, opacity: .35, depthWrite: false});
 const up = new T.Vector3(0, 1, 0);
 let sig = '', sigWorld = null, parts = [];
 const clear = () => { for (const p of parts) root.remove(p.g); parts = []; };
 function stick(g, a, b, r, mat) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), m = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 6), mat);
  m.position.copy(A).add(B).multiplyScalar(.5); m.quaternion.setFromUnitVectors(up, d.normalize()); m.castShadow = true; g.add(m); return m; }
 // Společná pravidla pro každou instanci: průlez (vrchol žebříku uvnitř paluby) má v palubě otvor s rámem; trámy, vzpěry a tyče střechy
 // nevedou přes průlez, přes sloupec žebříku ani přes prostor jiné plošiny (paluba + výška postavy).
 const HATCH = .3; // polovina otvoru průlezu (buňka 0,5 m + vůle pro sloupky žebříku)
 const ladderTops = () => [...links.values()].filter(o => o.state === 'built' && o.link && o.link.kind === 'ladder').map(o => { const L = o.link, [lo, hi] = L.a[1] < L.b[1] ? [L.a, L.b] : [L.b, L.a]; return {lo, hi, hatch: !!L.hatch}; });
 const hatchesOn = v => ladderTops().filter(t => t.hatch && Math.abs(t.hi[1] - v.y) < .05 && t.hi[0] > v.rect[0] && t.hi[0] < v.rect[2] && t.hi[2] > v.rect[1] && t.hi[2] < v.rect[3]).map(t => ({x: t.hi[0], z: t.hi[2]}));
 const inSpaceOf = (pt, self) => { for (const o of links.values()) { if (o === self || o.state !== 'built') continue; const [l, b, r, f] = o.rect;
   if (pt[0] > l - .05 && pt[0] < r + .05 && pt[2] > b - .05 && pt[2] < f + .05 && pt[1] > o.y - .3 && pt[1] < o.y + 2.0) return true; }
  for (const t of ladderTops()) if (pt[1] > t.lo[1] - .1 && pt[1] < t.hi[1] + 1 && Math.hypot(pt[0] - t.hi[0], pt[2] - t.hi[2]) < HATCH + .08) return true; return false; };
 const pathFree = (a, b, self, n = 14) => { for (let i = 1; i < n; i++) { const t = i / n; if (inSpaceOf([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], self)) return false; } return true; };
 // Paluba: prkna po řádcích podél z, vyříznutá kolem každého kmene a průlezu; obvodové trámy, trámy ke kmeni, vzpěry.
 function deck(g, v) {
  const [l, b, r, f] = v.rect, y = v.y, n = Math.max(4, Math.round((f - b) / .24)), dz = (f - b) / n, holes = v.supports.map(p => ({x: p.x, z: p.z, R: p.r + .1})), hatches = hatchesOn(v);
  for (let i = 0; i < n; i++) { const lo = b + i * dz, hi = lo + dz, cuts = [];
   for (const h of holes) { const near = Math.max(0, lo - h.z, h.z - hi); if (near < h.R) { const half = Math.sqrt(h.R * h.R - near * near); cuts.push([h.x - half, h.x + half]); } }
   for (const h of hatches) if (hi > h.z - HATCH && lo < h.z + HATCH) cuts.push([h.x - HATCH, h.x + HATCH]);
   cuts.sort((p, q) => p[0] - q[0]); let x0 = l;
   for (const [c0, c1] of [...cuts, [r, r]]) { const x1 = Math.min(c0, r); if (x1 - x0 > .04) occluders.push(box(g, (x0 + x1) / 2, y - .03, (lo + hi) / 2, x1 - x0, .06, dz - .02, boards[i % boards.length])); x0 = Math.max(x0, c1); } }
  for (const [p, q] of [[[l, b], [r, b]], [[l, f], [r, f]], [[l, b], [l, f]], [[r, b], [r, f]]]) beamBetween(g, [p[0], y - .13, p[1]], [q[0], y - .13, q[1]], .12, .12, beam);
  const overHatch = (x0, x1, z) => hatches.some(h => Math.abs(z - h.z) < HATCH + .06 && Math.max(x0, x1) > h.x - HATCH && Math.min(x0, x1) < h.x + HATCH);
  for (const p of v.supports) for (const x of [l, r]) if (Math.abs(p.z - (b + f) / 2) < (f - b) / 2) { const x0 = p.x + Math.sign(x - p.x) * p.r * .8;
   if (overHatch(x0, x, p.z)) { // trám ke kmeni by vedl přes průlez: končí u rámu
    const h = hatches.find(q => Math.abs(p.z - q.z) < HATCH + .06), stop = h.x + Math.sign(p.x - h.x) * (HATCH + .02); if (Math.sign(stop - x0) === Math.sign(x - x0) && Math.abs(stop - x0) > .1) beamBetween(g, [x0, y - .13, p.z], [stop, y - .13, p.z], .1, .1, beam); continue; }
   beamBetween(g, [x0, y - .13, p.z], [x, y - .13, p.z], .1, .1, beam); }
  for (const h of hatches) { const e = HATCH + .03; // rám průlezu: pod palubou trámky (nesou zkrácená prkna), na palubě lišta
   for (const [p, q] of [[[h.x - e, h.z - e], [h.x + e, h.z - e]], [[h.x - e, h.z + e], [h.x + e, h.z + e]], [[h.x - e, h.z - e], [h.x - e, h.z + e]], [[h.x + e, h.z - e], [h.x + e, h.z + e]]]) {
    beamBetween(g, [p[0], y - .1, p[1]], [q[0], y - .1, q[1]], .07, .08, beam); beamBetween(g, [p[0], y + .015, p[1]], [q[0], y + .015, q[1]], .06, .03, beam); } }
  for (const br of v.braces || []) { const p = v.supports.find(q => q.tree === br.tree) || v.supports[0], dx = br.corner[0] - p.x, dz2 = br.corner[1] - p.z, L = Math.hypot(dx, dz2) || 1;
   const A = [p.x + dx / L * p.r * .9, y - 1.5, p.z + dz2 / L * p.r * .9], B = [br.corner[0] - dx / L * .15, y - .16, br.corner[1] - dz2 / L * .15];
   if (!pathFree(A, B, v)) continue; // vzpěra by vedla prostorem jiné plošiny nebo přes žebřík: tuhle část nese plošina pod ní
   beamBetween(g, A, B, .1, .1, beam); }
 }
 // Zábradlí po obvodu po buňkách; buňka hrany, kde je nástup (žebřík přes hranu, lávka), zůstává otevřená.
 function railing(g, v) {
  const [l, b, r, f] = v.rect, y = v.y, C = window.Platforms.CELL, open = new Set();
  for (const a of v.access) { // bod nástupu na této plošině: vlastní spojení končí v b, spojení dětí začíná v a
   const pt = a.link === v.id ? v.link.b : links.get(a.link)?.link.a; if (!pt) continue; const [c, w] = a.cell;
   if (Math.abs(pt[0] - l) < .05) open.add('l' + w); if (Math.abs(pt[0] - r) < .05) open.add('r' + w);
   if (Math.abs(pt[2] - b) < .05) open.add('b' + c); if (Math.abs(pt[2] - f) < .05) open.add('f' + c); }
  const seg = (e, i, p, q) => { if (open.has(e + i)) return; beamBetween(g, [p[0], y + .82, p[1]], [q[0], y + .82, q[1]], .05, .05, beam); };
  for (let i = 0; i < v.cols; i++) { seg('b', i, [l + i * C, b + .05], [l + (i + 1) * C, b + .05]); seg('f', i, [l + i * C, f - .05], [l + (i + 1) * C, f - .05]); }
  for (let j = 0; j < v.rows; j++) { seg('l', j, [l + .05, b + j * C], [l + .05, b + (j + 1) * C]); seg('r', j, [r - .05, b + j * C], [r - .05, b + (j + 1) * C]); }
  for (const [x, z] of [[l + .05, b + .05], [r - .05, b + .05], [l + .05, f - .05], [r - .05, f - .05]]) box(g, x, y + .42, z, .07, .84, .07, beam);
 }
 function ladder(g, a, b) { // a = pata, b = vrchol (na hraně nebo v průlezu); sloupky přesahují palubu
  const top = [b[0], b[1] + .9, b[2]], hx = b[0] - a[0], hz = b[2] - a[2], hl = Math.hypot(hx, hz), side = hl > .05 ? [-hz / hl * .22, hx / hl * .22] : [.22, 0];
  for (const s of [-1, 1]) stick(g, [a[0] + side[0] * s, a[1], a[2] + side[1] * s], [top[0] + side[0] * s, top[1], top[2] + side[1] * s], .035, rail);
  const len = b[1] - a[1], k = Math.max(3, Math.round(len / .3));
  for (let i = 1; i < k; i++) { const t = i / k, p = [a[0] + (b[0] - a[0]) * t, a[1] + len * t, a[2] + (b[2] - a[2]) * t]; stick(g, [p[0] - side[0], p[1], p[2] - side[1]], [p[0] + side[0], p[1], p[2] + side[1]], .025, rungM); }
 }
 function bridge(g, a, b) { // visutá lávka: prkna na laně s průvěsem, madla, sloupky na koncích
  const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), n = Math.max(3, Math.ceil(len / .26)), sag = Math.min(.3, .05 + .04 * len), ax = [Math.cos(yaw), -Math.sin(yaw)];
  const at = (t, s = 0, lift = 0) => [a[0] + dx * t + ax[0] * s, a[1] + (b[1] - a[1]) * t - sag * Math.sin(Math.PI * t) * (lift ? .45 : 1) + lift, a[2] + dz * t + ax[1] * s];
  for (let i = 0; i < n; i++) { const p = at((i + .5) / n), m = box(g, p[0], p[1] - .03, p[2], .66, .045, len / n - .04, boards[i % boards.length]); m.rotation.y = yaw; occluders.push(m); }
  for (const s of [-.36, .36]) { const m = 8; for (let k = 0; k < m; k++) { stick(g, at(k / m, s), at((k + 1) / m, s), .03, rope); stick(g, at(k / m, s, .9), at((k + 1) / m, s, .9), .026, rope); }
   for (const t of [0, 1]) { const p = at(t, s); box(g, p[0], p[1] + .5, p[2], .08, 1, .08, beam); } }
 }
 // Plachta jen nad tou částí plošiny, nad kterou nestojí jiná plošina (roofParts); přesah 20 cm jen na vnějších hranách.
 function roof(g, v) { const y = v.y, t = v.supports[0], parts = v.roofParts || [{rect: v.rect, outer: [true, true, true, true]}];
  for (const {rect: [l0, b0, r0, f0], outer} of parts) { const l = l0 - (outer[0] ? .2 : 0), b = b0 - (outer[1] ? .2 : 0), r = r0 + (outer[2] ? .2 : 0), f = f0 + (outer[3] ? .2 : 0);
   const cx = (l + r) / 2, tilt = -.09 * Math.min(1, (r - l) / 3), m = box(g, cx, y + window.Platforms.ROOF_H, (b + f) / 2, r - l, .04, f - b, tarp, false); m.rotation.z = tilt;
   const under = x => y + window.Platforms.ROOF_H + Math.tan(tilt) * (x - cx) - .045; // spodní líc plachty nad bodem x (plachta je skloněná)
   for (const [x, z, ox, oz] of [[l0 + .1, b0 + .1, outer[0], outer[1]], [r0 - .1, b0 + .1, outer[2], outer[1]], [l0 + .1, f0 - .1, outer[0], outer[3]], [r0 - .1, f0 - .1, outer[2], outer[3]]]) {
    if (!ox && !oz) continue; // vnitřní roh u patra nad plošinou: plachta je tam uvázaná k němu
    const tr = v.supports.reduce((p, q) => Math.hypot(q.x - x, q.z - z) < Math.hypot(p.x - x, p.z - z) ? q : p, t), A = [x, under(x), z], d = Math.hypot(tr.x - x, tr.z - z) || 1;
    const B = [tr.x + (x - tr.x) / d * tr.r * .9, Math.min(under(tr.x), y + 1.85), tr.z + (z - tr.z) / d * tr.r * .9];
    if (d < tr.r + .2 || d > 3.2 || !pathFree(A, B, v)) continue; stick(g, A, B, .04, beam); } } }
 // Modely kusů, které dřív byly pevné vybavení palub (ohniště, kozlík, postel, záhon); ostatní z day2-scene (furnModel).
 const iron = metal(0x3a332e), stone = surf ? surf.stone(0x6b665e) : surface(0x6b665e), soilM = surf ? surf.earth(0x8a6a50) : surface(0x3b2a1e, {roughness: 1}), leaf = surface(0x4d7a2e, {side: T.DoubleSide}),
  flame = new T.MeshBasicMaterial({color: col(0xffb04a), fog: false}), cloth = cloth0(0x9a4a3a), linen = cloth0(0xd8cfb6), log = wood(0x8a7a66);
 function model(type) {
  if (type === 'martaCot' || type === 'playerCot') type = 'cot';
  const g = new T.Group();
  if (type === 'fire') { // železný koš na nožkách nad kamennou deskou (oheň nesmí chytit prkna)
   const plate = new T.Mesh(new T.CylinderGeometry(.46, .46, .03, 16), stone); plate.position.y = .015; g.add(plate);
   const bowl = new T.Mesh(new T.CylinderGeometry(.36, .22, .26, 16, 1, true), iron); bowl.position.y = .34; bowl.material.side = T.DoubleSide; g.add(bowl);
   for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; stick(g, [Math.cos(a) * .2, .22, Math.sin(a) * .2], [Math.cos(a) * .3, 0, Math.sin(a) * .3], .03, iron); }
   for (let i = 0; i < 4; i++) { const m = stick(g, [Math.cos(i * 1.6) * .16, .36, Math.sin(i * 1.6) * .16], [-Math.cos(i * 1.6) * .1, .5, -Math.sin(i * 1.6) * .1], .045, log); m.castShadow = false; }
   const fl = new T.Mesh(new T.ConeGeometry(.16, .42, 7), flame); fl.position.y = .66; fl.name = 'flame'; g.add(fl);
  } else if (type === 'saw') { // kozlík s přiříznutou kládou a pilou
   for (const sx of [-.38, .38]) for (const sz of [-1, 1]) stick(g, [sx, 0, sz * .2], [sx, .62, sz * .03], .035, beam);
   box(g, 0, .64, 0, .9, .07, .1, beam); const lg = stick(g, [-.5, .74, 0], [.5, .74, 0], .1, log);
   box(g, .15, .9, .02, .42, .08, .012, iron); box(g, .4, .9, .02, .1, .12, .04, beam); lg.castShadow = true;
  } else if (type === 'cot') { // nízká postel z prken s dekou
   box(g, 0, .1, 0, .46, .12, .96, boards[0]); box(g, 0, .2, 0, .42, .08, .9, linen); box(g, 0, .25, .14, .43, .05, .6, cloth); box(g, 0, .27, -.34, .3, .07, .18, linen);
  } else if (type === 'planter') { // truhlík s hlínou a sazenicemi
   for (const [x, z, w, d] of [[0, -.22, .96, .05], [0, .22, .96, .05], [-.46, 0, .05, .44], [.46, 0, .05, .44]]) box(g, x, .13, z, w, .26, d, boards[1]);
   box(g, 0, .2, 0, .88, .08, .38, soilM);
   for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const m = new T.Mesh(new T.PlaneGeometry(.1, .14), leaf); m.position.set(-.33 + i * .22, .3, -.08 + k * .08); m.rotation.y = k + i; g.add(m); }
  } else return furnModel ? furnModel(type) : (box(g, 0, .2, 0, .4, .4, .4, cloth), g);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
 }
 let links = new Map();
 function build(s) {
  clear(); const P = window.Platforms, all = P.all(s); links = new Map(all.map(v => [v.id, v]));
  for (const v of all) { const g = new T.Group(); g.name = 'platform:' + v.id; root.add(g); const part = {id: v.id, level: v.level, v, g, roof: null, items: [], faded: false};
   if (v.state !== 'built') { const [l, b, r, f] = v.rect, m = box(g, (l + r) / 2, v.y - .03, (b + f) / 2, r - l, .06, f - b, ghost, false); m.renderOrder = 5; parts.push(part); continue; }
   deck(g, v); railing(g, v);
   const L = v.link; if (L.kind === 'bridge') bridge(g, L.a, L.b); else { const [lo, hi] = L.a[1] < L.b[1] ? [L.a, L.b] : [L.b, L.a], n = g.children.length; ladder(g, lo, hi); if (L.from === 'ground') for (const c of g.children.slice(n)) c.traverse(o => { o.userData.keep = true; }); } // žebřík ze země zůstává vidět, i když hráč stojí pod plošinou
   if (v.roof) { part.roof = new T.Group(); g.add(part.roof); roof(part.roof, v); }
   for (const it of v.items.filter(i => i.fix !== 'garden' && i.fix !== 'collector').concat(v.orders.map(o => ({...o, order: true})))) { const C = P.CELL, [w, d] = P.dims(it.type, it.rot), m = model(it.type);
    m.position.set(v.rect[0] + (it.col + w / 2) * C, v.y, v.rect[1] + (it.row + d / 2) * C); m.rotation.y = -(it.rot || 0) * Math.PI / 2;
    if (it.order) m.traverse(o => { if (o.isMesh) o.material = ghost; });
    m.userData = {id: it.id, type: it.type, order: !!it.order, key: it.fix || it.id}; if (it.type === 'shelf' && !it.order && shelfLoad) m.userData.load = shelfLoad(m, [.125, .545, .965], .98); // zásoby na regálu jako ve starém světě
    g.add(m); part.items.push(m); }
   parts.push(part); }
 }
 // Patra nad hráčem (nebo nad plošinou otevřenou v designéru) se zprůhlední, když jsou nad ním: jinak by zakryla pohled.
 const fadeCache = new Map(); let focus = null;
 const faded = m => { let f = fadeCache.get(m); if (!f) { f = m.clone(); f.transparent = true; f.opacity = .22; f.depthWrite = false; fadeCache.set(m, f); } return f; };
 function fadePart(p, on) { if (p.faded === on) return; p.faded = on;
  p.g.traverse(o => { if (!o.isMesh || o.userData.keep) return; if (on) { o.userData.mat = o.userData.mat || o.material; o.material = Array.isArray(o.material) ? o.material.map(faded) : faded(o.material); o.castShadow = false; }
   else if (o.userData.mat) { o.material = o.userData.mat; o.castShadow = true; } }); }
 function setFocus(deck) { focus = deck && deck.rect ? deck : null; }
 function update(s, dt = 0) {
  for (const p of parts) for (const m of p.items) { const fl = m.getObjectByName('flame'); if (fl && s) fl.scale.set(1 + .12 * Math.sin((s.time || 0) * 11 + m.position.x * 7), 1 + .2 * Math.sin((s.time || 0) * 8 + m.position.z * 5), 1); }
  const w = s && s.world; root.visible = !!w; if (!w || !window.Platforms) return;
  // Příběhové ohniště (plameny, kouř, světlo se stínem) a kozlík s pilou kreslí day2-scene na místě kusu; zdejší jednoduchý model se tam skryje.
  for (const p of parts) for (const m of p.items) { const at = m.userData.order ? null : m.userData.type === 'fire' ? firePos : m.userData.type === 'saw' ? sawPos : null; if (at) m.visible = Math.hypot(m.position.x - at[0], m.position.z - at[2]) > .06 || Math.abs(m.position.y - at[1]) > .3; }
  if (showLoad && s.d2 && window.Campaign) for (const p of parts) for (const m of p.items) if (m.userData.load) showLoad(m.userData.load, Campaign.shelfVisual(Campaign.shelfContents(s, m.userData.key)));
  if ((wireT -= dt) <= 0 && window.Wires && s.d2) { wireT = .5; try { wireLamps = Wires.state(s).lamps; } catch (e) { wireLamps = null; } }
  { const night = Math.max(0, Math.min(1, ((s.dark || 0) - .3) / .4)); let best = null, bd = 1e9, bl = 0;
   for (const p of parts) for (const m of p.items) { if (m.userData.type !== 'lamp' || m.userData.order) continue; const L = wireLamps?.['lamp:' + m.userData.id]?.level || 0, b = m.getObjectByName('bulb');
    if (b) b.material.color.setRGB(.29 + .71 * L, .25 + .6 * L, .19 + .33 * L);
    if (L > 0) { const dd = Math.hypot(m.position.x - s.x, m.position.z - s.z, (m.position.y - s.y) * .5); if (dd < bd) { bd = dd; best = m; bl = L; } } }
   if (best) { lampLight.position.set(best.position.x, best.position.y + .75, best.position.z); lampLight.intensity = bl * (.9 + 1.7 * night); } else lampLight.intensity = 0; }
  const k = w.rev + ':' + w.platforms.length; if (k !== sig || w !== sigWorld) { sig = k; sigWorld = w; build(s); } // po načtení savu je to jiný objekt světa
  const refY = focus ? focus.y : s.y, ref = focus ? [(focus.rect[0] + focus.rect[2]) / 2, (focus.rect[1] + focus.rect[3]) / 2] : [s.x, s.z], reach = focus ? .2 : 1.2;
  for (const p of parts) { const v = p.v; if (!v) continue; const [l, b, r, f] = v.rect;
   fadePart(p, v.y > refY + 1 && ref[0] > l - reach && ref[0] < r + reach && ref[1] > b - reach && ref[1] < f + reach || (!!focus && v.y > refY + 1 && !(r < focus.rect[0] || l > focus.rect[2] || f < focus.rect[1] || b > focus.rect[3]))); }
  for (const p of parts) if (p.roof) { const target = s.level === p.level ? .3 : .95; tarp.opacity += (target - tarp.opacity) * (dt ? Math.min(1, dt * 6) : 1); tarp.depthWrite = tarp.opacity > .9; }
 }
 const debug = () => parts.map(p => ({id: p.id, loads: p.items.filter(m => m.userData.load).map(m => ({key: m.userData.key, vis: {...m.userData.load.vis}})), meshes: (() => { let n = 0; p.g.traverse(o => { if (o.isMesh) n++; }); return n; })(), hatches: hatchesOn(p.v).length, holeBoards: (() => { const hs = hatchesOn(p.v); let n = 0; p.g.traverse(m => { if (!m.isMesh || !boards.includes(m.material)) return; const bb = new T.Box3().setFromObject(m); for (const h of hs) if (h.x > bb.min.x + .02 && h.x < bb.max.x - .02 && h.z > bb.min.z + .02 && h.z < bb.max.z - .02) n++; }); return n; })(), intruders: (() => { let n = 0; p.g.traverse(m => { if (!m.isMesh || m.material !== beam) return; const c = new T.Box3().setFromObject(m).getCenter(new T.Vector3()); if ((c.y < p.v.y - .25 || c.y > p.v.y + 1.2) && inSpaceOf([c.x, c.y, c.z], p.v)) n++; }); return n; })(), roof: !!p.roof, roofBoxes: p.roof ? p.roof.children.filter(m => m.isMesh && m.material === tarp).map(m => { const b = new T.Box3().setFromObject(m); return [b.min.x, b.min.z, b.max.x, b.max.z]; }) : [], items: p.items.map(m => m.userData.type)}));
 return {update, debug, root, setFocus, fadedDebug: () => parts.filter(p => p.faded).map(p => p.id)};
};
