// Test patra (etapy E0/E1): mřížka pater, walkable() místo onDeck, skupiny LVG, žebřík jako spojnice.
// Spuštění: python3 server.py 18099 & ; node tests/world.cjs [url]
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

// --- čistý world.js v Node ---
{
  const KW = require('../world.js');
  KW.setRects(1, 't', [[-1.5, 2.25, 0, 1]]);
  ok(KW.walkable(1, 0, .5) && KW.walkable(1, -1.4, .5) && KW.walkable(1, 2.2, .99), 'world.js: uvnitř obdélníku se dá chodit');
  ok(!KW.walkable(1, -1.5, .5) && !KW.walkable(1, 2.25, .5) && !KW.walkable(1, 0, 0) && !KW.walkable(1, 0, 1), 'world.js: okraj je otevřený interval');
  ok(KW.walkable(0, 99, 99) && !KW.walkable(2, 0, .5), 'world.js: zem chodná všude, patro 2 prázdné');
  KW.setRects(1, 't', null);
  ok(!KW.walkable(1, 0, .5), 'world.js: smazání podlahy');
  KW.addLink({ id: 'l', a: { lv: 0, x: 1, z: 2 }, b: { lv: 1, x: 3, z: 4 }, pts: [[1, 0, 2.5], [1, KW.DY, 3.5]] });
  const up = KW.climbPath(KW.link('l'), true, 0, 0), dn = KW.climbPath(KW.link('l'), false, 9, 9);
  ok(JSON.stringify(up.pts) === JSON.stringify([[0, 0, 0], [1, 0, 2.5], [1, KW.DY, 3.5], [3, KW.DY, 4]]) && up.to === 1, 'world.js: cesta po žebříku nahoru');
  ok(JSON.stringify(dn.pts) === JSON.stringify([[9, KW.DY, 9], [1, KW.DY, 3.5], [1, 0, 2.5], [1, 0, 2]]) && dn.to === 0, 'world.js: cesta po žebříku dolů');
  KW.FOREST.build([{ x: 0, z: 0 }, { x: 1, z: 0 }]);
  ok(KW.FOREST.at(0, 0) > 0 && KW.FOREST.at(30, 30) === 0, 'world.js: hustota lesa');
  // světelná mapa (light.js)
  const L = require('../light.js').make(KW);
  KW.FOREST.build([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }, { x: 0, z: -1 }]);
  ok(L.update(0, 0, 0) && !L.update(.5, .5, 0), 'light.js: přepočet jen při změně');
  const d = L.cell(0, 0), cl = L.cell(20, 20);
  ok(cl === 1 && Math.abs(d - .65) < .01, 'light.js: paseka 1.0, hustý les ve dne 0.65 (' + d + ')');
  L.update(0, 0, 1);
  ok(Math.abs(L.cell(0, 0) - .4) < .01 && L.cell(20, 20) === 1, 'light.js: v noci les 0.4');
  for (const [x, z] of [[0, 0], [1, 0], [0, 1], [-1, 0]]) KW.FOREST.tree(x, z, -1);
  L.dirty = true; L.update(0, 0, 1);
  ok(L.cell(0, 0) > .8, 'light.js: po skácení stromů je světleji (' + L.cell(0, 0) + ')');
  L.update(30, 0, 1);
  ok(L.x0 === 30 - L.N / 2 && L.cell(0, 0) !== null, 'light.js: okno se posune za hráčem');
  // viditelnost (E3)
  {
    const LA = require('../light.js');
    for (let z = -1; z <= 1; z++) KW.setFlags(0, 3, z, KW.F.BLOCK_SIGHT);
    const V = LA.make(KW); KW.FOREST.build([]);
    V.update(.5, .5, 0, 0, []);
    ok(V.visible(2.5, .5) && V.visible(3.5, .5) && !V.visible(6.5, .5) && V.visible(6.5, 8.5), 'fov: zeď blokuje výhled, vedle ní je vidět');
    ok(V.visible(.5, 20.5) && !V.visible(.5, 23.5) && V.alpha(.5, 20.5) === 255, 'fov: ve dne dosah 22 m');
    V.update(.5, .5, 1, 0, []);
    ok(V.visible(.5, 6.5) && !V.visible(.5, 8.5) && V.alpha(.5, 15.5) === 128 && V.alpha(.5, 40.5) === 0, 'fov: v noci 7 m, dál prozkoumáno / neprozkoumáno');
    V.update(.5, .5, 1, 0, [{ x: 30.5, z: .5 }]);
    ok(V.visible(32.5, .5), 'fov: výhled parťáka se sčítá');
    const sv = V.saveExp(), W = LA.make(KW); W.loadExp(sv);
    ok(typeof sv[0] === 'string' && W.explored(0, .5, 15.5) && W.explored(0, 30.5, 5.5) && !W.explored(0, 60.5, 40.5), 'prozkoumáno: RLE + base64 tam a zpět (' + sv[0].length + ' znaků)');
    const u = new Uint8Array(5000); for (let i = 0; i < 5000; i++) u[i] = (i * 7919 % 13) < 4 ? 1 : 0;
    const d = LA.rleDec(LA.rleEnc(u), new Uint8Array(5000));
    ok(u.every((v, i) => v === d[i]), 'RLE: náhodná bitmapa beze ztrát');
    for (let z = -1; z <= 1; z++) KW.GRID[0].delete(3 * 1024 + z);
  }
  // světla (E4)
  {
    const LA = require('../light.js'); KW.FOREST.build([]);
    for (let z = -3; z <= 3; z++) KW.setFlags(0, 12, z, KW.F.BLOCK_LIGHT | KW.F.BLOCK_SIGHT);
    const V = LA.make(KW), FC = [1, .6, .3];
    V.setLight('f', { on: true, x: 10.5, z: .5, lv: 0, r: 8, col: FC, I: 1, fl: 1 });
    V.setLight('a', { on: true, x: -10.5, z: .5, lv: 0, r: 5, col: [1, 1, 1], I: 1 });
    V.setLight('b', { on: true, x: -10.5, z: 10.5, lv: 0, r: 5, col: [1, 1, 1], I: 1 });
    V.setLight('c', { on: true, x: 0.5, z: 3.5, lv: 1, r: 6, col: [1, 1, 1], I: 1, dyn: 1 });
    V.update(.5, .5, 1, 0, []);
    ok(V.lcalc === 2, 'světla: nejvýš 2 přepočty za snímek (' + V.lcalc + ')');
    V.update(.5, .5, 1, 0, []); V.update(.5, .5, 1, 0, []);
    ok(V.lightAt(10.5, .5, 0) > .9 && V.lightAt(9.5, 3.5, 0) > 0 && V.lightAt(14.5, .5, 0) === 0, 'světla: za zdí je stín');
    ok(V.light(10.5, .5, 0)[3] > .9 && V.light(-10.5, .5, 0)[0] > .9 && V.light(.5, 3.5, 1)[0] > .9 && V.light(.5, 3.5, 0)[0] === 0, 'světla: blikající v alfě, stálé v RGB, patro 1 zvlášť');
    ok(V.visible(10.5, .5) && V.visible(-10.5, 10.5) && !V.visible(-10.5, -10.5), 'světla: osvětlená místa jsou v noci vidět i za dosahem 7 m, tmavá ne');
    V.setLight('c', { on: true, x: 3.5, z: 3.5, lv: 1, r: 6, col: [1, 1, 1], I: 1, dyn: 1 }); V.update(.5, .5, 1, 0, []);
    ok(V.lcalc === 1 && V.light(3.5, 3.5, 1)[0] > .9, 'světla: pohyblivé světlo se přepočte po změně buňky');
    V.setLight('f', { on: false }); V.update(.5, .5, 1, 0, []);
    ok(V.lightAt(10.5, .5, 0) === 0 && !V.visible(10.5, .5), 'světla: zhasnuté světlo nesvítí ani nepřidává výhled');
    for (let z = -3; z <= 3; z++) KW.GRID[0].delete(12 * 1024 + z);
  }
  ok(KW.lvOfY(0) === 0 && KW.lvOfY(4.5) === 1 && KW.lvOfY(4.0) === 0 && KW.lvOfY(10) === 2 && KW.lvOfY(-.7) === 0 && KW.lvOfY(-4) === -1, 'world.js: patro podle výšky');
}

