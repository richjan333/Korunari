const test = require('node:test'), assert = require('node:assert/strict');
const P = require('./platforms.js'), W = require('./world-walk.js');
const BRIDGE = {tree: 'mid:1', y: 3.2, mode: 'center', w: 3.5, d: 3.5, link: {from: 'pl1', kind: 'bridge'}};
const UPPER = {tree: 'main', y: 5, mode: 'corner', side: 1, w: 3, d: 3, link: {from: 'pl1', kind: 'ladder'}};
function world() { const s = {world: P.fresh(), inv: {prkna: 200, klady: 20, hrebiky: 20, plachty: 3}, flags: {stones: true}};
 P.found(s, {...BRIDGE, built: true}); P.found(s, {...UPPER, built: true}); return s; }
const run = (s, a, target, max = 4000) => { for (let i = 0; i < max; i++) if (W.go(s, a, target, 1 / 30)) return i; return -1; };

test('chůze po palubě: okraj, kmen a nábytek zastaví, podél překážky se klouže', () => {
 const s = world(), v = P.get(s, 'pl1'), [l, b, r, f] = v.rect;
 assert.deepEqual(W.walk(s, 1, r - .1, f - .3, .5, 0), [r - .1, f - .3], 'za okraj nejde');
 const t = v.supports[0]; assert.equal(W.free(v, t.x, t.z), false); assert.equal(W.free(v, r - .3, f - .3), true);
 const [x, z] = W.walk(s, 1, r - .5, f - .3, .5, .02); assert.ok(x <= r - .08 + 1e-9 && z > f - .3, 'klouže po okraji');
 s.world.stock.table = 1; P.applyItem(s, {op: 'place', type: 'table', pl: 'pl1', col: 3, row: 3});
 const box = [l + 1.5, b + 1.5, l + 2.5, b + 2.5]; assert.equal(W.free(P.get(s, 'pl1'), (box[0] + box[2]) / 2, (box[1] + box[3]) / 2), false);
 assert.deepEqual(W.walk(s, 0, 1, 2, .3, .4), [1.3, 2.4], 'na zemi krok projde (překážky řeší hra)');
});

test('přechody z patra: žebřík ze země, lávka a průlez z dílny, zpět po vlastním spojení', () => {
 const s = world();
 assert.deepEqual(W.transits(s, 0).map(t => [t.to, t.kind]), [[1, 'ladder']]);
 assert.deepEqual(W.transits(s, 1).map(t => [t.to, t.kind, t.hatch]).sort(), [[0, 'ladder', false], [2, 'bridge', false], [3, 'ladder', true]].sort());
 assert.deepEqual(W.transits(s, 2).map(t => [t.to, t.kind]), [[1, 'bridge']]);
 const up = P.get(s, 'pl1').link; assert.equal(W.nearTransit(s, 0, up.a[0] + .2, up.a[2], .7).to, 1); assert.equal(W.nearTransit(s, 0, 9, 9), null);
});

test('přechod: lezení po žebříku a chůze po lávce přesunou postavu na cílové patro', () => {
 const s = world(), a = {level: 0, x: 0, y: 0, z: 0}, up = W.transits(s, 0)[0];
 W.startTransit(a, up); let n = 0; while (!W.stepTransit(a, 1 / 30) && n < 999) n++;
 assert.equal(a.level, 1); assert.equal(a.y, P.get(s, 'pl1').y); assert.ok(n > 10, 'lezení trvá');
 const br = W.transits(s, 1).find(t => t.kind === 'bridge'); W.startTransit(a, br); let low = 9;
 while (!W.stepTransit(a, 1 / 30)) low = Math.min(low, a.y); assert.equal(a.level, 2); assert.ok(low < 3.2, 'lávka se pod krokem prověsí');
});

test('cesta přes víc plošin: ze země přes dílnu na lesní plošinu a průlezem nahoru, kolem nábytku', () => {
 const s = world(), dest = P.get(s, 'pl3');
 s.world.stock.shelf = 2; P.applyItem(s, {op: 'place', type: 'shelf', pl: 'pl1', col: 3, row: 1, rot: 1});
 const plan = W.plan(s, {level: 0, x: 2, z: 3}, {level: 2, x: P.get(s, 'pl2').rect[0] + .3, z: P.get(s, 'pl2').rect[1] + .3});
 assert.deepEqual(plan.filter(x => x.transit).map(x => [x.transit.from, x.transit.to]), [[0, 1], [1, 2]]);
 const a = {level: 0, x: 2, y: 0, z: 3};
 const target = {level: 3, x: (dest.rect[0] + dest.rect[2]) / 2 + .6, z: dest.rect[3] - .3};
 assert.ok(run(s, a, target) > 0, 'dojde'); assert.equal(a.level, 3); assert.ok(Math.abs(a.y - dest.y) < 1e-9);
 assert.ok(Math.hypot(a.x - target.x, a.z - target.z) < .45);
 // zpět na zem
 assert.ok(run(s, a, {level: 0, x: 1, z: 2}) > 0); assert.equal(a.level, 0); assert.equal(a.y, 0);
});

