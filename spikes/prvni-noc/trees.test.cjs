// Stromy jako objekty s patry a konektory (trees.js) a založení plošiny: kmen uprostřed / na hraně / v rohu.
// node --test spikes/prvni-noc/trees.test.cjs
const {test} = require('node:test'); const a = require('node:assert/strict');
const T = require('./trees.js'), BL = require('./base-layout.js'), TR = require('./tree-registry.js');
const near = (p, q, e = .02) => Math.abs(p - q) <= e;

test('Stromy: hlavní smrk + všechny pevné smrky z registru; stromy palub base-layout jsou mezi nimi a mají jméno podle plošiny', () => {
 const ids = T.list().map(t => t.id);
 a.deepEqual(ids, ['main', ...TR.fixed().map(t => t.id)]);
 for (const d of BL.list) { const t = T.list().find(t => Math.hypot(t.x - d.tree[0], t.z - d.tree[1]) < .02); a.ok(t, `strom plošiny ${d.id}`); }
 a.equal(T.tree('mid:0').name, 'Západní smrk'); a.equal(T.tree('mid:6').name, 'Daleký smrk'); a.equal(T.tree('mid:5').name, 'Pěstební smrk');
 a.equal(T.tree('nic'), null); a.equal(T.tree('__proto__'), null);
});

test('Patra: výšky stávajících palub zůstávají přesně; společná mřížka na ostatních; patra seřazená a dál od sebe než MERGE', () => {
 for (const d of BL.list) { const t = T.list().find(t => Math.hypot(t.x - d.tree[0], t.z - d.tree[1]) < .02), l = t.layers.find(l => l.y === d.y);
  a.ok(l && l.legacy && l.deck === d.id, `${d.id} ${d.y} je patro stromu ${t.id}`); }
 a.deepEqual(T.tree('main').layers.map(l => l.y), [2.96, 4.55, 6.35, 8.6]);
 a.deepEqual(T.tree('mid:3').layers.map(l => l.y), T.GRID);
 for (const t of T.list()) { const ys = t.layers.map(l => l.y);
  for (let i = 1; i < ys.length; i++) a.ok(ys[i] - ys[i - 1] >= T.MERGE, `${t.id}: ${ys}`);
  a.deepEqual(t.layers.map(l => l.index), ys.map((_, i) => i)); a.ok(t.layers.every(l => l.id === `${t.id}@${Math.round(l.y * 100)}`)); }
 // Společná výška vyšších pater → vodorovná podlaha mezi dvěma libovolnými smrky je možná.
 for (const y of [5, 6.8, 8.6]) a.ok(T.list().filter(t => t.id !== 'main').every(t => T.layerAt(t, y)), `patro ${y} na všech smrcích`);
 a.equal(T.layerAt('main', 7.2), null); a.equal(T.layerAt('main', 2.8).y, 2.96, 'tolerance výšky');
});

test('Konektory: 8 na patro, po obvodu kmene (r + objímka), ve výšce patra, s českým popisem; id jde zpět dohledat', () => {
 const t = T.tree('main'), cs = T.connectors(t, 6.35);
 a.equal(cs.length, T.DIRS); a.equal(T.connectors(t).length, T.DIRS * t.layers.length);
 for (const c of cs) { a.ok(near(Math.hypot(c.pos[0] - t.x, c.pos[2] - t.z), t.r + T.CLAMP)); a.equal(c.pos[1], 6.35); a.match(c.label, /Hlavní smrk, 6,35 m/);
  a.deepEqual(T.connector(c.id), c); }
 a.ok(cs[0].pos[0] > t.x && near(cs[0].pos[2], t.z), 'směr 0 = +x'); a.ok(cs[2].pos[2] > t.z && near(cs[2].pos[0], t.x), 'směr 2 = +z');
 a.equal(T.connector('main@999/0'), null); a.equal(T.connector('xx'), null); a.deepEqual(T.connectors('main', 7.2), []);
});

test('Kmen uprostřed: osa ve středu plošiny, díra uvnitř, všechny konektory nesou palubu (žádný volný)', () => {
 const t = T.tree('main'), r = T.place({tree: 'main', y: 8.6, mode: 'center', w: 3, d: 3});
 a.ok(r.ok, r.reason); a.ok(near((r.rect[0] + r.rect[2]) / 2, t.x) && near((r.rect[1] + r.rect[3]) / 2, t.z));
 a.equal(T.trunkVsRect(t, r.rect, T.HOLE), 'inside'); a.equal(r.used.length, 8); a.deepEqual(r.free, []);
 a.deepEqual(r.supports.map(s => s.tree), ['main']); a.equal(r.braced, false);
 a.deepEqual(r.pinned, [{id: 'trunk', at: [t.x, t.z], size: [1.5, 1.5]}]);
 a.ok(r.cost.prkna >= 2 && r.cost.prkna < 9, 'prkna podle plochy bez díry'); a.match(r.text, /uprostřed, 3 × 3 m ve výšce 8,60 m/);
});

