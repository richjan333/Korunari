const test = require('node:test'), assert = require('node:assert/strict');
const P = require('./platforms.js'), Tr = require('./trees.js');
const world = (inv = {}) => ({world: P.fresh(), inv: {prkna: 200, klady: 20, hrebiky: 20, plachty: 3, soucastky: 9, ...inv}, flags: {stones: true}});
const BRIDGE = {tree: 'mid:1', y: 3.2, mode: 'center', w: 3.5, d: 3.5, link: {from: 'pl1', kind: 'bridge'}};
const UPPER = {tree: 'main', y: 5, mode: 'corner', side: 1, w: 3, d: 3, link: {from: 'pl1', kind: 'ladder'}};
const free = (v, g = P.grid(v)) => { const out = []; for (let c = 0; c < v.cols; c++) for (let r = 0; r < v.rows; r++) if (!g[c][r]) out.push([c, r]); return out; };

test('nový svět: dílna je obyčejná postavená instance na prvním patře hlavního smrku', () => {
 const s = world(), [v] = P.all(s);
 assert.equal(v.id, 'pl1'); assert.equal(v.name, 'Dílna'); assert.equal(v.state, 'built'); assert.equal(v.y, Tr.GRID[0]);
 assert.equal(v.link.kind, 'ladder'); assert.equal(v.parent, 'ground'); assert.equal(v.link.a[1], 0);
 assert.equal(v.cols, 6); assert.equal(v.rows, 6); assert.ok(v.trunks.length >= 1);
 assert.deepEqual(s.world.items, []); assert.deepEqual(s.world.stock, {});
 assert.deepEqual(P.route(s, 'ground', 'pl1'), ['ground', 'pl1']);
 assert.equal(P.byLevel(s, 1).id, 'pl1'); assert.equal(P.at(s, [v.link.b[0], v.y, v.link.b[2]]).id, 'pl1');
});

test('patra lesa jsou společná: plošiny staví jen ve výškách GRID na každém stromě', () => {
 const s = world();
 for (const y of Tr.GRID) assert.equal(P.checkFound(s, {...BRIDGE, y, link: {from: 'ground'}}).ok || P.checkFound(s, {...BRIDGE, y, link: {from: 'ground'}}).reason.includes('Žebřík ze země'), true);
 assert.match(P.checkFound(s, {...BRIDGE, y: 4.1, link: {from: 'ground'}}).reason, /nemá v této výšce patro/);
 assert.match(P.checkFound(s, {...BRIDGE, y: 5, link: {from: 'ground'}}).reason, /Žebřík ze země dosáhne jen/);
});

test('založení, stavba a spojení: lávka na stejném patře, průlez na plošinu nad dílnou', () => {
 const s = world();
 const b = P.found(s, BRIDGE); assert.equal(b.ok, true, b.reason); assert.equal(b.link.kind, 'bridge');
 assert.equal(P.get(s, b.id).state, 'planned'); assert.equal(P.route(s, 'ground', b.id), null, 'nepostavená plošina není v grafu');
 const before = s.inv.prkna; assert.equal(P.build(s, b.id).ok, true); assert.equal(s.inv.prkna, before - b.cost.prkna);
 assert.deepEqual(P.route(s, 'ground', b.id), ['ground', 'pl1', b.id]);
 const u = P.found(s, {...UPPER, built: true}); assert.equal(u.ok, true, u.reason); assert.equal(u.link.hatch, true);
 assert.deepEqual(P.route(s, b.id, u.id), [b.id, 'pl1', u.id]);
 const dilna = P.get(s, 'pl1'); assert.equal(dilna.access.length, 3, 'žebřík ze země, lávka a průlez');
 assert.equal(new Set(dilna.access.map(a => a.cell.join())).size, 3, 'nástupy se nepřekrývají');
 assert.equal(P.get(s, 'pl1').covered, true, 'plošina nad dílnou jí slouží jako střecha');
});

