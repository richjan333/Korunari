'use strict';
// Plošiny na stromech: hráč si sám založí plošinu na kmeni (trees.js) – vybere strom, patro, kudy kmen plošinou prochází
// (uprostřed / na hraně / v rohu), směr a rozměr. Čistá pravidla bez scény; v Node přes require.
// Přístup: žebřík z plošiny o 1,2–3,4 m níž (stávající paluba nebo jiná plošina na stromě); ze země ne.
// Stav: s.d2.treeDecks = [{id:'p1', tree, y, mode, side, w, d, level, parent, ladder:[[x,y,z],[x,y,z]], cost}], s.d2.treeDeckSerial.
// Pochozí jen pro hráče (Marta a komunita po ní nechodí, nábytek zatím ne). Žádný výpočet nosnosti – meze vyložení jsou v trees.js.
(() => {
 const isNode = typeof module !== 'undefined';
 const req = (p, g) => { try { return isNode ? require(p) : window[g]; } catch { return null; } };
 const BL = req('./base-layout.js', 'BaseLayout'), Tr = req('./trees.js', 'Trees'), C = req('./campaign.js', 'Campaign');
 const LEVEL_BASE = 13, MAX = 4, UNLOCK_DAY = 4, DY_MIN = 1.2, DY_MAX = 3.4, FOOT = .55, LADDER_BOX = .7, HATCH_BOX = .5, WALK_PAD = .22, EDGE = .08;
 const NOTE = 'Plošina na stromě je pochozí jen pro tebe: Marta ani komunita na ni zatím nechodí a nábytek na ni nejde. Hra nepočítá nosnost – jen hlídá, jak daleko plošina od kmene vyčnívá.';
 const POLICY = 'Rozebrání vrátí všechny klády a polovinu prken (zaokrouhleno dolů); hřebíky se ohnou. Nejde, když na plošině stojíš nebo z ní vede žebřík na další plošinu.';
 const KEYS = ['prkna', 'klady', 'hrebiky'];
 const WORD = {prkna: ['prkno', 'prkna', 'prken'], klady: ['kláda', 'klády', 'klád'], hrebiky: ['hřebík', 'hřebíky', 'hřebíků']};
 const word = (k, n) => `${n} ${WORD[k][n === 1 ? 0 : n > 1 && n < 5 ? 1 : 2]}`;
 const fin = Number.isFinite, p3 = a => Array.isArray(a) && a.length === 3 && a.every(fin);
 const open = s => !!(s && s.d2 && (s.day | 0) >= UNLOCK_DAY);
 const raw = s => Array.isArray(s?.d2?.treeDecks) ? s.d2.treeDecks : [];
 const isLevel = l => Number.isInteger(l) && l >= LEVEL_BASE && l < LEVEL_BASE + MAX;
 const inRect = (x, z, r, m = 0) => x > r[0] + m && x < r[2] - m && z > r[1] + m && z < r[3] - m;
 const box = (at, sz) => [at[0] - sz[0] / 2, at[1] - sz[1] / 2, at[0] + sz[0] / 2, at[1] + sz[1] / 2];
 const hit = (p, q, e = .005) => p[0] < q[2] - e && p[2] > q[0] + e && p[1] < q[3] - e && p[3] > q[1] + e; // e: dotyk hran není kolize (zaokrouhlení souřadnic)

 // Uložený záznam → plná geometrie (Trees.place bez kontroly kolizí s ostatními; ty se hlídají při stavbě a v migraci).
 function geom(rec) { const r = Tr.place({tree: rec.tree, y: rec.y, mode: rec.mode, w: rec.w, d: rec.d, side: rec.side}, {decks: [], noDecks: true});
  return r.ok ? r : null; }
 function view(s) { const out = [];
  for (const rec of raw(s)) { if (!rec || !isLevel(rec.level)) continue; const g = geom(rec); if (!g) continue;
   out.push({id: rec.id, level: rec.level, parent: rec.parent, ladder: rec.ladder.map(v => v.slice()), hatch: rec.hatch === true, cost: {...rec.cost}, tree: rec.tree, mode: rec.mode, side: rec.side, w: rec.w, d: rec.d,
    y: g.y, rect: g.rect, supports: g.supports, braces: g.braces, used: g.used, free: g.free, pinned: g.pinned, reach: g.reach, name: name(rec)}); }
  return out; }
 const name = rec => { const t = Tr.tree(rec.tree); return `Plošina na stromě (${t ? t.name : rec.tree}, ${String(rec.y.toFixed(2)).replace('.', ',')} m)`; };
 const byLevel = (s, l) => view(s).find(v => v.level === l) || null;
 // Bod [x,y,z] → patro plošiny na stromě (nebo null).
 function levelAt(s, p) { for (const v of view(s)) if (Math.abs(p[1] - v.y) < .35 && p[0] >= v.rect[0] - .3 && p[0] <= v.rect[2] + .3 && p[2] >= v.rect[1] - .3 && p[2] <= v.rect[3] + .3) return v.level; return null; }

 // Jiné stavby, které plošina nesmí překrýt: paluby base-layout (i nepostavené – místo je jim vyhrazené), ostatní plošiny na stromech,
 // vzdálené plošiny výprav, horní plošina a podlaha mezi stromy (jako obdélník kolem).
 function others(s, skipId) {
  const out = [];
  for (const v of view(s)) if (v.id !== skipId) out.push({id: v.id, name: v.name, rect: v.rect, y: v.y});
  const E = req('./tree-expedition.js', 'TreeExpedition'), U = req('./upper-build.js', 'UpperBuild'), F = req('./floors.js', 'Floors');
  try { for (const v of E?.viewAll?.(s) || []) out.push({id: v.id, name: 'Vzdálená plošina', rect: v.rect, y: 3.3}); } catch {}
  try { if (U?.present?.(s) && s.d2.upperBuild?.deck) out.push({id: 'upper', name: 'Horní plošina', rect: U.RECT, y: 8.15}); } catch {}
  try { const f = F?.active?.(s); if (f) { const pts = [f.world(0, -f.w / 2), f.world(0, f.w / 2), f.world(f.L, -f.w / 2), f.world(f.L, f.w / 2)];
   out.push({id: 'floor', name: 'Podlaha mezi stromy', rect: [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))], y: f.y}); } } catch {}
  return out; }
 // Lávky a lana jako úsečky (průvěs zanedbán – lávka visí níž, tolerance to pokryje).
 function walkways(s) { const out = [], d = s.d2 || {};
  for (const x of BL.list) if (x.kind === 'bridge' && (!x.key || d[x.key])) out.push({name: `lávka na plošinu „${x.name}“`, a: x.ladder[0], b: x.ladder[1]});
  const SP = req('./spans.js', 'Spans'), E = req('./tree-expedition.js', 'TreeExpedition'), LB = req('./long-bridge.js', 'LongBridge');
  try { for (const v of SP?.view?.(s) || []) out.push({name: 'lávka', a: v.from, b: v.to}); } catch {}
  try { for (const v of E?.viewAll?.(s) || []) out.push({name: 'lano výpravy', a: v.from, b: v.to}); } catch {}
  try { if (d.longBridge && LB) out.push({name: 'dlouhá lávka', a: LB.A, b: LB.B}); } catch {}
  return out; }
 function crossesWalkway(s, rect, y) {
  for (const w of walkways(s)) { if (!p3(w.a) || !p3(w.b)) continue;
   for (let i = 0; i <= 24; i++) { const t = i / 24, p = w.a.map((v, k) => v + (w.b[k] - v) * t);
    if (inRect(p[0], p[2], [rect[0] - .3, rect[1] - .3, rect[2] + .3, rect[3] + .3]) && p[1] > y - 1.9 && p[1] < y + Tr.HEADROOM) return w.name; } }
  return null; }

 // Paluby, ze kterých může vést žebřík: postavené paluby base-layout a postavené plošiny na stromech.
 function parents(s, skipId) { const out = [], d = s.d2 || {};
  for (const x of BL.list) if (!x.key || d[x.key]) out.push({level: x.level, id: x.id, name: x.name, rect: x.rect, y: x.y, bl: true});
  for (const v of view(s)) if (v.id !== skipId) out.push({level: v.level, id: v.id, name: v.name, rect: v.rect, y: v.y, pinned: v.pinned, ladderTops: [v.ladder[1]]});
  return out; }
 // Kandidáti pro horní konec žebříku: napřed ve směru volných konektorů (úchyt na okraji u kmene), pak středy a čtvrtiny hran.
 function ladderCandidates(g) { const [l, b, r, f] = g.rect, out = [], t = Tr.tree(g.tree);
  const edgePt = (x, z, nx, nz) => ({top: [x - nx * .1, z - nz * .1], out: [nx, nz]});
  for (const id of g.free) { const c = Tr.connector(id); if (!c || c.tree !== g.tree) continue; const [vx, vz] = c.vec;
   let k = Infinity; if (vx > 1e-9) k = Math.min(k, (r - t.x) / vx); if (vx < -1e-9) k = Math.min(k, (l - t.x) / vx); if (vz > 1e-9) k = Math.min(k, (f - t.z) / vz); if (vz < -1e-9) k = Math.min(k, (b - t.z) / vz);
   const x = t.x + vx * k, z = t.z + vz * k, nx = Math.abs(x - r) < 1e-6 ? 1 : Math.abs(x - l) < 1e-6 ? -1 : 0, nz = nx ? 0 : Math.abs(z - f) < 1e-6 ? 1 : -1;
   const px = Math.max(l + .35, Math.min(r - .35, x)), pz = Math.max(b + .35, Math.min(f - .35, z)); out.push(edgePt(nx ? x : px, nx ? pz : z, nx, nz)); }
  for (const q of [.5, .25, .75]) { out.push(edgePt(l + (r - l) * q, f, 0, 1), edgePt(l + (r - l) * q, b, 0, -1), edgePt(r, b + (f - b) * q, 1, 0), edgePt(l, b + (f - b) * q, -1, 0)); }
  // Průlez: svislý žebřík zespodu skrz palubu (plošina nad jinou plošinou na stejném kmeni). Body po 0,5 m uvnitř, nejdřív blízko kmene.
  const hatch = [];
  for (let x = l + .45; x <= r - .45 + 1e-9; x += .25) for (let z = b + .45; z <= f - .45 + 1e-9; z += .25)
   if (!g.supports.some(p => Math.hypot(x - p.x, z - p.z) < p.r + .55)) hatch.push({top: [x, z], out: [0, 0], hatch: true, k: Math.min(...g.supports.map(p => Math.hypot(x - p.x, z - p.z)))});
  hatch.sort((p, q) => p.k - q.k); return out.concat(hatch); }
 function ladderFor(s, g, skipId) {
  const ps = parents(s, skipId);
  for (const c of ladderCandidates(g)) { const top = c.top, foot = [top[0] + c.out[0] * FOOT, top[1] + c.out[1] * FOOT];
   // horní konec nesmí stát v díře kmene
   if (!c.hatch && g.pinned.some(p => hit(box(top, [.5, .5]), box(p.at, p.size)))) continue;
   for (const P of ps) { const dy = g.y - P.y; if (dy < DY_MIN || dy > DY_MAX || !inRect(foot[0], foot[1], P.rect, .35)) continue;
    const lb = c.hatch ? HATCH_BOX : LADDER_BOX, mine = box(foot, [lb, lb]); let busy = false;
    if (P.bl) { for (const p of (C?.pinnedView ? C.pinnedView(s, P.id) : [])) if (!(p.until && s.d2[p.until]) && hit(mine, box(p.at, p.size))) busy = true;
     for (const it of (C?.furnitureView ? C.furnitureView(s, P.id) : [])) for (const q of it.aabbs || [it.aabb]) if (q && hit(mine, q)) busy = true; }
    else { for (const p of P.pinned || []) if (hit(mine, box(p.at, p.size))) busy = true; for (const t of P.ladderTops || []) if (hit(mine, box([t[0], t[2]], [LADDER_BOX, LADDER_BOX]))) busy = true; }
    if (busy) continue;
    return {parent: P.level, parentName: P.name, hatch: !!c.hatch, ladder: [[+foot[0].toFixed(3), P.y, +foot[1].toFixed(3)], [+top[0].toFixed(3), g.y, +top[1].toFixed(3)]]}; } }
  return null; }

 const lack = (inv, cost) => KEYS.filter(k => (cost[k] | 0) > ((inv?.[k] | 0))).map(k => word(k, (cost[k] | 0) - ((inv?.[k] | 0))));
 const onDeck = (s, l) => s.level === l || s.upperClimb?.wing === l;
 function check(s, cmd) {
  if (!open(s)) return {ok: false, reason: `Plošiny na stromech jdou stavět od ${UNLOCK_DAY}. dne.`};
  if (!cmd || typeof cmd !== 'object') return {ok: false, reason: 'Neznámý příkaz.'};
  if (cmd.op === 'build') {
   const list = raw(s); if (view(s).length >= MAX || list.length >= MAX) return {ok: false, reason: `Plošin na stromech může být nejvýš ${MAX}.`};
   const g = Tr.place({tree: cmd.tree, y: cmd.y, mode: cmd.mode, w: cmd.w, d: cmd.d, side: cmd.side}, {decks: others(s)}); if (!g.ok) return g;
   const fail = reason => ({...g, ok: false, reason});
   const ww = crossesWalkway(s, g.rect, g.y); if (ww) return fail(`Plošina by překážela – vede tudy ${ww}.`);
   const lad = ladderFor(s, g); if (!lad) return fail('Není odkud vést žebřík: pod okrajem plošiny musí být volné místo na jiné plošině o 1,2 až 3,4 m níž.');
   const miss = lack(s.inv, g.cost); const base = {...g, ...lad};
   if (miss.length) return {...base, ok: false, reason: `Chybí ${miss.join(', ')}.`, missing: miss};
   return {...base, ok: true};
  }
  if (cmd.op === 'remove') { const rec = raw(s).find(r => r && r.id === cmd.id); if (!rec) return {ok: false, reason: 'Taková plošina nestojí.'};
   if (onDeck(s, rec.level)) return {ok: false, reason: 'Nejdřív slez z plošiny a žebříku.'};
   if (raw(s).some(r => r && r.parent === rec.level)) return {ok: false, reason: 'Z této plošiny vede žebřík na další plošinu – rozeber nejdřív tu.'};
   const refund = {prkna: Math.floor((rec.cost.prkna | 0) / 2), klady: rec.cost.klady | 0, hrebiky: 0};
   return {ok: true, id: rec.id, refund, text: `Vrátí se ${word('prkna', refund.prkna)} a ${word('klady', refund.klady)}, hřebíky se ohnou.`}; }
  return {ok: false, reason: 'Neznámý příkaz.'};
 }
 function apply(s, cmd) {
  const r = check(s, cmd); if (!r.ok) return r; const d = s.d2;
  if (cmd.op === 'build') {
   const used = new Set(raw(s).map(x => x && x.level)); let level = LEVEL_BASE; while (used.has(level)) level++;
   for (const k of KEYS) s.inv[k] = (s.inv[k] | 0) - (r.cost[k] | 0);
   d.treeDeckSerial = (Number.isSafeInteger(d.treeDeckSerial) && d.treeDeckSerial > 0 ? d.treeDeckSerial : 0) + 1;
   const rec = {id: `p${d.treeDeckSerial}`, tree: r.tree, y: r.y, mode: r.mode, side: r.side, w: r.w, d: r.d, level, parent: r.parent, ladder: r.ladder.map(v => v.slice()), cost: {...r.cost}, ...(r.hatch ? {hatch: true} : {})};
   d.treeDecks = [...raw(s), rec]; return {...r, id: rec.id, level}; }
  if (cmd.op === 'remove') { d.treeDecks = raw(s).filter(x => x && x.id !== cmd.id); for (const k of KEYS) s.inv[k] = (s.inv[k] | 0) + (r.refund[k] | 0); return r; }
  return r;
 }
 // Chůze po plošině: držet se uvnitř obdélníku a mimo kmeny, které plošinou procházejí (kroky po 8 cm, kmen tlačí ven).
 function walk(v, x, z, dx, dz) { const [l, b, r, f] = v.rect, cl = (n, a, c) => Math.max(a, Math.min(c, n));
  const tx = cl(x + dx, l + EDGE, r - EDGE), tz = cl(z + dz, b + EDGE, f - EDGE), n = Math.max(1, Math.ceil(Math.hypot(tx - x, tz - z) / .08)), sx = (tx - x) / n, sz = (tz - z) / n;
  for (let i = 0; i < n; i++) { let px = x + sx, pz = z + sz;
   for (const p of v.supports) { const R = p.r + WALK_PAD; let ax = px - p.x, az = pz - p.z, len = Math.hypot(ax, az);
    if (len < R) { if (len < 1e-9) { ax = x - p.x; az = z - p.z; len = Math.hypot(ax, az); if (!len) { ax = 1; az = 0; len = 1; } } px = p.x + ax / len * R; pz = p.z + az / len * R; } }
   x = cl(px, l + EDGE, r - EDGE); z = cl(pz, b + EDGE, f - EDGE); }
  return [x, z]; }
 // Platná poloha hráče, je-li na patře plošiny na stromě (validace savu).
 function validPlayer(st) { if (!st || !isLevel(st.level)) return true; const v = byLevel(st, st.level); if (!v) return false;
  if (st.upperClimb) return true; return [st.x, st.y, st.z].every(fin) && Math.abs(st.y - v.y) <= .35 && inRect(st.x, st.z, v.rect, -.31); }
 const validRec = r => r && typeof r === 'object' && typeof r.id === 'string' && /^p\d+$/.test(r.id) && Tr.tree(r.tree) && fin(r.y) && Tr.MODES.includes(r.mode) && Number.isInteger(r.side) &&
  fin(r.w) && fin(r.d) && isLevel(r.level) && Number.isInteger(r.parent) && Array.isArray(r.ladder) && r.ladder.length === 2 && r.ladder.every(p3) &&
  r.cost && typeof r.cost === 'object' && KEYS.every(k => Number.isSafeInteger(r.cost[k] ?? 0) && (r.cost[k] ?? 0) >= 0);
 // Migrace načteného savu: neplatné/duplicitní záznamy pryč (platný záznam, který už nejde postavit, vrátí materiál jednou),
 // plošina bez rodiče pryč (od listů), hráč na zmizelé plošině → na dílnu k žebříku.
 function migrate(s) { const d = s?.d2; if (!d) return; if (d.treeDecks === undefined) return;
  const src = Array.isArray(d.treeDecks) ? d.treeDecks : [], keep = [], ids = new Set(), levels = new Set();
  const refund = r => { for (const k of KEYS) s.inv && (s.inv[k] = (s.inv[k] | 0) + (k === 'prkna' ? Math.floor((r.cost[k] | 0) / 2) : k === 'klady' ? (r.cost[k] | 0) : 0)); };
  for (const r of src) { if (!validRec(r) || ids.has(r.id) || levels.has(r.level) || keep.length >= MAX) continue; if (!geom(r)) { refund(r); continue; }
   ids.add(r.id); levels.add(r.level); keep.push({...r, ladder: r.ladder.map(v => v.slice()), cost: {...r.cost}}); }
  // rodič musí existovat (paluba base-layout nebo zachovaná plošina na stromě); opakuj, dokud se něco odebírá
  for (let changed = true; changed;) { changed = false; const lv = new Set(keep.map(r => r.level));
   for (let i = keep.length - 1; i >= 0; i--) { const p = keep[i].parent; if (!(BL.byLevel[p] || lv.has(p))) { refund(keep[i]); keep.splice(i, 1); changed = true; } } }
  d.treeDecks = keep; const top = keep.reduce((m, r) => Math.max(m, +r.id.slice(1)), 0); if (!(Number.isSafeInteger(d.treeDeckSerial) && d.treeDeckSerial >= top)) d.treeDeckSerial = top;
  if (isLevel(s.level) && !keep.some(r => r.level === s.level) || (s.upperClimb && isLevel(s.upperClimb.wing) && !keep.some(r => r.level === s.upperClimb.wing))) {
   const w = BL.decks.workshop; s.upperClimb = null; s.level = w.level; [s.x, s.y, s.z] = w.ladder[1].slice(); } }
 const api = {LEVEL_BASE, MAX, UNLOCK_DAY, DY_MIN, DY_MAX, NOTE, POLICY, isLevel, view, byLevel, levelAt, check, apply, walk, validPlayer, migrate, word};
 if (isNode) module.exports = api; else window.TreeDecks = api;
})();
