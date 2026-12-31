'use strict';
// Stromy jako objekty: každý kmen má patra (výšky, kde se dá stavět) a v každém patře 8 konektorů po obvodu kmene.
// Na konektory se napojují plošiny (a později trámy, lávky a kabely). Čistá pravidla bez scény; v Node přes require.
//
// Souřadnice jako base-layout: x,z ve světě, y = výška paluby. Směry konektorů jsou ve SVĚTOVÝCH osách (0 = +x, 2 = +z, po 45°),
// stejně jako obdélníky plošin [l,b,r,f]. Kamera je otočená (0,786/0,618) – převod „roh vlevo nahoře“ apod. je věc UI, ne těchto pravidel.
//
// Patra: společná mřížka GRID (stejné výšky na všech stromech → vodorovná podlaha mezi dvěma stromy jde automaticky),
// plus výšky už postavených palub z base-layout (legacy). Mřížkové patro blíž než MERGE k paluně se nahradí výškou paluby,
// takže staré savy ani souřadnice se nemění.
//
// Založení plošiny (place): strom + patro + režim, kde kmen prochází plošinou:
//   'center' – kmen uprostřed; 'edge' – kmen ve středu jedné hrany (side = směr, kam plošina roste: 0/2/4/6);
//   'corner' – kmen v rohu (side = diagonála 1/3/5/7). Díra pro kmen leží celá uvnitř paluby (odsazení r + HOLE).
// Opora: každý kmen, který plošinou prochází (musí mít v té výšce patro). Vyložení = nejdelší vzdálenost rohu paluby od nejbližší opory.
//   ≤ REACH: bez vzpěr; ≤ REACH_BRACED: šikmé vzpěry ke kmeni (klády navíc); víc: plošina potřebuje další strom.
// Žádný výpočet nosnosti – jen srozumitelné meze vyložení.
(() => {
 const isNode = typeof module !== 'undefined';
 const BL = isNode ? require('./base-layout.js') : window.BaseLayout, TR = isNode ? require('./tree-registry.js') : window.TreeRegistry;
 const GRID = [3.2, 5.0, 6.8, 8.6], MERGE = .5, LAYER_TOL = .3, DIRS = 8, CLAMP = .08, HOLE = .15;
 const CELL = BL.cellSize, MIN_SIDE = 1.5, MAX_SIDE = 6, REACH = 2.2, REACH_BRACED = 3.5, HEADROOM = 1.75, EDGE_OUT = .35, CLEAR = .1;
 const MODES = ['center', 'edge', 'corner'];
 const MODE_NAME = {center: 'kmen uprostřed', edge: 'kmen na hraně', corner: 'kmen v rohu'};
 const r3 = v => Math.round(v * 1000) / 1000, cm = y => Math.round(y * 100);
 const dirVec = i => [r3(Math.cos(i * Math.PI / 4)), r3(Math.sin(i * Math.PI / 4))];

 // Seznam stromů: hlavní smrk (kmen dílny) + pevné smrky z tree-registry (mezi nimi i západní, daleký a pěstební).
 // Poloměr je pravidlový (kolize/díra/konektor), ne přesný tvar modelu: hlavní 0,6 jako kotvy trámů, ostatní 0,4 jako base-layout trunkR.
 const main = BL.decks.workshop.tree;
 const raw = [{id: 'main', name: 'Hlavní smrk', x: main[0], z: main[1], r: .6},
  ...TR.fixed().map((t, i) => ({id: t.id, name: `Smrk na mýtině ${i + 1}`, x: t.x, z: t.z, r: .4}))];
 const NAMES = {}; // jména podle palub, které na stromě stojí
 for (const d of BL.list) for (const t of raw) if (d.tree && Math.hypot(d.tree[0] - t.x, d.tree[1] - t.z) < .05 && !NAMES[t.id] && t.id !== 'main')
  NAMES[t.id] = {west: 'Západní smrk', far: 'Daleký smrk', garden: 'Pěstební smrk'}[d.id] || t.name;
 function layersFor(t) {
  const legacy = BL.list.filter(d => d.tree && Math.hypot(d.tree[0] - t.x, d.tree[1] - t.z) < .05).map(d => ({y: d.y, deck: d.id}));
  const out = legacy.map(l => ({y: l.y, deck: l.deck, legacy: true}));
  for (const y of GRID) if (!out.some(l => Math.abs(l.y - y) < MERGE)) out.push({y, deck: null, legacy: false});
  // dvě legacy paluby v různé výšce na jednom kmeni jsou různá patra (hlavní smrk: dílna, Marta, moje plošina)
  return out.sort((a, b) => a.y - b.y).map((l, i) => ({...l, index: i, id: `${t.id}@${cm(l.y)}`}));
 }
 const TREES = raw.map(t => ({...t, name: NAMES[t.id] || t.name, layers: layersFor(t)}));
 const byId = Object.fromEntries(TREES.map(t => [t.id, t]));
 let generation=-1;
 function sync(){if(generation===TR.version())return;generation=TR.version();TREES.splice(raw.length);for(const id of Object.keys(byId))if(id.startsWith('forest:'))delete byId[id];
  for(const [i,t] of TR.generated().entries()){const v={id:t.id,name:`Smrk v lese ${i+1}`,x:t.x,z:t.z,r:t.r};v.layers=layersFor(v);TREES.push(v);byId[v.id]=v;}}
 const tree = id => {sync();return Object.hasOwn(byId, id) ? byId[id] : null;};
 const list = () => {sync();return TREES;};
 const gridLayer = (t, y) => { if (typeof t === 'string') t = tree(t); const g = t && GRID.find(g => Math.abs(g - y) <= LAYER_TOL); return g == null ? null : {y: g, deck: null, legacy: false, id: `${t.id}@${cm(g)}`}; };
 const layerAt = (t, y) => { if (typeof t === 'string') t = tree(t); return t ? t.layers.find(l => Math.abs(l.y - y) <= LAYER_TOL) || null : null; };
 const DIR_NAMES = ['východ (+x)', 'jihovýchod', 'jih (+z)', 'jihozápad', 'západ (−x)', 'severozápad', 'sever (−z)', 'severovýchod'];
 function connectors(t, layer) {
  if (typeof t === 'string') t = tree(t); if (!t) return [];
  const ls = layer == null ? t.layers : [typeof layer === 'number' ? layerAt(t, layer) : layer].filter(Boolean);
  const out = [];
  for (const l of ls) for (let i = 0; i < DIRS; i++) { const [dx, dz] = dirVec(i), k = t.r + CLAMP;
   out.push({id: `${l.id}/${i}`, tree: t.id, layer: l.id, y: l.y, dir: i, vec: [dx, dz], label: `${t.name}, ${l.y.toFixed(2).replace('.', ',')} m, ${DIR_NAMES[i]}`,
    pos: [r3(t.x + dx * k), l.y, r3(t.z + dz * k)]}); }
  return out;
 }
 function connector(id) {
  const m = /^(.+)@(\d+)\/(\d)$/.exec(String(id || '')); if (!m) return null; const t = tree(m[1]); if (!t) return null;
  return connectors(t).find(c => c.id === id) || null;
 }
 // Kmen (kružnice) vůči obdélníku: 'inside' = celá díra uvnitř s okrajem, 'outside' = celý venku s odstupem, jinak 'cut' (kmen by ležel na hraně).
 function trunkVsRect(t, rect, margin) {
  const [l, b, r, f] = rect;
  if (t.x - t.r - margin >= l - 1e-9 && t.x + t.r + margin <= r + 1e-9 && t.z - t.r - margin >= b - 1e-9 && t.z + t.r + margin <= f + 1e-9) return 'inside';
  const dx = Math.max(l - t.x, 0, t.x - r), dz = Math.max(b - t.z, 0, t.z - f);
  return Math.hypot(dx, dz) >= t.r + CLEAR - 1e-9 ? 'outside' : 'cut';
 }
 // Vzdálenost od osy kmene po směru v k okraji obdélníku (kmen je uvnitř).
 function exitDist(p, v, rect) { let t = Infinity; const [l, b, r, f] = rect;
  if (v[0] > 1e-9) t = Math.min(t, (r - p.x) / v[0]); if (v[0] < -1e-9) t = Math.min(t, (l - p.x) / v[0]);
  if (v[1] > 1e-9) t = Math.min(t, (f - p.z) / v[1]); if (v[1] < -1e-9) t = Math.min(t, (b - p.z) / v[1]); return t; }
 const snap = v => Math.round(v / CELL) * CELL;
 // Obdélník z režimu: osa kmene je ve středu / ve středu hrany / v rohu „vnitřního“ obdélníku odsazeného o r + HOLE.
 function rectFor(t, mode, w, d, side) {
  const inset = t.r + HOLE;
  if (mode === 'center') return [t.x - w / 2, t.z - d / 2, t.x + w / 2, t.z + d / 2];
  if (mode === 'edge') { // plošina roste směrem side od kmene; kmen je uprostřed protější hrany
   const [sx, sz] = dirVec(side);
   if (sx) { const x0 = sx > 0 ? t.x - inset : t.x + inset - w; return [x0, t.z - d / 2, x0 + w, t.z + d / 2]; }
   const z0 = sz > 0 ? t.z - inset : t.z + inset - d; return [t.x - w / 2, z0, t.x + w / 2, z0 + d];
  }
  const sx = Math.sign(dirVec(side)[0]), sz = Math.sign(dirVec(side)[1]);
  const x0 = sx > 0 ? t.x - inset : t.x + inset - w, z0 = sz > 0 ? t.z - inset : t.z + inset - d;
  return [x0, z0, x0 + w, z0 + d];
 }
 const overlap = (p, q) => p[0] < q[2] - 1e-9 && p[2] > q[0] + 1e-9 && p[1] < q[3] - 1e-9 && p[3] > q[1] + 1e-9;
 // Stávající paluby jako překážky: base-layout (jen postavené, když je předán stav) + vlastní (extra: [{id, rect, y}]).
// noLegacy: jen předané plošiny (nový svět z platforms.js, bez pevných palub base-layout).
 function existingDecks(s, extra, noLegacy) {
  const out = [];
  if (!noLegacy) for (const d of BL.list) if (!s || !d.key || (s.d2 && s.d2[d.key] && !(d.level===2&&s.d2.martaHome))) out.push({id: d.id, name: d.name, rect: d.rect, y: d.y});
  for (const d of extra || []) if (d && Array.isArray(d.rect) && Number.isFinite(d.y)) out.push({id: d.id, name: d.name || d.id, rect: d.rect, y: d.y});
  return out;
 }
 const fail = (reason, extra = {}) => ({ok: false, reason, ...extra});
 // Náhled založení plošiny. q = {tree, y, mode, w, d, side}; opts = {state, decks: další vlastní plošiny}. Nic nemění.
 function place(q, opts = {}) {
  const t = tree(q && q.tree); if (!t) return fail('Neznámý strom.');
  if (!MODES.includes(q.mode)) return fail('Vyber, kudy kmen prochází plošinou: uprostřed, na hraně, nebo v rohu.');
  // gridOnly: jen společná patra lesa (GRID), bez výšek starých palub base-layout – nový svět platforms.js.
  const layerOf = (o, y) => opts.gridOnly ? gridLayer(o, y) : layerAt(o, y);
  const layer = layerOf(t, +q.y); if (!layer) return fail(`${t.name} nemá v této výšce patro (patra: ${(opts.gridOnly ? GRID : t.layers.map(l => l.y)).map(y => y.toFixed(2).replace('.', ',')).join(', ')} m).`);
  const w = +q.w, d = +q.d;
  if (!Number.isFinite(w) || !Number.isFinite(d) || Math.abs(snap(w) - w) > 1e-9 || Math.abs(snap(d) - d) > 1e-9) return fail(`Rozměry jdou po ${String(CELL).replace('.', ',')} m.`);
  if (w < MIN_SIDE || d < MIN_SIDE) return fail(`Plošina musí mít aspoň ${String(MIN_SIDE).replace('.', ',')} × ${String(MIN_SIDE).replace('.', ',')} m.`);
  if (w > MAX_SIDE || d > MAX_SIDE) return fail(`Strana plošiny je nejvýš ${MAX_SIDE} m.`);
  let side = q.side | 0;
  if (q.mode === 'edge' && side % 2) return fail('Kmen na hraně: plošina roste rovně od kmene (východ, jih, západ, nebo sever).');
  if (q.mode === 'corner' && !(side % 2)) return fail('Kmen v rohu: plošina roste šikmo od kmene (jihovýchod, jihozápad, severozápad, nebo severovýchod).');
  if (q.mode === 'center') side = 0;
  const inset = t.r + HOLE;
  if (q.mode !== 'center' && (Math.min(w, d) < 2 * inset + .5)) return fail('Plošina je pro díru kmene u kraje příliš úzká.');
  if (q.mode === 'center' && Math.min(w, d) < 2 * inset + .8) return fail('Kolem kmene uprostřed musí zůstat aspoň 40 cm paluby na každé straně.');
  const rect = rectFor(t, q.mode, w, d, side).map(r3), y = layer.y;
  // Přestavba mění konkrétní hranu, nikoli pozici kmene ani protější hranu.
  if(opts.origin!==undefined){
   if(!Array.isArray(opts.origin)||opts.origin.length!==2||!opts.origin.every(Number.isFinite))return fail('Neplatný počátek plošiny.');
   const [x,z]=opts.origin;rect.splice(0,4,r3(x),r3(z),r3(x+w),r3(z+d));
   if(trunkVsRect(t,rect,HOLE-.002)!=='inside')return fail('Nosný kmen musí zůstat uvnitř plošiny.',{rect,y});
  }
  // Kmeny: každý, kterým plošina prochází, je opora a musí mít v té výšce patro; kmen nesmí ležet na hraně paluby.
  const supports = [];
  for (const o of list()) { const rel = trunkVsRect(o, rect, o === t ? HOLE - 2e-3 : HOLE);
   if (rel === 'cut') return fail(`${o.name} by procházel hranou plošiny – posuň nebo zmenši plošinu.`, {rect, y});
   if (rel === 'inside') { const ol = layerOf(o, y); if (!ol) return fail(`${o.name} prochází plošinou, ale v této výšce nemá patro.`, {rect, y}); supports.push({tree: o.id, layer: ol.id, x: o.x, z: o.z, r: o.r}); } }
  // Další paluby: ve svislém dosahu HEADROOM se obdélníky nesmí překrývat (nad sebou musí zůstat průchozí výška).
  for (const e of existingDecks(opts.state, opts.decks, opts.noLegacy)) if ((!opts.skipDeck || e.id !== opts.skipDeck) && Math.abs(e.y - y) < HEADROOM && overlap(rect, e.rect)) return fail(`Překážela by plošina „${e.name}“ (${Math.abs(e.y - y) < LAYER_TOL ? 've stejné výšce' : 'nad ní by nebyla průchozí výška'}).`, {rect, y});
  // Vyložení: nejvzdálenější roh od nejbližší opory (od osy kmene).
  const corners = [[rect[0], rect[1]], [rect[2], rect[1]], [rect[0], rect[3]], [rect[2], rect[3]]];
  const reach = r3(Math.max(...corners.map(([x, z]) => Math.min(...supports.map(p => Math.hypot(x - p.x, z - p.z))))));
  if (reach > REACH_BRACED + 1e-9) return fail(`Vyložení ${reach.toFixed(1).replace('.', ',')} m je moc: s jedním kmenem nejvýš ${String(REACH_BRACED).replace('.', ',')} m. Zmenši plošinu nebo ji opři o další strom.`, {rect, y, reach});
  // Vzpěry: jedna na každý roh za hranicí REACH (od nejbližšího kmene šikmo dolů pod roh).
  const braces = reach > REACH + 1e-9 ? corners.filter(([x, z]) => Math.min(...supports.map(p => Math.hypot(x - p.x, z - p.z))) > REACH + 1e-9).map(([x, z]) => {
   const p = supports.reduce((a, b) => Math.hypot(x - a.x, z - a.z) <= Math.hypot(x - b.x, z - b.z) ? a : b); return {tree: p.tree, corner: [x, z]}; }) : [];
  // Konektor míří do těla paluby → nese nosník paluby (used). Míří-li k blízkému okraji (díra u kraje: hrana/roh), zůstává volný
  // jako úchyt na okraji plošiny pro lávku, žebřík, trám nebo kabel (free). U kmene uprostřed jsou tak obsazené všechny.
  const used = [], free = [];
  for (const p of supports) for (const c of connectors(p.tree, y)) (exitDist(p, c.vec, rect) <= p.r + HOLE + EDGE_OUT + 1e-9 ? free : used).push(c.id);
  const area = w * d, holes = supports.reduce((a, p) => a + Math.PI * (p.r + HOLE) ** 2, 0);
  // cena (2026-12-29 doladěno): ~0,6 prkna na m² paluby (dílna 3 × 3 m = 6 prken jako v prologu), kláda na trám + jedna na každou vzpěru, hřebíky hlavně do vzpěr
  const cost = {prkna: Math.max(2, Math.ceil((area - holes) * .6)), klady: 1 + braces.length, hrebiky: braces.length ? Math.ceil(braces.length / 2) : 1}; // hřebíky jsou vzácné (1 denně ze šrotu): vzpěry se hlavně vážou
  // Rezervy pro nábytek (stejný tvar jako base-layout pinned 'trunk'): čtverec kolem každé díry.
  const pinned = supports.map(p => ({id: p.tree === t.id ? 'trunk' : `trunk:${p.tree}`, at: [p.x, p.z], size: [r3(2 * (p.r + HOLE)), r3(2 * (p.r + HOLE))]}));
  return {ok: true, tree: t.id, layer: layer.id, mode: q.mode, side, w, d, y, rect, reach, braced: braces.length > 0, braces, supports, used, free, cost, pinned,
   text: `${MODE_NAME[q.mode]}, ${String(w).replace('.', ',')} × ${String(d).replace('.', ',')} m ve výšce ${y.toFixed(2).replace('.', ',')} m` + (braces.length ? `, ${braces.length} ${braces.length === 1 ? 'vzpěra' : braces.length < 5 ? 'vzpěry' : 'vzpěr'}` : '') + (supports.length > 1 ? `, opřená o ${supports.length} stromy` : '')};
 }
 // Konektory, na které se plošina napojuje (pro UI/scénu: kde přesně jsou úchyty) a volné konektory stromu v daném patře.
 function freeConnectors(treeId, y, placed) {
  const taken = new Set((placed || []).filter(p => p && p.ok !== false).flatMap(p => p.used || []));
  return connectors(treeId, y).filter(c => !taken.has(c.id));
 }
 // ---------- Pojmenované kotvy (dřív vlastní seznamy v beams.js a wires.js) ----------
 // Jediný zdroj kotev na kmenech. Polohy se počítají PŘESNĚ jako dřív (staré savy odkazují na tato id a délky trámů/kabelů
 // jsou v savech uložené), proto mají vlastní výšku a směr, ne nutně výšku patra. near = nejbližší konektor stromu, pokud kotva
 // leží v patře (±LAYER_TOL) – podklad pro pozdější převod na konektory; null = kotva mimo patra (např. pod dílnou).
 // use: 'beam' (trámy, svorka r + 0,08) | 'wire' (mezikotvy kabelů, r + 0,1, směr normalizovaný). need/and = příznaky s.d2.
 const D = BL.decks, mainAt = D.workshop.tree;
 const toward = (t, m) => { const dx = m[0] - t[0], dz = m[1] - t[1], n = Math.hypot(dx, dz) || 1; return [dx / n, dz / n]; };
 const treeAt = at => { const t = TREES.find(t => Math.hypot(t.x - at[0], t.z - at[1]) < .05); return t ? t.id : null; };
 const BEAM_DEFS = [{id: 'beam:main-low', name: 'Hlavní smrk – dole pod dílnou', at: mainAt, r: .6, dir: [-.8, .6], y: 2.3, need: null},
  {id: 'beam:main-high', name: 'Hlavní smrk – nahoře nad mou plošinou', at: mainAt, r: .6, dir: [-.8, .6], y: 8, need: null},
  {id: 'beam:west', name: 'Západní smrk', at: D.west.tree, r: .4, dir: toward(D.west.tree, mainAt), y: D.west.y + 1.8, need: D.west.key},
  {id: 'beam:far', name: 'Daleký smrk', at: D.far.tree, r: .4, dir: toward(D.far.tree, mainAt), y: D.far.y + 1.8, need: D.far.key},
  // Kotvy pro podlahový díl: obě ve stejné výšce (5,4 m, nad lávkami i palubami v chodné výšce), směřují k sobě, takže trám mezi nimi je vodorovný.
  {id: 'beam:west-up', name: 'Západní smrk – vysoko pro podlahu', at: D.west.tree, r: .4, dir: toward(D.west.tree, D.far.tree), y: 5.4, need: D.west.key, and: D.far.key},
  {id: 'beam:far-up', name: 'Daleký smrk – vysoko pro podlahu', at: D.far.tree, r: .4, dir: toward(D.far.tree, D.west.tree), y: 5.4, need: D.far.key, and: D.west.key},
  {id: 'beam:garden', name: 'Pěstební smrk', at: D.garden.tree, r: .4, dir: toward(D.garden.tree, mainAt), y: D.garden.y + 1.8, need: D.garden.key},
  ...TR.fixed().map((t, i) => ({id: `beam:${t.id}`, name: `Smrk na mýtině ${i + 1}`, at: [t.x, t.z], r: .4, dir: toward([t.x, t.z], mainAt), y: 4, need: null}))]
  .map(x => ({...x, use: 'beam', pos: [x.at[0] + x.dir[0] * (x.r + .08), x.y, x.at[1] + x.dir[1] * (x.r + .08)]}));
 // Mezikotvy kabelů: osa kmene z rezervy 'trunk' plošiny (base-layout pinned), výška podle paluby.
 const WIRE_DEFS = [{id: 'anchor:main', name: 'Hlavní smrk (pod dílnou)', deck: 'workshop', r: .6, dir: [.55, .83], y: () => 1.9},
  {id: 'anchor:west', name: 'Západní smrk', deck: 'west', r: .4, dir: [.9, -.4], y: d => d.y + 1}, {id: 'anchor:far', name: 'Daleký smrk', deck: 'far', r: .4, dir: [.9, .4], y: d => d.y + 1}]
  .map(A => { const dk = D[A.deck], tr = dk.pinned.find(p => p.id === 'trunk'), k = A.r + .1, n = Math.hypot(...A.dir);
   return {id: A.id, name: A.name, use: 'wire', deck: A.deck, at: [...tr.at], r: A.r, dir: A.dir, y: A.y(dk), need: dk.key || null,
    pos: [tr.at[0] + A.dir[0] / n * k, A.y(dk), tr.at[1] + A.dir[1] / n * k]}; });
 const ANCHORS = [...BEAM_DEFS, ...WIRE_DEFS].map(x => { const id = treeAt(x.at), t = id && byId[id], l = t && layerAt(t, x.y);
  let near = null; if (l) { const a = Math.atan2(x.dir[1], x.dir[0]); near = `${l.id}/${((Math.round(a / (Math.PI / 4)) % DIRS) + DIRS) % DIRS}`; }
  return Object.freeze({...x, tree: id, near}); });
 const anchorById = Object.fromEntries(ANCHORS.map(x => [x.id, x]));
 // Kotvy pro daný účel; se stavem jen ty, které jsou k dispozici (need/and splněno). Vrací nové pole kopií (volající je smí upravit).
 function anchors(use, s) { const d = s && s.d2;
  return ANCHORS.filter(x => (!use || x.use === use) && (!s || ((!x.need || (d && d[x.need])) && (!x.and || (d && d[x.and]))))).map(x => ({...x, at: [...x.at], dir: [...x.dir], pos: [...x.pos]})); }
 const anchor = id => Object.hasOwn(anchorById, id) ? anchorById[id] : null;
 const api = {GRID, MERGE, LAYER_TOL, DIRS, CLAMP, HOLE, MIN_SIDE, MAX_SIDE, REACH, REACH_BRACED, HEADROOM, EDGE_OUT, MODES, MODE_NAME, DIR_NAMES,
  list, tree, layerAt, gridLayer, connectors, connector, anchors, anchor, place, freeConnectors, rectFor, trunkVsRect};
 if (isNode) module.exports = api; else window.Trees = api;
})();