test('špatná spojení mají srozumitelný důvod', () => {
 const s = world();
 assert.match(P.checkFound(s, {...BRIDGE, link: {from: 'pl9', kind: 'bridge'}}).reason, /odkud/);
 assert.match(P.checkFound(s, {...UPPER, link: {from: 'pl1', kind: 'bridge'}}).reason, /stejném patře/);
 assert.match(P.checkFound(s, {...BRIDGE, link: {from: 'pl1', kind: 'ladder'}}).reason, /lávkou/);
 assert.match(P.checkFound(s, {...UPPER, y: 6.8, link: {from: 'pl1', kind: 'ladder'}}).reason, /nejvýš 2,2 m/);
 const far = Tr.list().filter(t => t.id.startsWith('mid:')).map(t => ({t, d: Math.hypot(t.x - Tr.tree('main').x, t.z - Tr.tree('main').z)})).sort((a, b) => b.d - a.d)[0].t;
 assert.match(P.checkFound(s, {tree: far.id, y: 3.2, mode: 'center', w: 2.5, d: 2.5, link: {from: 'pl1', kind: 'bridge'}}).reason, /lávka/);
 assert.match(P.checkBuild(s, 'pl1').reason, /už stojí/);
 const p = P.found(s, BRIDGE); s.inv.prkna = 0; assert.match(P.checkBuild(s, p.id).reason, /Chybí: \d+ (prkno|prkna|prken)/);
});

test('stejný nábytek na každé plošině: sklad, umístění, přesun mezi plošinami, odklizení', () => {
 const s = world(); const b = P.found(s, {...BRIDGE, built: true}); s.world.stock = {chair: 1, fire: 1, bed: 1, planter: 1};
 const dil = P.get(s, 'pl1'), [c0, r0] = free(dil).find(([c, r]) => P.checkItem(s, {op: 'place', type: 'fire', pl: 'pl1', col: c, row: r}).ok);
 const f = P.applyItem(s, {op: 'place', type: 'fire', pl: 'pl1', col: c0, row: r0}); assert.equal(f.ok, true, f.reason);
 for (const type of ['chair', 'bed', 'planter']) {
  const v = P.get(s, b.id), spot = [0, 1, 2, 3].flatMap(rot => free(v).map(([col, row]) => ({type, pl: b.id, col, row, rot}))).find(q => P.checkItem(s, {op: 'place', ...q}).ok);
  assert.ok(spot, `${type} se vejde na lesní plošinu`); assert.equal(P.applyItem(s, {op: 'place', ...spot}).ok, true);
 }
 assert.deepEqual(s.world.stock, {chair: 0, fire: 0, bed: 0, planter: 0});
 assert.match(P.checkItem(s, {op: 'place', type: 'chair', pl: 'pl1', col: 5, row: 0}).reason, /ve skladu/);
 const chair = s.world.items.find(i => i.type === 'chair'), dest = free(P.get(s, 'pl1')).find(([col, row]) => P.checkItem(s, {op: 'move', id: chair.id, pl: 'pl1', col, row}).ok);
 assert.equal(P.applyItem(s, {op: 'move', id: chair.id, pl: 'pl1', col: dest[0], row: dest[1]}).ok, true); assert.equal(chair.pl, 'pl1');
 assert.equal(P.applyItem(s, {op: 'remove', id: chair.id}).ok, true); assert.equal(s.world.stock.chair, 1);
});

test('kontrola místa: kmen, nástup, překryv, mřížka, průchod, příznak hry, lavice kolem kmene', () => {
 const s = world(); s.world.stock = {shelf: 9, lamp: 1, arcbench: 1, fire: 1}; const v = P.get(s, 'pl1');
 const t = v.trunks[0], tc = [Math.floor((t.at[0] - v.rect[0]) / P.CELL), Math.floor((t.at[1] - v.rect[1]) / P.CELL)];
 assert.match(P.checkItem(s, {op: 'place', type: 'shelf', pl: 'pl1', col: tc[0], row: tc[1]}).reason, /kmen/);
 const a = v.access[0].cell; assert.match(P.checkItem(s, {op: 'place', type: 'shelf', pl: 'pl1', col: a[0] - 1, row: a[1]}).reason, /nástup/);
 assert.match(P.checkItem(s, {op: 'place', type: 'shelf', pl: 'pl1', col: v.cols - 1, row: 0}).reason, /nevejde/);
 assert.match(P.checkItem(s, {op: 'place', type: 'lamp', pl: 'pl1', col: 4, row: 0}).reason, /ještě nejde/);
 s.flags.stones = false; assert.match(P.checkItem(s, {op: 'place', type: 'fire', pl: 'pl1', col: 3, row: 0}).reason, /ještě nejde/); s.flags.stones = true;
 const arc = [0, 1, 2, 3].flatMap(rot => [...Array(v.cols * v.rows).keys()].map(k => ({op: 'place', type: 'arcbench', pl: 'pl1', col: k % v.cols, row: Math.floor(k / v.cols), rot})));
 assert.ok(arc.some(q => P.checkItem(s, q).ok), 'lavice obejme kmen dílny'); assert.ok(arc.some(q => /oblouku/.test(P.checkItem(s, q).reason || '')));
 // regály zaplní plošinu, dokud nějaký další nezavře průchod
 let placed = 0, blocked = 0;
 for (let k = 0; k < 40; k++) { const spot = [0, 1].flatMap(rot => free(P.get(s, 'pl1')).map(([col, row]) => ({op: 'place', type: 'shelf', pl: 'pl1', col, row, rot})));
  const ok = spot.find(q => P.checkItem(s, q).ok); if (!ok) { blocked = spot.filter(q => /volnou cestu/.test(P.checkItem(s, q).reason || '')).length; break; } P.applyItem(s, ok); placed++; }
 assert.ok(placed >= 3, `vejdou se aspoň 3 regály (${placed})`); assert.ok(blocked > 0, 'další by zavřel cestu');
 const g = P.grid(P.get(s, 'pl1')); for (const ac of P.get(s, 'pl1').access) assert.equal(g[ac.cell[0]][ac.cell[1]], 'access');
});

