// Plošiny na stromech (tree-decks.js): stavba podle stromu/patra/režimu, žebřík (i průlezem), kolize, rozebrání, chůze, migrace savu.
// node --test spikes/prvni-noc/tree-decks.test.cjs
const {test} = require('node:test'); const a = require('node:assert/strict');
const C = require('./campaign.js'), TD = require('./tree-decks.js'), T = require('./trees.js'), G = require('./construction-graph.js'), BL = require('./base-layout.js');
const mk = (inv = {}, d2 = {}) => ({day: 5, level: 4, x: -1, y: 6.35, z: -3, inv: {prkna: 40, klady: 20, hrebiky: 20, ...inv},
 d2: {...C.fresh(), deck2: true, playerDeck: true, bridgeWest: true, bridgeFar: true, bridgeEast: true, ...d2}});
const TOP = {tree: 'main', y: 8.6, mode: 'center', w: 3, d: 3};
const MARTA = {tree: 'mid:2', y: 6.8, mode: 'center', w: 2.5, d: 2.5};

test('Lano, návrh a stavba mají pevné pořadí a materiál se zaplatí až po potvrzení stavby', () => {
 const s = mk({prkna: 0}), inv = {...s.inv};
 a.match(TD.applyDraft(s, {op:'plan', ...TOP}).reason, /přivaž lano/);
 a.equal(TD.applyDraft(s, {op:'rope', ...TOP}).ok, true);
 a.match(TD.applyDraft(s, {op:'construct'}).reason, /potvrď návrh/);
 a.match(TD.applyDraft(s, {op:'plan', ...MARTA}).reason, /stromě a patře/);
 a.ok(TD.applyDraft(s, {op:'plan', ...TOP}).ok);
 a.deepEqual(s.inv, inv);
 a.equal(TD.view(s).length, 0);
 a.match(TD.applyDraft(s, {op:'construct'}).reason, /Chybí/);
 s.inv.prkna = 40;
 const restored = JSON.parse(JSON.stringify(s)); TD.migrate(restored);
 a.equal(restored.d2.treeDeckDraft.plan.mode, 'center');
 const r = TD.applyDraft(restored, {op:'construct'}); a.ok(r.ok, r.reason);
 a.equal(restored.inv.prkna, 40 - r.cost.prkna);
 a.equal(TD.view(restored).length, 1);
 a.equal(TD.applyDraft(restored, {op:'construct'}).ok, false);
});

test('Lano má dosah, zamkne jediný strom a lze je zrušit beze ztráty zásob', () => {
 const s = mk(), inv = {...s.inv};
 a.match(TD.applyDraft(s, {op:'rope', tree:'mid:0', y:99}).reason, /skutečný strom/);
 a.match(TD.applyDraft({...s,x:40}, {op:'rope', ...TOP}).reason, /blíž/);
 a.ok(TD.applyDraft(s, {op:'rope', ...TOP}).ok);
 a.match(TD.applyDraft(s, {op:'rope', ...TOP}).reason, /dokonči nebo zruš/);
 a.ok(TD.applyDraft(s, {op:'cancel'}).ok);
 a.deepEqual(s.inv, inv); a.equal(TD.draftOf(s), undefined);
});

test('Stavba nad mou plošinou: průlez (svislý žebřík) z Mé plošiny, utratí přesně cenu, záznam v d2.treeDecks, nové patro 13', () => {
 const s = mk(), pv = TD.check(s, {op: 'build', ...TOP}); a.ok(pv.ok, pv.reason);
 a.equal(pv.parent, 4); a.equal(pv.hatch, true); a.equal(pv.parentName, 'Moje plošina');
 const [foot, top] = pv.ladder; a.deepEqual([foot[0], foot[2]], [top[0], top[2]], 'svislý'); a.equal(foot[1], 6.35); a.equal(top[1], 8.6);
 a.ok(top[0] > pv.rect[0] && top[0] < pv.rect[2] && top[2] > pv.rect[1] && top[2] < pv.rect[3], 'průlez uvnitř paluby');
 for (const p of pv.supports) a.ok(Math.hypot(top[0] - p.x, top[2] - p.z) >= p.r + .55 - 1e-9, 'průlez není v díře kmene');
 const inv = {...s.inv}, r = TD.apply(s, {op: 'build', ...TOP}); a.ok(r.ok); a.equal(r.id, 'p1'); a.equal(r.level, TD.LEVEL_BASE);
 for (const k of ['prkna', 'klady', 'hrebiky']) a.equal(s.inv[k], inv[k] - (pv.cost[k] | 0));
 a.equal(s.d2.treeDecks.length, 1); a.equal(s.d2.treeDecks[0].hatch, true); a.equal(s.d2.treeDeckSerial, 1);
 const v = TD.byLevel(s, 13); a.equal(v.y, 8.6); a.deepEqual(v.rect, pv.rect); a.equal(TD.levelAt(s, [T.tree('main').x + 1, 8.6, T.tree('main').z]), 13);
 a.equal(TD.levelAt(s, [T.tree('main').x + 1, 6.35, T.tree('main').z]), null);
 const route = G.route(s, 1, 13); a.ok(route.ok); a.deepEqual(route.steps.map(x => x.id), ['ladder:marta', 'ladder:player', 'ladder:treeDeck:p1']);
});