test('Kmen na hraně: osa ve středu hrany odsazená o r + díru; volný je konektor ven z plošiny', () => {
 const t = T.tree('main'), inset = t.r + T.HOLE;
 for (const side of [0, 2, 4, 6]) { const r = T.place({tree: 'main', y: 8.6, mode: 'edge', w: 2, d: 3, side}); a.ok(r.ok, r.reason);
  const [l, b, rr, f] = r.rect; a.ok(near(rr - l, 2) && near(f - b, 3));
  if (side === 0) { a.ok(near(t.x - l, inset)); a.ok(near((b + f) / 2, t.z)); }
  if (side === 4) a.ok(near(rr - t.x, inset)); if (side === 2) a.ok(near(t.z - b, inset)); if (side === 6) a.ok(near(f - t.z, inset));
  a.ok(r.free.includes(`main@860/${(side + 4) % 8}`), `strana ${side}: volný konektor naproti`); a.ok(r.used.includes(`main@860/${side}`)); }
});

test('Kmen v rohu: osa v rohu odsazená v obou osách; volné jsou konektory ven z rohu', () => {
 const t = T.tree('main'), inset = t.r + T.HOLE;
 const r = T.place({tree: 'main', y: 8.6, mode: 'corner', w: 2, d: 2, side: 1}); a.ok(r.ok, r.reason);
 a.ok(near(t.x - r.rect[0], inset) && near(t.z - r.rect[1], inset), 'roh −x −z, plošina roste do +x +z');
 for (const dir of [4, 5, 6]) a.ok(r.free.includes(`main@860/${dir}`), `ven: ${dir}`); a.ok(r.used.includes('main@860/1'), 'do plošiny');
 a.equal(T.trunkVsRect(t, r.rect, T.HOLE - 1e-6), 'inside');
 const s3 = T.place({tree: 'main', y: 8.6, mode: 'corner', w: 2, d: 2, side: 3}); a.ok(near(s3.rect[2] - t.x, inset) && near(t.z - s3.rect[1], inset));
});

test('Vyložení: malá plošina bez vzpěr, větší se vzpěrami (klády + hřebíky navíc), přes mez zamítnuto; roh vyloží víc než střed', () => {
 const small = T.place({tree: 'main', y: 8.6, mode: 'center', w: 3, d: 3}), big = T.place({tree: 'main', y: 8.6, mode: 'center', w: 4, d: 4});
 a.ok(small.reach <= T.REACH && !small.braced); a.ok(big.ok && big.braced && big.reach > T.REACH && big.braces.length === 4);
 a.equal(big.cost.klady - small.cost.klady, 4); a.equal(big.cost.hrebiky - small.cost.hrebiky, 8); a.match(big.text, /4 vzpěry/);
 const cc = T.place({tree: 'main', y: 8.6, mode: 'corner', w: 3, d: 3, side: 1}); a.ok(cc.ok && cc.reach > small.reach && cc.braced);
 const no = T.place({tree: 'main', y: 8.6, mode: 'corner', w: 4, d: 3.5, side: 1}); a.equal(no.ok, false); a.match(no.reason, /Vyložení .* je moc/); a.ok(no.reach > T.REACH_BRACED);
});

test('Plošina mezi dvěma stromy: druhý kmen uvnitř je opora (má patro ve stejné výšce), vyložení se počítá k nejbližšímu', () => {
 const r = T.place({tree: 'mid:0', y: 6.8, mode: 'edge', w: 6, d: 3, side: 4}); a.ok(r.ok, r.reason);
 a.deepEqual(r.supports.map(s => s.tree).sort(), ['mid:0', 'mid:6']); a.ok(r.reach <= T.REACH, 'dva kmeny → bez vzpěr');
 a.deepEqual(r.pinned.map(p => p.id).sort(), ['trunk', 'trunk:mid:6']); a.match(r.text, /opřená o 2 stromy/);
 a.equal(r.used.length + r.free.length, 16);
});