test('objednávka rezervuje místo; instalace ze skladu; zablokované místo se přesune', () => {
 const s = world(); const b = P.found(s, {...BRIDGE, built: true});
 const o = P.applyItem(s, {op: 'order', type: 'torch', pl: b.id, col: 0, row: 0}); assert.equal(o.ok, true, o.reason);
 s.world.stock.chair = 1; assert.match(P.checkItem(s, {op: 'place', type: 'chair', pl: b.id, col: 0, row: 0}).reason, /objednaný/);
 assert.match(P.install(s, o.id).reason, /není vyrobený/);
 s.world.stock.torch = 1; const i = P.install(s, o.id); assert.equal(i.ok, true, i.reason);
 assert.equal(s.world.orders.length, 0); assert.equal(s.world.items.find(x => x.type === 'torch').pl, b.id);
 // místo objednávky obsadí jiný kus → instalace kus přesune na nejbližší volné místo
 const o2 = P.applyItem(s, {op: 'order', type: 'torch', pl: b.id, col: 1, row: 0}); s.world.items.push({id: 'x1', type: 'chair', pl: b.id, col: 1, row: 0, rot: 0}); s.world.rev++;
 s.world.stock.torch = 1; const i2 = P.install(s, o2.id); assert.equal(i2.ok, true, i2.reason);
 const t2 = s.world.items.find(x => x.id === i2.id); assert.notDeepEqual([t2.col, t2.row], [1, 0]);
 for (let k = 0; k < P.ORDER_MAX; k++) P.applyItem(s, {op: 'order', type: 'chair', pl: 'pl1', ...free(P.get(s, 'pl1')).map(([col, row]) => ({col, row})).find(q => P.checkItem(s, {op: 'order', type: 'chair', pl: 'pl1', ...q}).ok)});
 const [fc, fr] = free(P.get(s, b.id)).find(([col, row]) => /nejvýš/.test(P.checkItem(s, {op: 'order', type: 'chair', pl: b.id, col, row}).reason || '')) || [];
 assert.ok(Number.isInteger(fc), 'páté objednávce brání jen limit');
 assert.equal(P.cancelOrder(s, s.world.orders[0].id).ok, true);
});

test('střecha je stejná na každé plošině; plošina nad jinou ji kryje', () => {
 const s = world(); const b = P.found(s, {...BRIDGE, built: true});
 assert.equal(P.buildRoof(s, b.id).ok, true); assert.equal(P.get(s, b.id).roof, true); assert.equal(s.inv.plachty, 2);
 assert.match(P.checkRoof(s, b.id).reason, /už stojí/);
 s.inv.plachty = 0; assert.match(P.checkRoof(s, 'pl1').reason, /plachta/);
 s.inv.plachty = 1; P.found(s, {...UPPER, built: true}); assert.match(P.checkRoof(s, 'pl1').reason, /slouží jako střecha/);
 const m = P.model(s, b.id); assert.equal(m.roof.built, true); assert.equal(m.cols, 7); assert.ok(Array.isArray(m.grid));
});