test('Žebřík kolem okraje: plošina na smrku u Marty vede žebřík z Martiny plošiny k okraji (ne průlezem)', () => {
 const s = mk(), r = TD.check(s, {op: 'build', ...MARTA}); a.ok(r.ok, r.reason); a.equal(r.parent, 2); a.equal(r.hatch, false);
 const [foot, top] = r.ladder; a.ok(Math.hypot(foot[0] - top[0], foot[2] - top[2]) > .5, 'šikmý žebřík'); a.equal(foot[1], 4.55);
 const [l, b, rr, f] = BL.decks.marta.rect; a.ok(foot[0] > l && foot[0] < rr && foot[2] > b && foot[2] < f, 'pata na Martině plošině');
});

test('Zamítnutí s důvodem: před 4. dnem, chybí materiál (kolik), lávka pod plošinou, překryv s jinou plošinou, bez přístupu, limit počtu', () => {
 const early = mk(); early.day = 3; a.match(TD.check(early, {op: 'build', ...TOP}).reason, /4\. dne/);
 const poor = mk({prkna: 1, klady: 0, hrebiky: 0}), p = TD.check(poor, {op: 'build', ...TOP}); a.equal(p.ok, false); a.match(p.reason, /Chybí .*prk.*kl.*hřeb/);
 a.equal(TD.apply(poor, {op: 'build', ...TOP}).ok, false); a.equal(poor.inv.prkna, 1); a.equal(poor.d2.treeDecks, undefined);
 a.match(TD.check(mk(), {op: 'build', tree: 'mid:1', y: 5, mode: 'center', w: 2.5, d: 2.5}).reason, /lávka/);
 const s = mk(); TD.apply(s, {op: 'build', ...TOP}); a.match(TD.check(s, {op: 'build', ...TOP, mode: 'corner', w: 2, d: 2, side: 1}).reason, /Plošina na stromě/);
 a.match(TD.check(mk(), {op: 'build', tree: 'mid:9', y: 3.2, mode: 'center', w: 2.5, d: 2.5}).reason, /žebřík/);
 a.match(TD.check(mk(), {op: 'build', ...TOP, y: 7.5}).reason, /nemá v této výšce patro/);
 const full = mk(); full.d2.treeDecks = [1, 2, 3, 4].map(i => ({id: `p${i}`})); a.match(TD.check(full, {op: 'build', ...TOP}).reason, /nejvýš 4/);
});

test('Řetěz plošin: z plošiny na stromě vede průlez na další patro; rozebrání rodiče nejde, dítěte ano (prkna napůl, klády celé)', () => {
 const s = mk(); const r1 = TD.apply(s, {op: 'build', ...MARTA}); a.ok(r1.ok, r1.reason);
 const up = {tree: 'mid:2', y: 8.6, mode: 'center', w: 2.5, d: 2.5}, r2 = TD.apply(s, {op: 'build', ...up}); a.ok(r2.ok, r2.reason);
 a.equal(r2.parent, r1.level); a.equal(r2.hatch, true); a.equal(r2.level, 14);
 a.match(TD.check(s, {op: 'remove', id: r1.id}).reason, /další plošinu/);
 const inv = {...s.inv}, c2 = s.d2.treeDecks[1].cost, rm = TD.apply(s, {op: 'remove', id: r2.id}); a.ok(rm.ok);
 a.deepEqual(rm.refund, {prkna: Math.floor(c2.prkna / 2), klady: c2.klady, hrebiky: 0}); a.equal(s.inv.prkna, inv.prkna + Math.floor(c2.prkna / 2)); a.equal(s.inv.klady, inv.klady + c2.klady); a.equal(s.inv.hrebiky, inv.hrebiky);
 a.ok(TD.check(s, {op: 'remove', id: r1.id}).ok); a.equal(TD.apply(s, {op: 'remove', id: r2.id}).ok, false, 'dvakrát nejde');
 // nové id se neopakuje
 const r3 = TD.apply(s, {op: 'build', ...up}); a.equal(r3.id, 'p3'); a.equal(r3.level, 14);
});

