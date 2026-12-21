'use strict';
const {test} = require('node:test');
const a = require('node:assert/strict');
const C = require('./campaign.js'), B = require('./beams.js'), F = require('./floors.js'), S = require('./spans.js');
const state = () => ({day: 5, level: 5, x: -4.6, y: 3.05, z: 2.5, inv: {klady: 30, prkna: 100, hrebiky: 100, plachty: 10}, d2: {...C.fresh(), deck2: true, playerDeck: true, bridgeWest: true, bridgeFar: true, bridgeEast: true}});
function floor() { const s = state(), b = B.apply(s, {op: 'build', a: 'beam:west-up', b: 'beam:far-up'}); a.ok(b.ok, b.reason); const f = F.apply(s, {op: 'build', beam: b.id}); a.ok(f.ok, f.reason); return {s, id: f.id}; }
const inv = s => [s.inv.klady, s.inv.prkna, s.inv.plachty];
const delta = (s, before) => inv(s).map((x, i) => x - before[i]);

test('Nafouknutá cena střechy se při migraci vrátí nejvýš jednou a kanonicky', () => {
 for (const cost of [{klady:9, prkna:9, plachty:9}, {klady:2, prkna:3, plachty:1}, {klady:2, prkna:2, plachty:2}]) {
  const {s} = floor(); s.d2.floors[0].roof = {cost}; const before = inv(s);
  F.migrate(s); a.deepEqual(delta(s, before), [2,2,1]); a.equal(s.d2.floors[0].roof, undefined);
  F.migrate(s); a.deepEqual(delta(s, before), [2,2,1]);
 }
});

test('Chybějící trám a nafouknutá cena: úplná oprava jen jednou, rozebrání vrací polovinu', () => {
 const {s} = floor(), floorCost = s.d2.floors[0].cost.prkna;
 s.d2.floors[0].roof = {cost: {klady: 99, prkna: 99, plachty: 99}};
 s.d2.beams = []; const before = inv(s);
 F.migrate(s);
 a.equal(s.d2.floors.length, 0);
 a.deepEqual(delta(s, before), [2, floorCost + 2, 1], 'vratka podlahy a plná kanonická vratka střechy');
 F.migrate(s);
 a.deepEqual(delta(s, before), [2, floorCost + 2, 1], 'další migrace už nic nevrací');
 const manual = floor().s;
 a.ok(F.apply(manual, {op: 'roof'}).ok);
 const beforeRemoval = inv(manual), removed = F.apply(manual, {op: 'unroof'});
 a.ok(removed.ok, removed.reason);
 a.deepEqual(delta(manual, beforeRemoval), [1, 1, 0], 'manuální rozebrání vrací polovinu a žádnou plachtu');
 F.migrate(manual);
 a.deepEqual(delta(manual, beforeRemoval), [1, 1, 0]);
});

test('Skutečně postavená kolizní lávka brání stavbě střechy', () => {
 const {s} = floor();
 const bridge = S.apply(s, {op: 'build', a: 'st:marta:w2', b: 'st:floor:r'});
 a.ok(bridge.ok, bridge.reason);
 a.ok(S.view(s).some(x => x.id === bridge.id));
 const roof = F.check(s, {op: 'roof'});
 a.equal(roof.ok, false); a.match(roof.reason, /koridoru lávky/);
});

test('Skutečná lávka v jiném patře nebrání střeše', () => {
 const {s} = floor(), stations = S.stations(s); let found = false;
 for (let i = 0; i < stations.length; i++) for (let j = i + 1; j < stations.length; j++) {
  const t = structuredClone(s), r = S.apply(t, {op: 'build', a: stations[i].id, b: stations[j].id});
  if (!r.ok) continue;
  const v = F.active(t), posts = F.roofPosts(v), dy = Math.max(r.from[1], r.to[1]);
  const near = posts.some(p => { const dx=r.to[0]-r.from[0], dz=r.to[2]-r.from[2], k=Math.max(0,Math.min(1,((p[0]-r.from[0])*dx+(p[1]-r.from[2])*dz)/(dx*dx+dz*dz))); return Math.hypot(p[0]-r.from[0]-k*dx,p[1]-r.from[2]-k*dz)<.8; });
  if (!near || dy >= v.y - .3) continue;
  found = true; const roof = F.check(t, {op: 'roof'}); a.ok(roof.ok, `${stations[i].id} → ${stations[j].id}: ${roof.reason}`);
 }
 a.ok(found, 'existuje skutečná níže položená lávka pod půdorysem sloupku');
});