test('zbourání: jen list grafu; nábytek do skladu, regál musí být prázdný', () => {
 const s = world(); const b = P.found(s, {...BRIDGE, built: true}); P.found(s, {...UPPER, built: true});
 assert.match(P.checkRemovePlatform(s, 'pl1').reason, /vede spojení/);
 s.world.stock.shelf = 1; const sh = P.applyItem(s, {op: 'place', type: 'shelf', pl: b.id, col: 0, row: 0}); assert.equal(sh.ok, true, sh.reason);
 s.world.items.find(i => i.id === sh.id).store.prkna = 3;
 assert.match(P.checkRemovePlatform(s, b.id).reason, /vyprázdni/);
 s.world.items.find(i => i.id === sh.id).store.prkna = 0;
 assert.equal(P.removePlatform(s, b.id).ok, true); assert.equal(s.world.stock.shelf, 1); assert.equal(P.get(s, b.id), null);
});

test('spojení se po změnách světa počítá stejně (uložené místo nástupu)', () => {
 const s = world(); const b = P.found(s, {...BRIDGE, built: true}); const u = P.found(s, {...UPPER, built: true});
 const before = JSON.stringify(P.all(s).map(v => [v.id, v.link.a, v.link.b, v.access]));
 const copy = {world: JSON.parse(JSON.stringify(s.world)), inv: s.inv, flags: s.flags};
 assert.equal(JSON.stringify(P.all(copy).map(v => [v.id, v.link.a, v.link.b, v.access])), before);
 assert.ok(b.ok && u.ok);
});

test('Chybějící materiál česky s počtem; plošina 3,5 × 3,5 m se 4 vzpěrami stojí 2 hřebíky', () => {
 assert.deepEqual(P.missingOf({hrebiky: 2, prkna: 0}, {hrebiky: 9, prkna: 1, klady: 0}), ['7 hřebíků', '1 prkno']);
 assert.equal(P.amount('klady', 3), '3 klády'); assert.equal(P.amount('plachty', 5), '5 plachet');
 const T = require('./trees.js'); const t = T.list()[1]; const r = T.place({tree: t.id, y: 3.2, mode: 'center', side: 0, w: 3.5, d: 3.5});
 if (r.ok) { assert.ok(r.cost.hrebiky <= 2, 'hřebíků ' + r.cost.hrebiky); }
});

test('žebřík mezi patry vede z dolní plošiny průlezem nahoru (ne přes hranu vedle), pokud horní leží nad dolní', () => {
 const s = world(); const u = P.found(s, {...UPPER, mode: 'center', w: 3, d: 3, built: true}); assert.equal(u.ok, true, u.reason);
 const v = P.get(s, u.id); assert.equal(v.link.hatch, true, 'průlez'); assert.equal(s.world.platforms.find(p => p.id === u.id).link.hatch, true, 'příznak uložený');
 const lo = P.get(s, 'pl1'); assert.ok(lo.rect[0] - 1e-9 <= v.link.a[0] && v.link.a[0] <= lo.rect[2] + 1e-9 && lo.rect[1] - 1e-9 <= v.link.a[2] && v.link.a[2] <= lo.rect[3] + 1e-9, 'pata žebříku stojí na dolní plošině');
 assert.equal(v.link.a[0], v.link.b[0]); assert.equal(v.link.a[2], v.link.b[2], 'svisle nad sebou');
});

test('žebřík se přesouvá jako nábytek: zvolená buňka, kontrola kmene a nábytku, místo zůstane po přepočtu', () => {
 const s = world(); const u = P.found(s, {...UPPER, mode: 'center', w: 3, d: 3, built: true}); const lo = P.get(s, 'pl1'), up = P.get(s, u.id);
 const old = up.link.ends.pl1, g = P.grid(lo);
 // kandidát: volná buňka dílny pod horní plošinou, jiná než dosavadní
 let target = null; for (let c = 0; c < lo.cols && !target; c++) for (let r = 0; r < lo.rows && !target; r++) if (!g[c][r] && (c !== old[0] || r !== old[1]) && P.checkMoveLink(s, u.id, 'pl1', [c, r]).ok) target = [c, r];
 assert.ok(target, 'na dílně je jiné místo pro žebřík');
 assert.equal(P.moveLink(s, u.id, 'pl1', target).ok, true);
 assert.deepEqual(P.get(s, u.id).link.ends.pl1, target, 'žebřík stojí na zvolené buňce i po přepočtu');
 const trunk = (() => { const gg = P.grid(P.get(s, 'pl1')); for (let c = 0; c < lo.cols; c++) for (let r = 0; r < lo.rows; r++) if (gg[c][r] === 'trunk') return [c, r]; })();
 assert.equal(P.checkMoveLink(s, u.id, 'pl1', trunk).ok, false, 'do kmene ne');
 assert.match(P.checkMoveLink(s, 'pl1', u.id, [0, 0]).reason, /nestojí/, 'žebřík ze země dílny na horní plošině nestojí');
 // ze země: jen kraj plošiny
 const gl = P.get(s, 'pl1').link.ends.pl1; const inner = [3, 3];
 assert.equal(P.checkMoveLink(s, 'pl1', 'pl1', inner).ok, false, 'žebřík ze země doprostřed plošiny ne');
 assert.ok(Array.isArray(gl));
});