test('Rozebrání nejde, když na plošině stojíš nebo po žebříku lezeš', () => {
 const s = mk(); const r = TD.apply(s, {op: 'build', ...TOP}); s.level = r.level; a.match(TD.check(s, {op: 'remove', id: r.id}).reason, /slez/);
 s.level = 4; s.upperClimb = {t: .5, down: false, wing: r.level}; a.match(TD.check(s, {op: 'remove', id: r.id}).reason, /slez/);
 s.upperClimb = null; a.ok(TD.check(s, {op: 'remove', id: r.id}).ok); a.match(TD.check(s, {op: 'remove', id: 'p99'}).reason, /nestojí/);
});

test('Chůze: zůstane na palubě a mimo kmen (kmen odstrčí), i při dlouhém kroku', () => {
 const s = mk(); TD.apply(s, {op: 'build', ...TOP}); const v = TD.byLevel(s, 13), t = T.tree('main');
 let [x, z] = [v.rect[0] + .3, t.z]; for (let i = 0; i < 40; i++) { [x, z] = TD.walk(v, x, z, .1, 0); a.ok(Math.hypot(x - t.x, z - t.z) >= t.r + .22 - 1e-6, 'mimo kmen'); }
 [x, z] = TD.walk(v, x, z, 20, 20); a.ok(x <= v.rect[2] && z <= v.rect[3] && x >= v.rect[0] && z >= v.rect[1]);
 const st = {...s, level: 13, x: v.ladder[1][0], y: 8.6, z: v.ladder[1][2]}; a.ok(TD.validPlayer(st)); a.equal(TD.validPlayer({...st, y: 3}), false); a.equal(TD.validPlayer({...st, level: 15}), false);
 a.ok(TD.validPlayer({...st, level: 4}), 'jiné patro neřeší');
});

test('Migrace savu: poškozené a duplicitní záznamy pryč, osiřelá plošina vrátí materiál jednou, hráč na zmizelé plošině → dílna; opakovaně beze změny', () => {
 const s = mk(); const r1 = TD.apply(s, {op: 'build', ...MARTA}), r2 = TD.apply(s, {op: 'build', tree: 'mid:2', y: 8.6, mode: 'center', w: 2.5, d: 2.5});
 const good = JSON.parse(JSON.stringify(s.d2.treeDecks));
 s.d2.treeDecks = [...good, {...good[0]}, {id: 'x', tree: 'main'}, null, {...good[0], id: 'p7', level: 99}];
 TD.migrate(s); a.deepEqual(s.d2.treeDecks, good, 'jen platné, bez duplicit'); const once = JSON.stringify(s); TD.migrate(s); a.equal(JSON.stringify(s), once);
 // rodič zmizel (např. poškozený záznam) → dítě pryč s vratkou; hráč stál na dítěti → dílna
 s.d2.treeDecks = [{...good[1]}]; s.level = good[1].level; [s.x, s.y, s.z] = good[1].ladder[1]; const inv = {...s.inv}; TD.migrate(s);
 a.deepEqual(s.d2.treeDecks, []); a.equal(s.inv.prkna, inv.prkna + Math.floor(good[1].cost.prkna / 2)); a.equal(s.inv.klady, inv.klady + good[1].cost.klady);
 a.equal(s.level, 1); a.deepEqual([s.x, s.y, s.z], BL.decks.workshop.ladder[1]); const after = JSON.stringify(s); TD.migrate(s); a.equal(JSON.stringify(s), after);
 // starý save bez pole: nic se nepřidá
 const old = mk(); TD.migrate(old); a.equal(old.d2.treeDecks, undefined);
 a.ok(r1.ok && r2.ok);
});
