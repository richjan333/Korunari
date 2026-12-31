'use strict';
// Jednotná plošina (přestavba, etapa 1): KAŽDÁ plošina – včetně dílny, která na začátku hry už stojí – je instance stejného
// záznamu se stejnými pravidly: strom + patro (trees.js) + režim kmene + rozměr, jedno spojení (žebřík nebo lávka),
// mřížka po CELL, nábytek, objednávky a střecha. Čistá pravidla bez scény a DOM; v Node přes require, v prohlížeči window.Platforms.
//
// Svět (nový formát savu, staré savy se nepřevádějí): s.world = {v, platforms:[záznam], items:[kus], stock:{typ:n}, orders:[], serial}
//   záznam plošiny: {id:'pl1', n:1, name, tree, y, mode, side, w, d, origin?:[x,z], link:{from:'ground'|id, kind:'ladder'|'bridge', at?:[x,z]},
//                    state:'planned'|'built', roof:false}
//   kus nábytku:    {id:'i1', type, pl:'pl1', col, row, rot, store?:{surovina:n}}
//   objednávka:     {id:'o1', type, pl, col, row, rot}  – jen rezervuje místo; výrobu a instalaci řídí hra (etapa 4).
// Patro postavy (level) = n plošiny (stabilní číslo), 0 = země. Souřadnice jako trees.js: x,z ve světě, y výška paluby,
// rect [l,b,r,f]; buňka (col,row) leží od rect[0] po ose x a od rect[1] po ose z.
(() => {
 const isNode = typeof module !== 'undefined';
 const Tr = isNode ? require('./trees.js') : window.Trees;
 const CELL = .5, V = 1;
 const LADDER_GROUND_MAX = 3.6;  // žebřík ze země jen do prvního patra
 const CLIMB_MAX = 2.2;          // žebřík mezi plošinami: nejvýš o tolik výš/níž
 const LADDER_OUT = .6;          // pata žebříku stojí tolik před hranou horní plošiny
 const BRIDGE_DY = .35, BRIDGE_MIN = .3, BRIDGE_MAX = 6;
 const ROOF_H = 2.12, ROOF_COST = {klady: 2, prkna: 2, plachty: 1};
 const TRUNK_CLEAR = .15;        // lávka a žebřík nesmí jít blíž ke kmeni (od kůry)
 const r3 = v => Math.round(v * 1000) / 1000, comma = v => String(v).replace('.', ',');
 const fail = (reason, extra = {}) => ({ok: false, reason, ...extra});

 // ---------- katalog: všechno vybavení plošin je nábytek (i ohniště, kozlík a postele) ----------
 // cells [w,d] v buňkách při rot 0; shape = jen některé buňky rámečku; hugsTrunk = kmen musí stát uvnitř rámečku kusu;
 // requires = příznak hry (s.flags), bez kterého kus nejde postavit; sleeps = lůžka; store = do kusu jde uložit.
 const catalog = {
  fire: {name: 'Ohniště', cost: {srot: 3}, cells: [2, 2], requires: 'stones', effect: 'fire'},
  saw: {name: 'Kozlík s pilou', cost: {klady: 1}, cells: [2, 1], effect: 'workbench'},
  cauldron: {name: 'Kotlík', cost: {}, cells: [1, 1], discovery: true, effect: 'cooking'},
  chair: {name: 'Židle', cost: {prkna: 2}, cells: [1, 1], effect: 'rest'},
  table: {name: 'Stůl', cost: {prkna: 3}, cells: [2, 2], effect: 'meal'},
  shelf: {name: 'Regál', cost: {prkna: 2}, cells: [2, 1], effect: 'storage', store: true},
  torch: {name: 'Louč', cost: {prkna: 1, klady: 1}, cells: [1, 1], effect: 'light'},
  cot: {name: 'Postel', cost: {prkna: 3}, cells: [1, 2], effect: 'sleep', sleeps: 1},
  bed: {name: 'Palanda', cost: {prkna: 5}, cells: [1, 3], effect: 'sleep', sleeps: 2},
  arcbench: {name: 'Lavice kolem kmene', cost: {prkna: 4}, cells: [3, 3], shape: [[2, 0], [2, 1], [2, 2], [0, 2], [1, 2]], hugsTrunk: true, effect: 'rest'},
  planter: {name: 'Záhonek', cost: {prkna: 2}, cells: [2, 1], effect: 'crop'},
  // osobní postele (dostaneš je do skladu: Martinu s jejím příchodem, svou s postelemi); kde stojí Martina, tam má Marta domov
  barrel: {name: 'Sud na dešťovou vodu', cost: {}, cells: [1, 1], effect: 'water', discovery: true},
  martaCot: {name: 'Martina postel', cost: {}, cells: [1, 2], effect: 'sleep', sleeps: 1, discovery: true, owner: 'marta'},
  playerCot: {name: 'Tvoje postel', cost: {}, cells: [1, 2], effect: 'sleep', sleeps: 1, discovery: true, owner: 'player'},
  lamp: {name: 'Elektrická lampa', cost: {prkna: 1, hrebiky: 2}, cells: [1, 1], effect: 'light', requires: 'wheel'},
  solar: {name: 'Solární panel', cost: {prkna: 1, srot: 1, soucastky: 2}, cells: [2, 1], effect: 'power', requires: 'wheel'},
  turbine: {name: 'Větrná turbína', cost: {prkna: 2, srot: 2, hrebiky: 3, soucastky: 3}, cells: [1, 1], effect: 'power', requires: 'wheel'},
  battery: {name: 'Baterie', cost: {prkna: 1, hrebiky: 2, soucastky: 2}, cells: [1, 1], effect: 'power', requires: 'wheel'}
 };
 for (const [type, name, price] of [['crate', 'Dřevěná bedýnka', 2], ['stool', 'Nízká stolička', 2], ['rack', 'Věšák na oblečení', 2], ['boxseat', 'Truhla na sezení', 3],
  ['footrest', 'Podnožka', 1], ['frame', 'Dřevěný rámeček', 1], ['birdbox', 'Ptačí budka', 2], ['book', 'Nalezená knížka', 0], ['lantern', 'Stará lucerna', 0], ['blanket', 'Nalezená deka', 0]])
  catalog[type] = {name, cost: price ? {prkna: price} : {}, cells: [1, 1], effect: 'home', ...(price ? {} : {discovery: true})};
 for (const [type, c] of Object.entries(catalog)) { c.type = type; Object.freeze(c); }
 const known = type => Object.hasOwn(catalog, type);
 const dims = (type, rot) => { const [w, d] = catalog[type].cells; return catalog[type].shape || !(rot % 2) ? [w, d] : [d, w]; };
 // Buňky kusu relativně k (col,row). Tvarované kusy se otáčejí kolem středu rámečku: (x,z) → (−z,x).
 function shapeOf(type, rot) {
  const c = catalog[type], [w, d] = c.cells;
  if (!c.shape) { const [a, b] = dims(type, rot), out = []; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) out.push([i, j]); return out; }
  return c.shape.map(([i, j]) => { let x = i - (w - 1) / 2, z = j - (d - 1) / 2; for (let k = 0; k < (rot | 0) % 4; k++) [x, z] = [-z, x];
   return [Math.round(x + (w - 1) / 2), Math.round(z + (d - 1) / 2)]; });
 }
 const cellsOf = it => shapeOf(it.type, it.rot).map(([i, j]) => [it.col + i, it.row + j]);

 // ---------- svět ----------
 const DILNA = {name: 'Dílna', tree: 'main', y: 3.2, mode: 'corner', side: 1, w: 3, d: 3, link: {from: 'ground', kind: 'ladder'}};
 function fresh() {
  const w = {v: V, platforms: [], items: [], stock: {}, orders: [], serial: {pl: 0, it: 0, or: 0}, rev: 0};
  const r = found({world: w, inv: {}}, {...DILNA, built: true, free: true});
  if (!r.ok) throw Error('Dílna nejde založit: ' + r.reason);
  return w;
 }
 const world = s => s && s.world;
 const touch = w => { w.rev = (w.rev | 0) + 1; };

 // ---------- geometrie a instance ----------
 const geomCache = new Map();
 function geom(rec, others = []) {
  const key = [rec.tree, rec.y, rec.mode, rec.side | 0, rec.w, rec.d, rec.origin ? rec.origin.join(',') : '', Tr.list().length,
   others.map(o => o.id + ':' + o.rect.join(',') + ':' + o.y).join(';')].join('|');
  if (geomCache.has(key)) return geomCache.get(key);
  const g = Tr.place({tree: rec.tree, y: rec.y, mode: rec.mode, w: rec.w, d: rec.d, side: rec.side | 0},
   {noLegacy: true, gridOnly: true, decks: others.map(o => ({id: o.id, name: o.name, rect: o.rect, y: o.y})), ...(rec.origin ? {origin: rec.origin} : {})});
  if (geomCache.size > 500) geomCache.clear();
  geomCache.set(key, g); return g;
 }
 const cellBox = (v, col, row) => [v.rect[0] + col * CELL, v.rect[1] + row * CELL, v.rect[0] + (col + 1) * CELL, v.rect[1] + (row + 1) * CELL];
 const overlap = (p, q) => p[0] < q[2] - 1e-6 && p[2] > q[0] + 1e-6 && p[1] < q[3] - 1e-6 && p[3] > q[1] + 1e-6;
 // Obdélník bez děr (plošin nad ním): rozřez podle hran děr na mřížku, volné buňky sloučené po řádcích do co nejmenšího počtu obdélníků.
 // Každý kus nese, které strany jsou vnější (hrana plošiny → plachta smí přesahovat) a které vnitřní (sousedí s patrem nad → bez přesahu).
 function rectMinus(rect, holes) {
  const [l, b, r, f] = rect, hs = holes.map(h => [Math.max(l, h[0]), Math.max(b, h[1]), Math.min(r, h[2]), Math.min(f, h[3])]).filter(h => h[0] < h[2] - 1e-6 && h[1] < h[3] - 1e-6);
  if (!hs.length) return [{rect: [l, b, r, f], outer: [true, true, true, true]}];
  const uniq = a => [...new Set(a.map(x => +x.toFixed(4)))].sort((p, q) => p - q), xs = uniq([l, r, ...hs.flatMap(h => [h[0], h[2]])]), zs = uniq([b, f, ...hs.flatMap(h => [h[1], h[3]])]);
  const free = (i, j) => { const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2; return !hs.some(h => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3]); };
  const used = zs.slice(0, -1).map(() => xs.slice(0, -1).map(() => false)), out = [];
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) { if (used[j][i] || !free(i, j)) continue;
   let i2 = i; while (i2 + 1 < xs.length - 1 && !used[j][i2 + 1] && free(i2 + 1, j)) i2++;
   let j2 = j; while (j2 + 1 < zs.length - 1) { let ok = true; for (let k = i; k <= i2; k++) if (used[j2 + 1][k] || !free(k, j2 + 1)) { ok = false; break; } if (!ok) break; j2++; }
   for (let jj = j; jj <= j2; jj++) for (let k = i; k <= i2; k++) used[jj][k] = true;
   const q = [xs[i], zs[j], xs[i2 + 1], zs[j2 + 1]]; out.push({rect: q, outer: [Math.abs(q[0] - l) < 1e-4, Math.abs(q[1] - b) < 1e-4, Math.abs(q[2] - r) < 1e-4, Math.abs(q[3] - f) < 1e-4]}); }
  return out.filter(p => (p.rect[2] - p.rect[0]) > .05 && (p.rect[3] - p.rect[1]) > .05);
 }
 const inside = (rect, x, z, m = 0) => x >= rect[0] + m - 1e-9 && x <= rect[2] - m + 1e-9 && z >= rect[1] + m - 1e-9 && z <= rect[3] - m + 1e-9;
 const cellAt = (v, x, z) => { const col = Math.floor((x - v.rect[0]) / CELL + 1e-9), row = Math.floor((z - v.rect[1]) / CELL + 1e-9);
  return col >= 0 && row >= 0 && col < v.cols && row < v.rows ? [col, row] : null; };
 // Body na hranách (středy krajních buněk) s vnější normálou a buňkou uvnitř.
 function edgePoints(v) {
  const [l, b, r, f] = v.rect, out = [];
  for (let i = 0; i < v.cols; i++) { const x = l + (i + .5) * CELL; out.push({x, z: b, n: [0, -1], cell: [i, 0]}, {x, z: f, n: [0, 1], cell: [i, v.rows - 1]}); }
  for (let j = 0; j < v.rows; j++) { const z = b + (j + .5) * CELL; out.push({x: l, z, n: [-1, 0], cell: [0, j]}, {x: r, z, n: [1, 0], cell: [v.cols - 1, j]}); }
  return out.map(p => ({...p, x: r3(p.x), z: r3(p.z)}));
 }
 const trunkHit = (x, z, extra = TRUNK_CLEAR) => Tr.list().some(t => Math.hypot(t.x - x, t.z - z) < t.r + extra);
 const holeCell = (v, [col, row]) => v.trunks.some(t => overlap(cellBox(v, col, row), t.box));
 function segClear(a, b) { // úsečka lávky mimo kmeny
  const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
  return !Tr.list().some(t => { const k = Math.max(0, Math.min(1, ((t.x - a[0]) * dx + (t.z - a[1]) * dz) / L2));
   return Math.hypot(a[0] + dx * k - t.x, a[1] + dz * k - t.z) < t.r + TRUNK_CLEAR; });
 }
 // Základ instance (bez spojení): obdélník, mřížka, kmeny (díry jako rezervy).
 function shell(rec, g) {
  const v = {id: rec.id, n: rec.n, level: rec.n, name: rec.name, tree: rec.tree, y: g.y, mode: rec.mode, side: g.side, w: rec.w, d: rec.d, rect: g.rect,
   cols: Math.round(rec.w / CELL), rows: Math.round(rec.d / CELL), supports: g.supports, braces: g.braces, cost: g.cost, state: rec.state, roof: !!rec.roof,
   trunks: g.pinned.map(p => ({id: p.id, at: p.at, box: [p.at[0] - p.size[0] / 2, p.at[1] - p.size[1] / 2, p.at[0] + p.size[0] / 2, p.at[1] + p.size[1] / 2]}))};
  return v;
 }
 const pick = (list, hint, score) => !list.length ? null : hint ? list.reduce((a, b) => Math.hypot(b.hx - hint[0], b.hz - hint[1]) < Math.hypot(a.hx - hint[0], a.hz - hint[1]) ? b : a)
  : list.reduce((a, b) => score(b) > score(a) + 1e-9 ? b : a);
 // Uložené spojení: oba konce (na nové plošině hint, na rodiči pa) – po založení se nástup na rodiči už nepřesune (třeba pod nábytek).
 const pick2 = (list, hint, pa, onParent) => !hint || !pa || !list.length ? null : list.reduce((a, b) => { const f = e => Math.hypot(e.hx - hint[0], e.hz - hint[1]) + Math.hypot(onParent(e)[0] - pa[0], onParent(e)[1] - pa[1]); return f(b) < f(a) - 1e-9 ? b : a; });
 const farFromTrunks = v => p => Math.min(...v.supports.map(t => Math.hypot(t.x - p.hx, t.z - p.hz)));
 // Spojení plošiny v (nová / existující) s rodičem p (null = země). Vrací {kind, from, a:[x,y,z] na rodiči/zemi, b:[x,y,z] na v,
 // ends:{plId:[col,row]} – buňky nástupu, které musí zůstat volné, len, cost} nebo {ok:false}.
 // busy(instance, [col,row]) → buňka je už nástupem jiného spojení nebo pod nábytkem (taková místa se přeskočí).
 function linkFor(v, p, want = {}, busy = defaultBusy) {
  const kind = want.kind || 'ladder', hint = want.at;
  if (!p) {
   if (kind !== 'ladder') return fail('Ze země vede na plošinu jen žebřík.');
   if (v.y > LADDER_GROUND_MAX + 1e-9) return fail(`Žebřík ze země dosáhne jen do ${comma(LADDER_GROUND_MAX)} m. Vyšší plošinu napoj na jinou plošinu.`);
   const cand = edgePoints(v).filter(e => !holeCell(v, e.cell) && !busy(v, e.cell)).map(e => ({...e, hx: e.x, hz: e.z, foot: [r3(e.x + e.n[0] * LADDER_OUT), r3(e.z + e.n[1] * LADDER_OUT)]}))
    .filter(e => !trunkHit(...e.foot) && !trunkHit(e.x, e.z, .05));
   const want1 = want.cell ? cand.filter(e => want.cell.pl === v.id && sameCell(e.cell, want.cell.cell)) : cand;
   if (want.cell && !want1.length) return fail('Žebřík ze země musí stát na volné buňce u kraje plošiny (mimo kmen a nábytek).');
   const e = pick(want1, hint, farFromTrunks(v)); if (!e) return fail('Kolem plošiny není místo pro žebřík.');
   return {ok: true, kind, from: 'ground', a: [e.foot[0], 0, e.foot[1]], b: [e.x, v.y, e.z], ends: {[v.id]: e.cell}, len: r3(v.y), cost: {prkna: Math.ceil(v.y / 1.1)}};
  }
  const dy = r3(v.y - p.y);
  if (kind === 'ladder') {
   if (Math.abs(dy) < .3) return fail('Plošiny ve stejné výšce spoj lávkou.');
   if (Math.abs(dy) > CLIMB_MAX + 1e-9) return fail(`Žebřík mezi plošinami zvládne nejvýš ${comma(CLIMB_MAX)} m výšky.`);
   const [U, L] = dy > 0 ? [v, p] : [p, v];
   const cand = edgePoints(U).filter(e => !holeCell(U, e.cell) && !busy(U, e.cell)).map(e => { const foot = [r3(e.x + e.n[0] * LADDER_OUT), r3(e.z + e.n[1] * LADDER_OUT)];
    return {...e, foot, hx: U === v ? e.x : foot[0], hz: U === v ? e.z : foot[1], low: cellAt(L, ...foot)}; })
    .filter(e => e.low && inside(L.rect, ...e.foot, .2) && !holeCell(L, e.low) && !busy(L, e.low) && !trunkHit(...e.foot));
   // Průlez: horní plošina leží nad dolní → žebřík svisle otvorem v palubě (buňka nahoře i dole zůstává volná).
   const hatch = [];
   for (let i = 0; i < U.cols; i++) for (let j = 0; j < U.rows; j++) { const x = r3(U.rect[0] + (i + .5) * CELL), z = r3(U.rect[1] + (j + .5) * CELL), low = cellAt(L, x, z);
    if (low && inside(L.rect, x, z, .2) && !holeCell(U, [i, j]) && !busy(U, [i, j]) && !holeCell(L, low) && !busy(L, low) && !trunkHit(x, z, .3)) hatch.push({x, z, cell: [i, j], foot: [x, z], low, hx: x, hz: z, hatch: true}); }
   const onParent = e => U === p ? [e.x, e.z] : e.foot;
   // Žebřík vede z dolní plošiny přímo nahoru průlezem; přes hranu jen tam, kde horní plošina nad dolní neleží.
   // Starší uložená spojení bez příznaku hatch (a se zapamatovaným místem) drží původní pořadí, ať žebříky neskáčou.
   const hatchFirst = want.hatch === true || (want.hatch === undefined && !want.at), only = want.hatch === true ? hatch : want.hatch === false ? cand : null;
   const lists = (only ? [only] : hatchFirst ? [hatch, cand] : [cand, hatch])
    .map(l => want.cell ? l.filter(e => sameCell(want.cell.pl === U.id ? e.cell : e.low, want.cell.cell) && (want.cell.pl === U.id || want.cell.pl === L.id)) : l);
   let e = null; for (const l of lists) { e = pick2(l, hint, want.pa, onParent) || pick(l, hint, farFromTrunks(v)); if (e) break; }
   if (!e && want.cell) return fail('Sem žebřík nejde. Musí stát na volné buňce (mimo kmen a nábytek) buď pod horní plošinou, nebo u kraje horní plošiny tak, aby dole stál na dolní plošině.');
   if (!e) return fail(`Žebřík z plošiny „${p.name}“ nemá kde stát: horní plošina musí ležet nad dolní (průlez), nebo přes její hranu přečnívat.`);
   const top = [e.x, U.y, e.z], foot = [e.foot[0], L.y, e.foot[1]];
   return {ok: true, kind, from: p.id, a: U === p ? top : foot, b: U === v ? top : foot, ends: {[U.id]: e.cell, [L.id]: e.low}, len: r3(Math.abs(dy)), ...(e.hatch ? {hatch: true} : {}),
    cost: {prkna: Math.ceil(Math.abs(dy) / 1.1)}};
  }
  if (kind !== 'bridge') return fail('Spojení je žebřík, nebo lávka.');
  if (Math.abs(dy) > BRIDGE_DY + 1e-9) return fail('Lávka spojuje plošiny na stejném patře (výškový rozdíl nejvýš 35 cm). Jinak postav žebřík.');
  const A = edgePoints(p).filter(e => !holeCell(p, e.cell) && !busy(p, e.cell)), B = edgePoints(v).filter(e => !holeCell(v, e.cell) && !busy(v, e.cell)), pairs = [];
  for (const a of A) for (const b of B) { const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
   if (len < BRIDGE_MIN || len > BRIDGE_MAX || a.n[0] * dx + a.n[1] * dz <= 1e-9 || -(b.n[0] * dx + b.n[1] * dz) <= 1e-9) continue;
   if (!segClear([a.x, a.z], [b.x, b.z])) continue;
   pairs.push({a, b, len, hx: b.x, hz: b.z}); }
  if (!pairs.length) return fail(`K plošině „${p.name}“ nevede rovná lávka do ${BRIDGE_MAX} m (kmeny nebo vzdálenost).`);
  const q = pick2(pairs, hint, want.pa, x => [x.a.x, x.a.z]) || (hint ? pick(pairs, hint) : pairs.reduce((x, y) => y.len < x.len - 1e-9 ? y : x));
  const len = r3(q.len);
  return {ok: true, kind, from: p.id, a: [q.a.x, p.y, q.a.z], b: [q.b.x, v.y, q.b.z], ends: {[p.id]: q.a.cell, [v.id]: q.b.cell}, len, cost: {prkna: Math.ceil(len * 1.2), klady: len > 3 ? 1 : 0}};
 }

 const sameCell = (a, b) => a[0] === b[0] && a[1] === b[1];
 const defaultBusy = (v, c) => (v.access || []).some(a => sameCell(a.cell, c));
 const furnBusy = (v, c) => defaultBusy(v, c) || (v.items || []).concat(v.orders || []).some(i => cellsOf(i).some(x => sameCell(x, c)));
 // Všechny instance světa (v pořadí záznamů; rodič je vždy dřív než dítě). Mezipaměť podle w.rev.
 const viewCache = new WeakMap();
 function all(s) {
  const w = world(s); if (!w) return [];
  const hit = viewCache.get(w); if (hit && hit.rev === w.rev && hit.trees === Tr.list().length) return hit.list;
  const out = [], byId = {};
  for (const rec of w.platforms) {
   const g = geom(rec); if (!g.ok) continue; // strom zmizel z lesa: plošina se nezobrazí (etapa 4 vrátí nábytek)
   const v = shell(rec, g), parent = rec.link.from === 'ground' ? null : byId[rec.link.from];
   if (rec.link.from !== 'ground' && !parent) continue;
   v.access = [];
   const link = linkFor(v, parent, rec.link); if (!link.ok) continue;
   v.link = link; v.parent = parent ? parent.id : 'ground'; out.push(v); byId[v.id] = v;
   for (const [id, cell] of Object.entries(link.ends)) byId[id].access.push({cell, link: v.id, kind: link.kind});
  }
  for (const v of out) {
   v.items = w.items.filter(i => i.pl === v.id); v.orders = w.orders.filter(o => o.pl === v.id);
   // Patro nad plošinou (nižší než střecha + rezerva) jí slouží jako střecha tam, kde ji překrývá; plachta kryje jen zbytek (roofParts).
   const above = out.filter(o => o !== v && o.state === 'built' && o.y - v.y > .3 && o.y - v.y < ROOF_H + .4 && overlap(o.rect, v.rect)).map(o => o.rect);
   v.roofParts = rectMinus(v.rect, above); v.overhead = above.length ? (above.length && !v.roofParts.length ? 'full' : 'part') : null;
   v.covered = v.roof || v.overhead === 'full';
  }
  viewCache.set(w, {rev: w.rev, trees: Tr.list().length, list: out});
  return out;
 }
 const get = (s, id) => all(s).find(v => v.id === id) || null;
 const byLevel = (s, n) => all(s).find(v => v.n === n) || null;
 const at = (s, [x, y, z]) => all(s).find(v => Math.abs(y - v.y) < .35 && inside(v.rect, x, z, -.3)) || null;

 // ---------- graf spojení ----------
 // Cesta mezi uzly ('ground' nebo id plošiny) po postavených plošinách: seznam uzlů včetně krajních, nebo null.
 function route(s, from, to) {
  const vs = all(s).filter(v => v.state === 'built'), adj = {ground: []};
  for (const v of vs) adj[v.id] = [];
  for (const v of vs) if (adj[v.parent]) { adj[v.parent].push(v.id); adj[v.id].push(v.parent); }
  if (!adj[from] || !adj[to]) return null;
  const prev = {[from]: null}, q = [from];
  while (q.length) { const u = q.shift(); if (u === to) break; for (const x of adj[u]) if (!(x in prev)) { prev[x] = u; q.push(x); } }
  if (!(to in prev)) return null;
  const out = []; for (let u = to; u != null; u = prev[u]) out.unshift(u); return out;
 }
 const reachable = (s, id) => !!route(s, 'ground', id);

 // ---------- zakládání a stavba plošin ----------
 const WORDS = {prkna: ['prkno', 'prkna', 'prken'], klady: ['kláda', 'klády', 'klád'], hrebiky: ['hřebík', 'hřebíky', 'hřebíků'], plachty: ['plachta', 'plachty', 'plachet'], srot: ['kus šrotu', 'kusy šrotu', 'kusů šrotu'],
  soucastky: ['součástka', 'součástky', 'součástek'], osivo: ['osivo', 'osiva', 'osiv'], kabel: ['metr kabelu', 'metry kabelu', 'metrů kabelu']};
 const amount = (k, n) => { const w = WORDS[k]; return w ? `${n} ${n === 1 ? w[0] : n >= 2 && n <= 4 ? w[1] : w[2]}` : `${k} ${n}`; };
 const missing = (inv, cost) => Object.entries(cost).filter(([k, n]) => n > 0 && ((inv && inv[k]) || 0) < n).map(([k, n]) => amount(k, n - ((inv && inv[k]) || 0)));
 const addCost = (a, b) => { const o = {...a}; for (const [k, n] of Object.entries(b)) if (n) o[k] = (o[k] || 0) + n; return o; };
 // q = {tree, y, mode, side, w, d, origin?, name?, link:{from, kind, at?}}. Kontrola nic nemění.
 function checkFound(s, q) {
  const w = world(s); if (!w) return fail('Svět není založený.');
  if (!q || !q.link || (q.link.from !== 'ground' && !w.platforms.some(p => p.id === q.link.from))) return fail('Vyber, odkud na plošinu povede žebřík nebo lávka.');
  const vs = all(s), others = vs.map(v => ({id: v.id, name: v.name, rect: v.rect, y: v.y}));
  const g = geom(q, others); if (!g.ok) return g;
  const n = (w.serial.pl | 0) + 1, v = shell({...q, id: 'pl' + n, n, name: q.name || `Plošina ${n}`, state: 'planned'}, g);
  const parent = q.link.from === 'ground' ? null : vs.find(x => x.id === q.link.from);
  if (q.link.from !== 'ground' && !parent) return fail('Plošina, ze které má vést spojení, teď nestojí.');
  v.access = [];
  const link = linkFor(v, parent, q.link, furnBusy); if (!link.ok) return link;
  if (parent) { // nový nástup nesmí na rodiči zavřít cestu k nábytku
   const c = link.ends[parent.id];
   const pv = {...parent, access: parent.access.concat([{cell: c, link: v.id}])};
   if (!passable(pv, grid(pv), parent.items.concat(parent.orders).map(cellsOf))) return fail(`Nový nástup by na plošině „${parent.name}“ zavřel cestu k nábytku.`);
  }
  return {ok: true, id: v.id, n, rect: g.rect, y: g.y, link, cost: addCost(g.cost, link.cost), text: g.text, braces: g.braces.length};
 }
 // Založení: záznam 'planned' (stavbu dokončí build). built:true + free:true jen pro start hry (dílna).
 function found(s, q) {
  const r = checkFound(s, q); if (!r.ok) return r;
  const w = world(s); w.serial.pl = r.n;
  const rec = {id: r.id, n: r.n, name: q.name || `Plošina ${r.n}`, tree: q.tree, y: r.y, mode: q.mode, side: q.mode === 'center' ? 0 : q.side | 0, w: q.w, d: q.d,
   link: {from: q.link.from, kind: q.link.kind || 'ladder', at: [r.link.b[0], r.link.b[2]], ...(q.link.from === 'ground' ? {} : {pa: [r.link.a[0], r.link.a[2]]}),
    ...((q.link.kind || 'ladder') === 'ladder' && q.link.from !== 'ground' ? {hatch: !!r.link.hatch} : {})}, state: 'planned', roof: false, cost: r.cost};
  if (q.origin) rec.origin = q.origin;
  w.platforms.push(rec); touch(w);
  if (q.built) { if (!q.free) { const b = build(s, rec.id, {rng: () => 1}); if (!b.ok) { w.platforms.pop(); w.serial.pl--; touch(w); return b; } } else { rec.state = 'built'; touch(w); } }
  return {...r, ok: true};
 }
 // Přesun žebříku jako kusu nábytku: konec spojení plošiny childId na plošině pl na buňku [col, row] (lávky zůstávají, kde jsou).
 function checkMoveLink(s, childId, pl, cell) {
  const w = world(s), rec = w?.platforms.find(p => p.id === childId); if (!rec) return fail('Takový žebřík tu není.');
  if (rec.link.kind !== 'ladder') return fail('Lávka vede mezi kraji plošin; přesunout ji nejde.');
  const vs = all(s), v = vs.find(x => x.id === childId), parent = rec.link.from === 'ground' ? null : vs.find(x => x.id === rec.link.from);
  if (!v || (rec.link.from !== 'ground' && !parent)) return fail('Plošina tohoto žebříku teď nestojí.');
  if (pl !== v.id && pl !== parent?.id) return fail('Tento žebřík na téhle plošině nestojí.');
  const busy = (x, c) => (x.access || []).some(a => a.link !== childId && sameCell(a.cell, c)) || (x.items || []).concat(x.orders || []).some(i => cellsOf(i).some(y => sameCell(y, c)));
  const vv = {...v, access: v.access.filter(a => a.link !== childId)};
  const link = linkFor(vv, parent, {kind: 'ladder', cell: {pl, cell}}, busy); if (!link.ok) return link;
  for (const [id, c] of Object.entries(link.ends)) { const x = vs.find(q => q.id === id);
   const px = {...x, access: x.access.filter(a => a.link !== childId).concat([{cell: c, link: childId}])};
   if (!passable(px, grid(px), x.items.concat(x.orders).map(cellsOf))) return fail(`Takhle by žebřík na plošině „${x.name}“ zavřel cestu k nábytku.`); }
  return {ok: true, link};
 }
 function moveLink(s, childId, pl, cell) {
  const r = checkMoveLink(s, childId, pl, cell); if (!r.ok) return r;
  const w = world(s), rec = w.platforms.find(p => p.id === childId), L = r.link;
  rec.link.at = [L.b[0], L.b[2]]; if (rec.link.from !== 'ground') { rec.link.pa = [L.a[0], L.a[2]]; rec.link.hatch = !!L.hatch; }
  touch(w); return r;
 }
 function checkBuild(s, id) {
  const rec = world(s)?.platforms.find(p => p.id === id); if (!rec) return fail('Tato plošina neexistuje.');
  if (rec.state === 'built') return fail('Plošina už stojí.');
  if (rec.link.from !== 'ground' && get(s, rec.link.from)?.state !== 'built') return fail('Nejdřív musí stát plošina, ze které na ni vede spojení.');
  const miss = missing(s.inv, rec.cost); if (miss.length) return fail(`Chybí: ${miss.join(', ')}.`, {missing: miss});
  return {ok: true, id, cost: rec.cost};
 }
 // Stavba: při ní se uřežou větve v cestě; s šancí BRANCH_LOG z nich zbude kláda (bonus). opt.give=false: kládu nepřičte do batohu (Marta ji dá ke kozlíku).
 const BRANCH_LOG = .5;
 function build(s, id, opt = {}) { const r = checkBuild(s, id); if (!r.ok) return r; const w = world(s), rec = w.platforms.find(p => p.id === id);
  for (const [k, n] of Object.entries(rec.cost)) if (n) s.inv[k] -= n; rec.state = 'built'; touch(w);
  const bonus = (opt.rng || Math.random)() < BRANCH_LOG ? {klady: 1} : null; if (bonus && opt.give !== false) s.inv.klady = (s.inv.klady | 0) + 1;
  return {...r, bonus}; }
 // Zbourání: jen plošina, ze které nevede další spojení; nábytek jde do skladu, objednávky se ruší.
 function checkRemovePlatform(s, id) {
  const w = world(s), rec = w?.platforms.find(p => p.id === id); if (!rec) return fail('Tato plošina neexistuje.');
  if (w.platforms.some(p => p.link.from === id)) return fail('Z této plošiny vede spojení na další plošinu. Nejdřív zbourej tu.');
  if (w.items.some(i => i.pl === id && (s.d2?.wires || []).some(q => q.a === i.type + ':' + i.id || q.b === i.type + ':' + i.id))) return fail('Nejdřív odpoj kabely na plošině.');
  if (w.items.some(i => i.pl === id && i.store && Object.values(i.store).some(n => n > 0))) return fail('Nejdřív vyprázdni regály na plošině.');
  return {ok: true, id};
 }
 function removePlatform(s, id) { const r = checkRemovePlatform(s, id); if (!r.ok) return r; const w = world(s);
  for (const i of w.items.filter(i => i.pl === id)) w.stock[i.type] = (w.stock[i.type] || 0) + 1;
  w.items = w.items.filter(i => i.pl !== id); w.orders = w.orders.filter(o => o.pl !== id); w.platforms = w.platforms.filter(p => p.id !== id); touch(w); return r; }

 // ---------- místo pro nábytek ----------
 // Obsazené buňky plošiny (kromě vynechaných kusů/objednávek): díry kmenů, nástupy spojení, nábytek, rezervace.
 function grid(v, skip = new Set()) {
  const g = Array.from({length: v.cols}, () => new Array(v.rows).fill(null));
  for (let c = 0; c < v.cols; c++) for (let r = 0; r < v.rows; r++) if (holeCell(v, [c, r])) g[c][r] = 'trunk';
  for (const a of v.access) g[a.cell[0]][a.cell[1]] = 'access';
  for (const it of v.items.concat(v.orders)) if (!skip.has(it.id)) for (const [c, r] of cellsOf(it)) if (g[c] && r >= 0 && r < v.rows && !g[c][r]) g[c][r] = it.id;
  return g;
 }
 // Průchod: od každého nástupu se dá dojít k ostatním nástupům a ke každému kusu (aspoň jedna sousední volná buňka).
 function passable(v, g, pieces) {
  if (!v.access.length) return true;
  const free = (c, r) => c >= 0 && r >= 0 && c < v.cols && r < v.rows && (!g[c][r] || g[c][r] === 'access');
  const seen = new Set(), q = [v.access[0].cell], k = (c, r) => c * 1000 + r; seen.add(k(...v.access[0].cell));
  while (q.length) { const [c, r] = q.shift(); for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = c + dc, b = r + dr;
   if (free(a, b) && !seen.has(k(a, b))) { seen.add(k(a, b)); q.push([a, b]); } } }
  if (!v.access.every(a => seen.has(k(...a.cell)))) return false;
  return pieces.every(cells => cells.some(([c, r]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => seen.has(k(c + dc, r + dr)))));
 }
 // cmd = {op:'place'|'move'|'remove'|'order', type, pl, col, row, rot, id?, order?:bool}. Kontrola nic nemění.
 function checkItem(s, cmd) {
  const w = world(s); if (!w) return fail('Svět není založený.');
  const op = cmd && cmd.op; if (!['place', 'move', 'remove', 'order'].includes(op)) return fail('Tuto úpravu nábytku nelze provést.');
  const old = op === 'move' || op === 'remove' ? w.items.find(i => i.id === cmd.id) : null;
  if ((op === 'move' || op === 'remove') && !old) return fail('Tento kus nábytku už na plošině není.');
  if (op === 'remove') { if (old.store && Object.values(old.store).some(n => n > 0)) return fail('Nejdřív kus vyprázdni.'); return {ok: true, id: old.id}; }
  const type = old ? old.type : cmd.type; if (!known(type)) return fail('Tento druh nábytku neznám.');
  const c = catalog[type]; if (c.requires && !cmd.force && !((s.flags || s.d2 || {})[c.requires])) return fail(`${c.name}: ještě nejde postavit.`);
  const v = get(s, cmd.pl); if (!v) return fail('Tato plošina neexistuje.');
  if (v.state !== 'built') return fail('Plošina ještě nestojí.');
  const {col, row} = cmd, rot = cmd.rot | 0;
  if (![col, row].every(Number.isInteger) || rot < 0 || rot > 3) return fail('Vyber platnou buňku a otočení 0–3.');
  const piece = {type, col, row, rot}, cells = cellsOf(piece);
  if (cells.some(([a, b]) => a < 0 || b < 0 || a >= v.cols || b >= v.rows)) return fail('Kus se nevejde do mřížky plošiny.');
  const skip = new Set([old && old.id, cmd.ignoreOrder].filter(Boolean));
  const g = grid(v, skip);
  const hit = cells.map(([a, b]) => g[a][b]).find(x => x);
  if (hit === 'trunk') return fail('Tady prochází kmen.');
  if (hit === 'access') return fail('Tady musí zůstat volný nástup na žebřík nebo lávku.');
  if (hit) return fail(v.orders.some(o => o.id === hit) ? 'Tady je vyhrazené místo pro objednaný kus.' : 'Tady už stojí jiný kus nábytku.');
  if (c.hugsTrunk) { const [dw, dd] = dims(type, rot), box = [v.rect[0] + col * CELL, v.rect[1] + row * CELL, v.rect[0] + (col + dw) * CELL, v.rect[1] + (row + dd) * CELL];
   if (!v.trunks.some(t => inside(box, t.at[0], t.at[1], .01))) return fail('Lavice se staví kolem kmene: přisuň ji tak, aby kmen stál v jejím oblouku.'); }
  for (const [a, b] of cells) g[a][b] = 'new';
  const pieces = v.items.concat(v.orders).filter(i => !skip.has(i.id)).map(cellsOf).concat([cells]);
  if (!passable(v, g, pieces)) return fail('Nech volnou cestu od žebříku nebo lávky ke každému kusu nábytku.');
  if (op === 'place' && !((w.stock[type] || 0) > 0)) return fail('Tento kus nemáš ve skladu.');
  if (op === 'order' && w.orders.length >= ORDER_MAX) return fail(`Najednou jde objednat nejvýš ${ORDER_MAX} kusy.`);
  return {ok: true, ...(old ? {id: old.id} : {}), type, cells};
 }
 const ORDER_MAX = 4;
 function applyItem(s, cmd) {
  const r = checkItem(s, cmd); if (!r.ok) return r; const w = world(s);
  if (cmd.op === 'remove') { const it = w.items.find(i => i.id === r.id); w.items = w.items.filter(i => i !== it); w.stock[it.type] = (w.stock[it.type] || 0) + 1; touch(w); return r; }
  if (cmd.op === 'move') { Object.assign(w.items.find(i => i.id === r.id), {pl: cmd.pl, col: cmd.col, row: cmd.row, rot: cmd.rot | 0}); touch(w); return r; }
  if (cmd.op === 'order') { const id = 'o' + (w.serial.or = (w.serial.or | 0) + 1); w.orders.push({id, type: r.type, pl: cmd.pl, col: cmd.col, row: cmd.row, rot: cmd.rot | 0}); touch(w); return {...r, id}; }
  const id = 'i' + (w.serial.it = (w.serial.it | 0) + 1); w.stock[r.type]--;
  w.items.push({id, type: r.type, pl: cmd.pl, col: cmd.col, row: cmd.row, rot: cmd.rot | 0, ...(catalog[r.type].store ? {store: {}} : {})}); touch(w);
  return {...r, id};
 }
 // Objednávka: zrušení, instalace hotového kusu ze skladu, přesun na nejbližší volné místo (když se původní zablokovalo).
 function cancelOrder(s, id) { const w = world(s); if (!w.orders.some(o => o.id === id)) return fail('Tato objednávka už neexistuje.'); w.orders = w.orders.filter(o => o.id !== id); touch(w); return {ok: true, id}; }
 function install(s, id) {
  const w = world(s), o = w.orders.find(x => x.id === id); if (!o) return fail('Tato objednávka už neexistuje.');
  if (!((w.stock[o.type] || 0) > 0)) return fail('Kus ještě není vyrobený.');
  if (!reachable(s, o.pl)) return fail('Na plošinu se teď nedá dojít.');
  w.orders = w.orders.filter(x => x !== o); touch(w);
  const r = applyItem(s, {op: 'place', type: o.type, pl: o.pl, col: o.col, row: o.row, rot: o.rot});
  if (!r.ok) { w.orders.push(o); touch(w); return relocate(s, id).ok ? install(s, id) : r; }
  return r;
 }
 function relocate(s, id) {
  const w = world(s), o = w.orders.find(x => x.id === id); if (!o) return fail('Tato objednávka už neexistuje.');
  const free = cmd => { w.orders = w.orders.filter(x => x !== o); touch(w); const r = checkItem(s, {...cmd, op: 'place'}); w.orders.push(o); touch(w); return r.ok || r.reason === 'Tento kus nemáš ve skladu.'; };
  if (free(o)) return {ok: true, id, moved: false};
  const v = get(s, o.pl); let best = null;
  for (let rot = 0; rot < 4; rot++) for (let col = 0; col < v.cols; col++) for (let row = 0; row < v.rows; row++) {
   const dist = Math.hypot(col - o.col, row - o.row) + (rot !== o.rot ? .5 : 0);
   if ((!best || dist < best.dist) && free({type: o.type, pl: o.pl, col, row, rot})) best = {col, row, rot, dist}; }
  if (!best) return fail('Místo už není volné ani jinde na plošině.');
  Object.assign(o, {col: best.col, row: best.row, rot: best.rot, moved: 1}); touch(w); return {ok: true, id, moved: true};
 }

 // ---------- střecha (stejná na každé plošině: plachta uvázaná ke kmenům, bez sloupků) ----------
 function checkRoof(s, id) {
  const v = get(s, id); if (!v) return fail('Tato plošina neexistuje.');
  if (v.state !== 'built') return fail('Plošina ještě nestojí.');
  if (v.roof) return fail('Střecha už stojí.');
  if (v.covered) return fail('Nad celou plošinou je jiná plošina, která jí slouží jako střecha.');
  const miss = missing(s.inv, ROOF_COST); if (miss.length) return fail(`Na střechu chybí: ${miss.join(', ')}.`, {missing: miss});
  return {ok: true, id, cost: ROOF_COST};
 }
 function buildRoof(s, id) { const r = checkRoof(s, id); if (!r.ok) return r; for (const [k, n] of Object.entries(ROOF_COST)) s.inv[k] -= n;
  const w = world(s); w.platforms.find(p => p.id === id).roof = true; touch(w); return r; }

 // ---------- model pro designér (stejný pro každou plošinu) ----------
 // Kontrola uloženého světa (save): tvar záznamů, známé druhy nábytku, odkazy na existující plošiny. Nic nemění.
 function valid(w) {
  const int = n => Number.isInteger(n), fin = n => Number.isFinite(n), cell = o => int(o.col) && int(o.row) && int(o.rot | 0) && (o.rot | 0) >= 0 && (o.rot | 0) <= 3;
  if (!w || w.v !== V || !Array.isArray(w.platforms) || !Array.isArray(w.items) || !Array.isArray(w.orders) || !w.stock || typeof w.stock !== 'object' || !w.serial) return false;
  if (!Object.entries(w.stock).every(([t, n]) => known(t) && int(n) && n >= 0)) return false;
  const ids = new Set(), ns = new Set();
  for (const p of w.platforms) {
   if (!p || !/^pl\d+$/.test(p.id) || ids.has(p.id) || !int(p.n) || p.n < 1 || ns.has(p.n) || typeof p.tree !== 'string' || !fin(p.y) || !Tr.MODES.includes(p.mode) || !fin(p.w) || !fin(p.d)) return false;
   if (!p.link || !(p.link.from === 'ground' || ids.has(p.link.from)) || !['ladder', 'bridge'].includes(p.link.kind) || !['planned', 'built'].includes(p.state)) return false;
   ids.add(p.id); ns.add(p.n);
  }
  const piece = o => o && typeof o.id === 'string' && known(o.type) && ids.has(o.pl) && cell(o);
  return w.items.every(piece) && w.orders.every(piece);
 }
 function model(s, id) {
  const v = get(s, id); if (!v) return null; const g = grid(v), roof = checkRoof(s, id);
  return {id: v.id, name: v.name, y: v.y, rect: v.rect, cols: v.cols, rows: v.rows, cell: CELL, state: v.state, grid: g,
   access: v.access.map(a => ({...a})), trunks: v.trunks.map(t => ({...t})), items: v.items.map(i => ({...i, name: catalog[i.type].name, cells: cellsOf(i)})),
   orders: v.orders.map(o => ({...o, name: catalog[o.type].name, cells: cellsOf(o)})), stock: {...world(s).stock},
   roof: {built: v.roof, covered: v.covered, overhead: v.overhead, parts: v.roofParts.length, can: roof.ok, reason: roof.ok ? null : roof.reason, cost: ROOF_COST}};
 }

 const api = {V, CELL, BRANCH_LOG, rectMinus, amount, missingOf: missing, checkMoveLink, moveLink, LADDER_GROUND_MAX, CLIMB_MAX, BRIDGE_DY, BRIDGE_MAX, ROOF_H, ROOF_COST, ORDER_MAX, DILNA, catalog, known, dims, shapeOf, cellsOf,
  fresh, all, get, byLevel, at, route, reachable, linkFor, checkFound, found, checkBuild, build, checkRemovePlatform, removePlatform,
  grid, checkItem, applyItem, cancelOrder, install, relocate, checkRoof, buildRoof, model, valid};
 if (isNode) module.exports = api; else window.Platforms = api;
})();