test('nedosažitelný cíl: nepostavená plošina nebo uzavřená paluba', () => {
 const s = world(); const p = P.found(s, {tree: 'mid:2', y: 3.2, mode: 'center', w: 3.5, d: 3.5, link: {from: 'ground'}});
 assert.equal(W.plan(s, {level: 0, x: 0, z: 0}, {level: P.get(s, p.id).n, x: 0, z: 0}), null);
 const a = {level: 0, x: 0, y: 0, z: 0}; assert.equal(W.go(s, a, {level: P.get(s, p.id).n, x: 0, z: 0}, .1), false); assert.equal(a.moving, false);
});

test('patro bodu: paluba podle obdélníku a výšky, jinak země', () => {
 const s = world(), v = P.get(s, 'pl2');
 assert.equal(W.levelAt(s, [(v.rect[0] + v.rect[2]) / 2, v.y, v.rect[1] + .2]), 2);
 assert.equal(W.levelAt(s, [(v.rect[0] + v.rect[2]) / 2, 0, v.rect[1] + .2]), 0);
});

test('lávka je pochozí: u začátku krok po lávce vstoupí, jde se po ní, dá se zastavit a vrátit, na konci je postava na druhé plošině', () => {
 const s = world(), t = W.transits(s, 1).find(x => x.kind === 'bridge'), ux = t.end[0] - t.start[0], uz = t.end[2] - t.start[2], L = Math.hypot(ux, uz);
 const a = {level: 1, x: t.start[0] - ux / L * .3, z: t.start[2] - uz / L * .3, y: 3.2};
 assert.equal(W.bridgeEnter(s, a, -ux / L * .05, -uz / L * .05), false, 'směrem od lávky se na ni nevstoupí');
 assert.equal(W.bridgeEnter(s, a, uz / L * .05, -ux / L * .05), false, 'bokem podél okraje taky ne');
 assert.equal(W.bridgeEnter(s, a, ux / L * .05, uz / L * .05), true, 'krokem k lávce na ni vstoupí');
 for (let i = 0; i < 8; i++) W.bridgeStep(a, ux * .04, uz * .04); // krok = 4 % délky lávky
 assert.ok(a.wbridge && a.wbridge.u > 0 && a.wbridge.u < 1, 'uprostřed lávky'); assert.ok(a.y < 3.2, 'lávka se prověsí'); assert.equal(a.level, 1);
 const u = a.wbridge.u; W.bridgeStep(a, 0, 0); assert.equal(a.wbridge.u, u, 'bez pohybu stojí');
 for (let i = 0; i < 200 && a.wbridge; i++) W.bridgeStep(a, -ux / L * .1, -uz / L * .1); assert.equal(a.level, 1, 'zpět na dílnu'); assert.equal(a.wbridge, null);
 W.bridgeEnter(s, a, ux / L * .05, uz / L * .05); for (let i = 0; i < 400 && a.wbridge; i++) W.bridgeStep(a, ux / L * .1, uz / L * .1);
 assert.equal(a.level, 2, 'na druhé plošině'); assert.deepEqual([a.x, a.z], [t.end[0], t.end[2]]);
});

test('kdo se probudí v nábytku, dojde ven; místo ke spánku se posune na volné', () => {
 const s = world(), v = P.get(s, 'pl1');
 s.world.stock.saw = 1; const r = P.applyItem(s, {op: 'place', type: 'saw', pl: 'pl1', col: 3, row: 3, rot: 0, force: true}); assert.ok(r.ok, r.reason);
 const w = P.get(s, 'pl1'), it = w.items.find(i => i.type === 'saw'), x = v.rect[0] + (it.col + .5) * P.CELL, z = v.rect[1] + (it.row + .5) * P.CELL;
 assert.equal(W.free(w, x, z), false); const q = W.nearFree(w, x, z); assert.equal(W.free(w, ...q), true);
 const a = {level: 1, x, y: v.y, z}; assert.ok(run(s, a, {level: 0, x: 2, z: 3}) > 0, 'dojde k žebříku a na zem'); assert.equal(a.level, 0);
});

test('regál postavený na Martu mezi postele a sud: přeleze ho a dojde ke kozlíku', () => {
 const s = {world: P.fresh(), inv: {}, flags: {}}, put = (type, col, row, rot = 0) => { s.world.items.push({id: 'q' + s.world.items.length, type, pl: 'pl1', col, row, rot}); s.world.rev = (s.world.rev | 0) + 1; };
 put('fire', 3, 0); put('saw', 3, 3); put('martaCot', 0, 3); put('playerCot', 1, 3); put('shelf', 2, 4); put('shelf', 5, 0, 1); put('barrel', 3, 2);
 const a = {level: 1, x: -2.23, y: 3.2, z: -1.07}; assert.equal(W.free(P.get(s, 'pl1'), a.x, a.z), false);
 assert.ok(run(s, a, {level: 1, x: -1.23, z: -.82}) > 0); assert.ok(Math.hypot(a.x + 1.23, a.z + .82) < .1);
 const b = {level: 1, x: -2.23, y: 3.2, z: -1.57}; // volná buňka, ale zavřená mezi nábytkem
 assert.ok(run(s, b, {level: 1, x: -1.23, z: -.82}) > 0);
});