test('stavba plošiny: z uřezaných větví zbude s šancí kláda (hráči do batohu; Marta ji nechá u kozlíku)', () => {
 const s = world(); const a = P.found(s, BRIDGE), k0 = s.inv.klady, cost = P.get(s, a.id).cost;
 const r = P.build(s, a.id, {rng: () => 0}); assert.equal(r.ok, true); assert.deepEqual(r.bonus, {klady: 1}); assert.equal(s.inv.klady, k0 - (cost.klady || 0) + 1);
 const b = P.found(s, {...UPPER}), k1 = s.inv.klady, c2 = P.get(s, b.id).cost;
 const r2 = P.build(s, b.id, {rng: () => .99}); assert.equal(r2.bonus, null); assert.equal(s.inv.klady, k1 - (c2.klady || 0));
 assert.ok(P.BRANCH_LOG > 0 && P.BRANCH_LOG < 1);
 const s3 = world(); const c = P.found(s3, BRIDGE), k3 = s3.inv.klady; const r3 = P.build(s3, c.id, {rng: () => 0, give: false}); assert.deepEqual(r3.bonus, {klady: 1}); assert.equal(s3.inv.klady, k3 - (P.get(s3, c.id).cost.klady || 0), 'give:false nepřičte');
});

test('střecha: plachta kryje jen část bez patra nad ní; celá zakrytá plošina střechu nepotřebuje', () => {
 const P2 = P.rectMinus([0, 0, 4, 4], [[2, 2, 6, 6]]), area = P2.reduce((a, p) => a + (p.rect[2] - p.rect[0]) * (p.rect[3] - p.rect[1]), 0);
 assert.ok(Math.abs(area - 12) < 1e-6, 'L tvar 16 − 4 = 12 m²: ' + JSON.stringify(P2)); assert.ok(P2.length <= 2);
 for (const p of P2) assert.ok(!(p.rect[0] < 4 && p.rect[2] > 2 && p.rect[1] < 4 && p.rect[3] > 2), 'kus nezasahuje pod patro');
 assert.ok(P2.every(p => !(p.rect[2] === 2 && p.outer[2])), 'hrana u patra je vnitřní (bez přesahu)');
 assert.equal(P.rectMinus([0, 0, 4, 4], [[-1, -1, 5, 5]]).length, 0); assert.equal(P.rectMinus([0, 0, 4, 4], []).length, 1);
 const s = world(); const home = P.all(s)[0]; const u = P.found(s, {...UPPER, side: 1, w: 2.5, d: 2.5, built: true, free: true}); assert.ok(u.ok, u.reason);
 const v = P.get(s, home.id), up = P.get(s, u.id);
 assert.equal(v.overhead, 'part', 'horní plošina kryje dílnu jen zčásti'); assert.equal(v.covered, false);
 const cov = v.roofParts.reduce((a, p) => a + (p.rect[2] - p.rect[0]) * (p.rect[3] - p.rect[1]), 0), full = (v.rect[2] - v.rect[0]) * (v.rect[3] - v.rect[1]);
 assert.ok(cov < full - .5 && cov > 0, 'plachta kryje méně než celou plošinu');
 for (const p of v.roofParts) assert.ok(!(p.rect[0] < up.rect[2] - 1e-6 && p.rect[2] > up.rect[0] + 1e-6 && p.rect[1] < up.rect[3] - 1e-6 && p.rect[3] > up.rect[1] + 1e-6), 'plachta nepřekrývá patro');
 assert.ok(P.checkRoof(s, home.id).ok || /chybí/i.test(P.checkRoof(s, home.id).reason), 'střechu na zbytek jde postavit');
});