test('Zamítnutí s důvodem: výška bez patra, režim a směr, krok mřížky, rozměry, kmen na hraně plošiny, kolize s palubou', () => {
 const P = q => T.place({tree: 'main', y: 8.6, mode: 'center', w: 3, d: 3, ...q});
 a.match(P({tree: 'xx'}).reason, /Neznámý strom/); a.match(P({mode: 'nahoře'}).reason, /uprostřed, na hraně, nebo v rohu/);
 a.match(P({y: 7.5}).reason, /nemá v této výšce patro .*8,60/); a.match(P({w: 3.2}).reason, /po 0,5 m/); a.match(P({w: 1}).reason, /aspoň 1,5/);
 a.match(P({w: 6.5}).reason, /nejvýš 6 m/); a.match(P({mode: 'edge', side: 1}).reason, /rovně/); a.match(P({mode: 'corner', side: 2}).reason, /šikmo/);
 a.match(P({w: 2, d: 2}).reason, /40 cm/);
 a.match(T.place({tree: 'mid:0', y: 6.8, mode: 'edge', w: 5, d: 2, side: 4}).reason, /Daleký smrk by procházel hranou/);
 const clash = T.place({tree: 'mid:0', y: 3.05, mode: 'corner', w: 2, d: 2, side: 1}); a.equal(clash.ok, false); a.match(clash.reason, /Západní plošina.*stejné výšce/);
 const under = T.place({tree: 'main', y: 4.55, mode: 'center', w: 3, d: 3}); a.equal(under.ok, false); a.match(under.reason, /Dílna|Moje plošina|průchozí výška|stejné/);
});

test('Stav hry: nepostavená plošina nepřekáží; vlastní plošiny (decks) překáží; náhled nic nemění', () => {
 const q = {tree: 'mid:0', y: 3.05, mode: 'corner', w: 2, d: 2, side: 1};
 const s = {d2: {bridgeWest: false}}, before = JSON.stringify(s);
 a.ok(T.place(q, {state: s}).ok, 'západní plošina ještě nestojí'); a.equal(JSON.stringify(s), before);
 a.equal(T.place(q, {state: {d2: {bridgeWest: true}}}).ok, false);
 const mine = T.place({tree: 'main', y: 8.6, mode: 'center', w: 3, d: 3});
 const again = T.place({tree: 'main', y: 8.6, mode: 'corner', w: 2, d: 2, side: 1}, {decks: [{id: 'n1', name: 'Vyhlídka', rect: mine.rect, y: mine.y}]});
 a.equal(again.ok, false); a.match(again.reason, /Vyhlídka/);
 a.deepEqual(T.freeConnectors('main', 8.6, [mine]).length, 0); a.equal(T.freeConnectors('main', 8.6, []).length, 8);
});

test('Pojmenované kotvy: jediný zdroj pro trámy i kabely, id jedinečná, polohy u kmene; Beams i Wires je berou odsud beze změny', () => {
 const all = T.anchors(), ids = all.map(x => x.id); a.equal(new Set(ids).size, ids.length);
 a.equal(T.anchors('beam').length, 7 + TR.fixed().length); a.deepEqual(T.anchors('wire').map(x => x.id), ['anchor:main', 'anchor:west', 'anchor:far']);
 for (const x of all) { const t = T.tree(x.tree); a.ok(t, `${x.id} sedí na stromě`); const d = Math.hypot(x.pos[0] - x.at[0], x.pos[2] - x.at[1]);
  a.ok(near(d, x.r + (x.use === 'beam' ? .08 : .1), 1e-9), `${x.id} svorka u kmene`); a.equal(x.pos[1], x.y);
  if (x.near) { const c = T.connector(x.near); a.ok(c && c.tree === x.tree && Math.abs(c.y - x.y) <= T.LAYER_TOL); } else a.equal(T.layerAt(t, x.y), null, `${x.id} mimo patra`); }
 a.equal(T.anchor('beam:west').near, 'mid:0@500/7'); a.equal(T.anchor('beam:main-low').near, null); a.equal(T.anchor('zz'), null); a.equal(T.anchor('__proto__'), null);
 // dostupnost podle stavu
 const none = T.anchors('beam', {d2: {}}).map(x => x.id); a.ok(!none.includes('beam:west') && none.includes('beam:main-low'));
 a.ok(!T.anchors('beam', {d2: {bridgeWest: true}}).some(x => x.id === 'beam:west-up'), 'west-up chce i daleký smrk');
 a.ok(T.anchors('beam', {d2: {bridgeWest: true, bridgeFar: true}}).some(x => x.id === 'beam:west-up'));
 // kopie: úprava výsledku nezmění zdroj
 const c = T.anchors('beam')[0]; c.pos[1] = 99; a.notEqual(T.anchor(c.id).pos[1], 99);
 const Bm = require('./beams.js'), W = require('./wires.js'), s = {day: 5, d2: {wheel: true, bridgeWest: true, bridgeFar: true, bridgeEast: true}};
 for (const x of Bm.anchors(s)) a.deepEqual(x.pos, T.anchor(x.id).pos);
 for (const x of W.terminals(s).filter(t => t.kind === 'junction')) a.deepEqual(x.pos, T.anchor(x.id).pos);
});