async function player(b, name, save) {
  const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
  await ctx.addInitScript(([name, save]) => {
    if (sessionStorage.getItem('t_init')) return;
    sessionStorage.setItem('t_init', '1');
    const id = 'p' + name;
    localStorage.setItem('kor_profiles', JSON.stringify([{ id, name }]));
    localStorage.setItem('kor_' + id + '_1', JSON.stringify(save));
    localStorage.setItem('kor_active', 'kor_' + id + '_1');
  }, [name, save]);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => { console.log('[' + name + '] pageerror', e.message); fails++; });
  return { ctx, pg, name };
}

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(' ') : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const built = { fire: 1, plat: 1, exW: 1, exN: 1, walk: 1, hut: 1, lift: 1, mill: 1, kuse: 1, bedW1: 1 };
  const A = await player(b, 'Adam', { v: 4, caps: 0, items: [], q: 20, built, px: 0, pz: 1.6, lv: 1, time: 20, helpers: 1, looks: [[0xff8a1f, 0xffffff, 0xd9a07a, 0xffd23a]] });
  await A.pg.goto(URL);
  await A.pg.click('#bPlay');
  await A.pg.waitForTimeout(800);

  // walkable(1,…) musí vracet přesně totéž co staré onDeck
  const r = await A.pg.evaluate(() => {
    const S = __dbg.S, KW = __dbg.KW;
    const inR = (x, z, a, b) => x > a[0] && x < a[1] && z > b[0] && z < b[1];
    const onDeck = (x, z) => (S.built.plat && Math.abs(x) < 4.3 && Math.abs(z) < 4.3) || (S.built.exW && (inR(x, z, [-7.3, -4.1], [-.72, .72]) || inR(x, z, [-12, -7.2], [-2.4, 2.4]))) || (S.built.exN && (inR(x, z, [-.72, .72], [-7.3, -4.1]) || inR(x, z, [-2.4, 2.4], [-12, -7.2]))) || (S.built.walk && ((x > 4.1 && x < 8.8 && Math.abs(z) < .72) || (x > 8.6 && x < 15.35 && Math.abs(z) < 3.35)));
    let n = 0, bad = [], yes = 0;
    const xs = [], zs = [];
    for (let x = -14; x <= 17; x += .05) xs.push(+x.toFixed(2));
    for (let z = -14; z <= 6; z += .05) zs.push(+z.toFixed(2));
    for (const v of [-12, -7.3, -7.2, -4.3, -4.1, -2.4, -.72, .72, 2.4, 4.1, 4.3, 8.6, 8.8, 15.35, -3.35, 3.35]) { xs.push(v); zs.push(v); }
    for (const x of xs) for (const z of zs) { n++; const o = !!onDeck(x, z), w = KW.walkable(1, x, z); if (o) yes++; if (o !== w && bad.length < 5) bad.push([x, z, o, w]); }
    return { n, bad, yes };
  });
  ok(r.bad.length === 0 && r.yes > 1000, 'walkable(1,…) = staré onDeck v ' + r.n + ' bodech (' + r.yes + ' chodných)' + (r.bad.length ? ' ' + JSON.stringify(r.bad) : ''));

  // skupiny pater
  const lv = await A.pg.evaluate(() => {
    const { LVG, KW } = __dbg, scene = LVG[0].parent;
    const stray = scene.children.filter(o => !o.userData.lvg && !o.userData.dyn && !o.isLight && (o.isMesh || o.isGroup)).length;
    const n = {}; for (const k in LVG) n[k] = LVG[k].children.length;
    // podlaha plošiny (deska 9×0.3×9 ve výšce 4.5) je v patře 1
    const floor = LVG[1].children.some(o => o.isMesh && o.geometry.parameters && o.geometry.parameters.width === 9 && o.geometry.parameters.depth === 9);
    return { stray, n, floor, trunks: LVG[0].children.length > 50 && LVG[2].children.length >= 16 };
  });
  ok(lv.stray === 0, 've scéně nezůstaly neroztříděné statické objekty (' + lv.stray + ')');
  ok(lv.floor, 'podlaha plošiny je ve skupině patra 1');
  ok(lv.n[2] >= 16 && lv.n[1] >= 16, 'koruny obřích smrků v patře 2, kmeny i v patře 1 (' + JSON.stringify(lv.n) + ')');

  // žebřík jako spojnice: dolů a zase nahoru
  await A.pg.evaluate(() => { const P = __dbg.P; P.x = 0; P.z = 3.4; });
  await A.pg.waitForFunction(() => __dbg.P.lv === 0 && !__dbg.P.climb, null, { timeout: 8000 }).catch(() => {});
  ok(await A.pg.evaluate(() => __dbg.P.lv === 0 && Math.abs(__dbg.P.z - 7.1) < .01 && __dbg.P.y === 0), 'slezl po žebříku dolů na (0, 7.1)');
  await A.pg.evaluate(() => { const P = __dbg.P; P.x = 3; P.z = 9; P.lock = false; });
  await A.pg.waitForTimeout(400);
  await A.pg.evaluate(() => { const P = __dbg.P; P.x = 0; P.z = 7.1; });
  await A.pg.waitForFunction(() => __dbg.P.lv === 1 && !__dbg.P.climb, null, { timeout: 8000 }).catch(() => {});
  ok(await A.pg.evaluate(() => __dbg.P.lv === 1 && Math.abs(__dbg.P.z - 3.4) < .01 && __dbg.P.y === __dbg.KW.DY), 'vylezl po žebříku nahoru na (0, 3.4)');

  // E1: patra nad hráčem skrytá, pod ním ztmavená
  const v1 = await A.pg.evaluate(() => ({ L: Object.fromEntries(Object.entries(__dbg.LVG).map(([k, g]) => [k, g.visible])), view: __dbg.CUT.uLvView.value }));
  ok(v1.L[0] && v1.L[1] && !v1.L[2] && v1.view === 1, 'nahoře: patro 2 skryté, patro 0 ztmavené (' + JSON.stringify(v1) + ')');
  // přesun dolů: patro 1 se během ~0,3 s rozpustí
  const fade = await A.pg.evaluate(() => new Promise(res => {
    const P = __dbg.P, rec = []; P.climb = null; P.lv = 0; P.y = 0; P.x = 2; P.z = 9;
    const t0 = performance.now();
    const f = () => { rec.push([performance.now() - t0, __dbg.lvShow, __dbg.LVG[1].visible, __dbg.CUT.uLvFL.value, __dbg.CUT.uLvFade.value]); if (performance.now() - t0 < 900) requestAnimationFrame(f); else res(rec); };
    requestAnimationFrame(f);
  }));
  const mid = fade.filter(r => r[1] > .02 && r[1] < .98);
  const end = fade[fade.length - 1];
  ok(mid.length > 0 && mid.every(r => r[2] && r[3] === 1 && r[4] > 0 && r[4] < 1), 'dole: patro 1 se rozpouští ditherem (' + mid.length + ' snímků přechodu)');
  // herní čas přechodu je 0,3 s, ale dt je omezené na 0,05 s/snímek: na pomalém swiftshaderu měříme snímky (≤ 8), na GPU čas (≤ 0,45 s)
  ok(end[1] === 0 && !end[2] && (fade.findIndex(r => r[1] === 0) <= 8 || (fade.find(r => r[1] === 0) || [1e9])[0] <= 450), 'dole: patro 1 je po přechodu skryté a přechod trvá ~0,3 s' + (end[1] === 0 && !end[2] ? '' : ' ' + JSON.stringify(fade.map(r => r.map(v => typeof v === 'number' ? +v.toFixed(2) : v)))));
  ok(await A.pg.evaluate(() => __dbg.CUT.uLvView.value === 0 && !__dbg.LVG[2].visible && __dbg.LVG[0].visible), 'dole: zem bez ztmavení');
  // pomocník na plošině je ze země skrytý
  const hv = await A.pg.evaluate(async () => {
    const h = __dbg.HPS[0]; if (!h) return null; const fr = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    h.y = __dbg.KW.DY; await fr(); const up = h.g.visible; h.y = 0; await fr(); return [up, h.g.visible];
  });
  ok(hv && hv[0] === false && hv[1] === true, 'pomocník na vyšším patře je skrytý, na zemi vidět (' + JSON.stringify(hv) + ')');

  // E2: světelná mapa ve hře
  const lm = await A.pg.evaluate(async () => {
    const { KL, KW, nodes, P } = __dbg, fr = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    P.x = 2; P.z = 9; await fr();
    const clear = KL.cell(1, 9);
    // nejhustší místo s živým stromem v okně
    let best = null, bv = 9; for (const n of nodes) if (n.type === 'tree' && n.alive && KL.cell(n.x, n.z) !== null) { const v = KL.cell(n.x, n.z); if (v < bv) { bv = v; best = n; } }
    return { clear, dense: bv, x: best.x, z: best.z, uv: __dbg.CUT.uLMR.value.toArray(), N: KL.N };
  });
  ok(lm.clear === 1 && lm.dense < .85, 'světelná mapa: u základny 1.0, v lese tmavší (' + lm.dense.toFixed(2) + ')');
  ok(lm.uv[2] === 1 / lm.N, 'světelná mapa je v uniformu shaderu');
  // sekání stromu hráčem zesvětlí jeho okolí
  const chop = await A.pg.evaluate(async x => {
    // strom, kde les ještě není nasycený (jinak skácení jednoho stromu jas nezmění)
    const { KL, nodes, P, S } = __dbg; const n = nodes.find(q => q.type === 'tree' && q.alive && KL.cell(q.x, q.z) > .7 && KL.cell(q.x, q.z) < 1);
    const before = KL.cell(n.x, n.z); S.items.length = 0; n.hp = 1; P.x = n.x + n.r + .5; P.z = n.z;
    for (let i = 0; i < 80 && n.alive; i++) await new Promise(r => setTimeout(r, 100));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return [n.alive, before, KL.cell(n.x, n.z)];
  });
  ok(!chop[0] && chop[2] > chop[1], 'po skácení stromu je místo světlejší (' + chop[1].toFixed(2) + ' → ' + chop[2].toFixed(2) + ')');

  // E3: viditelnost ve hře
  const e3 = await A.pg.evaluate(async () => {
    const { KL, P } = __dbg, fr = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    P.x = 2; P.z = 9; await fr();
    __dbg.spawnE('dog', 3.5, 9); const near = __dbg.E[__dbg.E.length - 1];
    __dbg.spawnE('dog', 2, 40); const far = __dbg.E[__dbg.E.length - 1];
    await fr();
    const Ls = __dbg.loots, r = { me: KL.alpha(2, 9), nearV: near.g.visible, farV: far.g.visible };
    r.lootHidden = Ls.some(L => L.av && !KL.visible(L.x, L.z)) && Ls.every(L => !L.mkr.visible || KL.visible(L.x, L.z));
    near.dead = far.dead = true; near.g.parent.remove(near.g); far.g.parent.remove(far.g);
    return r;
  });
  ok(e3.me === 255, 'hráč stojí ve viditelné buňce');
  ok(e3.nearV === true && e3.farV === false, 'nepřítel blízko je vidět, daleko mimo výhled ne');
  ok(e3.lootHidden === true, 'nálezy mimo výhled jsou skryté');
  await A.pg.evaluate(() => dispatchEvent(new Event('beforeunload')));
  ok(await A.pg.evaluate(() => { const j = JSON.parse(localStorage.getItem('kor_pAdam_1')); const W = { exp: j.exp }; return !!(W.exp && typeof W.exp[0] === 'string' && W.exp[0].length > 10); }), 'prozkoumaná mapa je v savu');

  // E4: světla ve hře (noc)
  await A.pg.evaluate(() => { const P = __dbg.P, S = __dbg.S; S.time = 108; P.lv = 0; P.y = 0; P.x = 4.2; P.z = 17; P.climb = null; });
  await A.pg.waitForFunction(() => __dbg.KL.lightAt(4.2, 6.2, 0) > .5, null, { timeout: 5000 }).catch(() => {});
  ok(await A.pg.evaluate(() => __dbg.KL.lightAt(4.2, 6.2, 0) > .5 && __dbg.KL.light(4.2, 6.2, 0)[3] > .3), 'oheň svítí v noci do mapy');
  ok(await A.pg.evaluate(() => __dbg.KL.visible(4.2, 6.2) && Math.hypot(4.2 - __dbg.P.x, 6.2 - __dbg.P.z) > 8), 'osvětlené ohniště je vidět i za nočním dosahem');
  // louč: postavit za 1 kládu
  await A.pg.evaluate(() => { const P = __dbg.P, S = __dbg.S; S.items.length = 0; S.items.push('log'); P.x = __dbg.TORCH[0]; P.z = __dbg.TORCH[1]; });
  await A.pg.waitForFunction(() => __dbg.S.built.torch && __dbg.KL.lightAt(__dbg.TORCH[0], __dbg.TORCH[1], 0) > .5, null, { timeout: 8000 }).catch(() => {});
  ok(await A.pg.evaluate(() => !!__dbg.S.built.torch && __dbg.KL.lightAt(__dbg.TORCH[0], __dbg.TORCH[1], 0) > .5), 'louč se dá postavit a svítí');
  // mrtvoláci se vyhýbají světlu ohně: hráč stojí u ohně, mrtvolák nedojde
  const zd = await A.pg.evaluate(async () => {
    const P = __dbg.P; P.x = 4.2; P.z = 6.9; P.hp = 5;
    __dbg.spawnE('zombie', 4.2, 15); const z = __dbg.E[__dbg.E.length - 1]; let mn = 99;
    for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 100)); mn = Math.min(mn, Math.hypot(z.x - 4.2, z.z - 6.2)); }
    const r = [mn, z.dead, P.hp]; z.dead = true; if (z.g.parent) z.g.parent.remove(z.g); return r;
  });
  ok(zd[0] > 2.5 && zd[0] < 8, 'mrtvolák se zastaví na okraji světla ohně (nejblíž ' + zd[0].toFixed(1) + ' m)');
  // čelovka na plošině svítí v patře 1
  await A.pg.evaluate(() => { const P = __dbg.P; __dbg.S.built.lamp = 1; P.lv = 1; P.y = __dbg.KW.DY; P.x = 0; P.z = 1.6; });
  await A.pg.waitForFunction(() => { const l = __dbg.KL.light(0, 1.6, 1); return l && l[0] > .5; }, null, { timeout: 5000 }).catch(() => {});
  ok(await A.pg.evaluate(() => { const l = __dbg.KL.light(0, 1.6, 1); return l && l[0] > .5; }), 'čelovka svítí na plošině (patro 1)');
  await A.pg.evaluate(() => { const P = __dbg.P, S = __dbg.S; delete S.built.lamp; S.time = 20; P.lv = 0; P.y = 0; P.x = 2; P.z = 9; });

  // stromy mezi hráčem a kamerou se usekají na pahýl
  const cut = await A.pg.evaluate(async () => {
    const d = __dbg, P = d.P; P.lv = 0; P.y = 0; P.x = .8; P.z = .8; P.climb = null;
    await new Promise(r => setTimeout(r, 900));
    const f = (x, z) => d.GIANTP.find(g => g.x === x && g.z === z);
    const front = f(3.8, 3.8), back = f(-3.8, -3.8), r = { front: front.f, frontVis: front.g2.visible, frontH: front.t0.scale.y, back: back.f, backVis: back.g2.visible };
    P.x = 2; P.z = 9; await new Promise(r => setTimeout(r, 900));
    r.spr = d.SPR.filter(t => t.cut > .9).length; return r;
  });
  ok(cut.front === 1 && !cut.frontVis && cut.frontH < .3 && cut.back === 0 && cut.backVis, 'obří smrk před hráčem je useknutý na pahýl, za hráčem celý (' + JSON.stringify(cut) + ')');
  ok(cut.spr > 0, 'malé smrky před hráčem jsou useknuté (' + cut.spr + ')');

  // bez postavené plošiny se v patře 1 chodit nedá
  const B = await player(b, 'Bara', { v: 4, caps: 0, items: [], q: 0, built: {} });
  await B.pg.goto(URL);
  ok(await B.pg.evaluate(() => !__dbg.KW.walkable(1, 0, 0) && !__dbg.KW.walkable(1, 12, 0)), 'bez staveb je patro 1 prázdné');
  ok(await B.pg.evaluate(() => __dbg.KL.explored(0, 0, 0) && __dbg.KL.explored(0, 2, 20) && !__dbg.KL.explored(0, -30, -30)), 'starý save bez mapy: okolí základny je prozkoumané');

  // host ve světě zakladatele: buildAll ze snímku zapíše podlahy do mřížky
  await A.pg.click('#bNet');
  await A.pg.click('text=Založit místnost');
  await A.pg.waitForSelector('#netCode');
  const code = (await A.pg.textContent('#netCode')).trim();
  await A.pg.click('#netBox >> text=Zavřít');
  await B.pg.goto(URL + '?room=' + code);
  await B.pg.click('text=Připojit');
  await B.pg.waitForFunction(() => window.__dbg && __dbg.GUEST && __dbg.S.built.walk, null, { timeout: 15000 }).catch(() => {});
  ok(await B.pg.evaluate(() => __dbg.GUEST && __dbg.KW.walkable(1, 0, 0) && __dbg.KW.walkable(1, 12, 0) && __dbg.KW.walkable(1, -9.6, 0) && !__dbg.KW.walkable(1, 0, 6)), 'host: podlahy zakladatele jsou v mřížce');
  // ostatní hráči na vyšším patře jsou skrytí (lokálně podle patra každého klienta)
  const lab = () => B.pg.evaluate(() => { const e = [...document.querySelectorAll('.bub.net')].find(x => x.textContent.startsWith('Adam')); return e ? e.style.display !== 'none' : null; });
  await A.pg.evaluate(() => { const P = __dbg.P; P.lv = 1; P.y = __dbg.KW.DY; P.x = 0; P.z = 1.6; });
  await B.pg.waitForTimeout(1500);
  const hidUp = await lab();
  await A.pg.evaluate(() => { const P = __dbg.P; P.lv = 0; P.y = 0; P.x = 2; P.z = 9; });
  await B.pg.waitForTimeout(1500);
  ok(hidUp === false && await lab() === true, 'host nevidí zakladatele na plošině, na zemi ano');
  // sjednocený výhled: zakladatel vidí, kam se dívá host
  await B.pg.evaluate(() => { const P = __dbg.P; P.x = -20; P.z = 0; });
  await A.pg.waitForFunction(() => __dbg.KL.visible(-20, 0), null, { timeout: 5000 }).catch(() => {});
  ok(await A.pg.evaluate(() => __dbg.KL.visible(-20, 0) && !__dbg.KL.visible(-20, 30)), 'zakladatel vidí okolí hosta (sjednocený výhled)');

  await b.close();
  console.log(fails ? fails + ' chyb' : 'vše prošlo');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
