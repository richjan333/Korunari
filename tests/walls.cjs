// Test zdí (E9): pravidla v build.js a world.js (Node) a ve hře: stavba, cena, kolize, dveře, zkrácení před kamerou,
// save, bourání se zřícením, kreslení myší z rohu do rohu.
// Spuštění: python3 server.py 18099 & ; node tests/walls.cjs [url]   (nebo tests/run-all.sh)
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

// --- pravidla (Node) ---
{
  const KB = require('../build.js'), KW = require('../world.js');
  ok(JSON.stringify(KB.wallSegs(0, 0, 3, 0)) === '[{"x":0,"z":0,"d":0},{"x":1,"z":0,"d":0},{"x":2,"z":0,"d":0}]', 'zeď z rohu do rohu = metry po hraně');
  ok(KB.wallSegs(2, 5, 2, 3).length === 2 && KB.wallSegs(2, 5, 2, 3)[0].z === 3, 'zeď jde kreslit i pozpátku');
  ok(/rovně/.test(KB.wallSegs(0, 0, 2, 2)) && /dlouhá/.test(KB.wallSegs(0, 0, 9, 0)) && /krátká/.test(KB.wallSegs(1, 1, 1, 1)), 'šikmá, dlouhá a nulová zeď nejde');
  const W = KB.make([], (lv, x, z) => lv === 1 && x >= -4 && x < 6 && z >= -4 && z < 1);
  const st = { pcs: [], floor: { 1: new Set(['6,0']) } };
  ok(W.canWall(st, 1, -2, -2, 2, -2) === null, 'zeď na příběhové plošině jde');
  ok(W.canWall(st, 1, -4, 0, -4, 1) === null && W.canWall(st, 1, 5, 1, 7, 1) === null, 'zeď na okraji podlahy jde (podlaha z jedné strany)');
  ok(/podlahu/.test(W.canWall(st, 1, 9, 0, 9, 2)), 'zeď ve vzduchu nejde');
  st.pcs.push({ i: 1, t: 'wall', k: 'w', lv: 1, x: 5, z: 1, d: 0 }, { i: 2, t: 'wall', k: 'w', lv: 1, x: 6, z: 1, d: 0 });
  ok(/už zeď/.test(W.canWall(st, 1, 5, 1, 7, 1)), 'dvě zdi na stejné hraně nejdou');
  const c = W.collapse(st, { cell: { lv: 1, cx: 6, cz: 0 } });
  ok(c.pcs.join() === '2', 'zřícení: zeď bez podlahy spadne, sousední na podlaze zůstane (' + JSON.stringify(c) + ')');
  ok(W.canWall(st, 0, 0, 0, 3, 0, () => true) === null && /nestojí/.test(W.canWall(st, 0, 0, 0, 3, 0, (x) => x > 1.6)), 'na zemi rozhoduje hra (překážky)');
  ok(JSON.stringify(KB.COST.wall('win')) === '{"plank":2,"scrap":1}' && KB.COST.wall('door').iron === 1, 'cena okna a dveří');
  KW.setRects(1, 't', [[0, 6, 0, 6]]);
  KW.setWalls([0, 1, 2, 3, 4, 5].map(z => ({ lv: 1, x: 3, z, d: 1 })));
  ok(KW.edgeBlocked(1, 2, 2, 3, 2) && !KW.edgeBlocked(1, 2, 2, 2, 3) && KW.gridPath(1, 1.5, 2.5, 4.5, 2.5, KW.walkable, null) === null, 'pomocník zdí neprojde');
  KW.setWalls([0, 1, 3, 4, 5].map(z => ({ lv: 1, x: 3, z, d: 1 })));
  const gp = KW.gridPath(1, 1.5, 2.5, 4.5, 2.5, KW.walkable, null);
  ok(gp && gp.some(p => p[1] === 2.5 && p[0] === 3.5), 'otvorem (dveřmi) pomocník projde');
  KW.setWalls([]); KW.setRects(1, 't', null);
}

async function player(b, name, save) {
  const ctx = await b.newContext({ viewport: { width: 900, height: 700 } });
  await ctx.addInitScript(([name, save]) => {
    if (sessionStorage.getItem('t_init')) return;
    sessionStorage.setItem('t_init', '1');
    const id = 'p' + name;
    localStorage.setItem('kor_profiles', JSON.stringify([{ id, name }]));
    if (save) localStorage.setItem('kor_' + id + '_1', JSON.stringify(save));
    localStorage.setItem('kor_active', 'kor_' + id + '_1');
  }, [name, save]);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => { console.log('[' + name + '] pageerror', e.message); fails++; });
  return { ctx, pg, name };
}
const fr = (p, n = 2) => p.pg.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(' ') : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const store = Array(40).fill('plank').concat(Array(3).fill('scrap'), Array(2).fill('iron'));
  const A = await player(b, 'Adam', { v: 5, caps: 0, items: [], store, q: 20, time: 20, built: { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1 }, px: 0, pz: 1.6, lv: 1 });
  await A.pg.goto(URL); await A.pg.click('#bPlay'); await fr(A);
  const r1 = await A.pg.evaluate(() => {
    const d = __dbg, S = d.S, n = t => S.items.filter(i => i === t).length + S.store.filter(i => i === t).length, p0 = n('plank');
    const a = d.applyOp({ op: 'wall', k: 'w', lv: 1, x0: -3, z0: 3, x1: 3, z1: 3 });
    const dup = d.opWhy({ op: 'wall', k: 'w', lv: 1, x0: 0, z0: 3, x1: 2, z1: 3 });
    const air = d.opWhy({ op: 'wall', k: 'w', lv: 1, x0: -3, z0: 8, x1: 0, z1: 8 });
    const dr = d.applyOp({ op: 'wall', k: 'door', lv: 1, x0: -3, z0: -1, x1: -3, z1: 0 });
    const wn = d.applyOp({ op: 'wall', k: 'win', lv: 1, x0: 3, z0: 0, x1: 3, z1: 1 });
    return { a, dup, air, dr, wn, walls: S.pcs.filter(p => p.t === 'wall').length, used: p0 - n('plank'), scrap: n('scrap'), iron: n('iron'), col: d.WALLS.length, im: d.WALLIM.length };
  });
  ok(r1.a && r1.walls === 8, 'postavena zeď 6 m, dveře a okno (' + r1.walls + ' metrů)');
  ok(r1.used === 12 + 3 + 2 && r1.scrap === 2 && r1.iron === 1, 'cena: 2 prkna za metr, okno +šrot, dveře 3 prkna +železo (' + r1.used + ')');
  ok(/už zeď/.test(r1.dup) && /podlahu/.test(r1.air), 'přes zeď ani do vzduchu stavět nejde');
  ok(r1.col === 7 && r1.im === 1, 'kolize mají zdi i okno, dveře ne (' + r1.col + ')');
  // hráč do zdi narazí, dveřmi projde
  const r2 = await A.pg.evaluate(async () => {
    const d = __dbg, P = d.P, fr = () => new Promise(r => requestAnimationFrame(r));
    P.x = .5; P.z = 2.2; for (let i = 0; i < 50; i++) { P.kz = 5; P.kx = 0; await fr(); } const zWall = P.z;
    P.x = -2.3; P.z = -.5; for (let i = 0; i < 50; i++) { P.kx = -5; P.kz = 0; await fr(); } const xDoor = P.x;
    P.x = 2.3; P.z = .5; for (let i = 0; i < 50; i++) { P.kx = 5; P.kz = 0; await fr(); } const xWin = P.x;
    P.kx = P.kz = 0; return { zWall, xDoor, xWin };
  });
  ok(r2.zWall < 2.65, 'hráč se o zeď zastaví (z=' + r2.zWall.toFixed(2) + ')');
  ok(r2.xDoor < -3.3, 'dveřmi projde (x=' + r2.xDoor.toFixed(2) + ')');
  ok(r2.xWin < 2.65, 'oknem neprojde (x=' + r2.xWin.toFixed(2) + ')');
  // zeď mezi kamerou a hráčem se zkrátí, zeď za hráčem ne
  const r3 = await A.pg.evaluate(async () => {
    const d = __dbg, P = d.P; P.x = 0; P.z = 1.6; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const W1 = d.WALLIM[0];
    d.applyOp({ op: 'wall', k: 'w', lv: 1, x0: 0, z0: -1, x1: 2, z1: -1 });
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const W2 = d.WALLIM[0], cut = W2.list.map((w, k) => [w.z, W2.cut[k]]);
    return { front: cut.filter(c => c[0] === 3).some(c => c[1]), back: cut.filter(c => c[0] === -1).some(c => c[1]), had: !!W1 };
  });
  ok(r3.front && !r3.back, 'zeď před hráčem (blíž kameře) je zkrácená, za hráčem celá');
  await A.pg.evaluate(() => { const P = __dbg.P; P.x = 0; P.z = -1; });
  await fr(A, 30);
  await A.pg.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/walls.png' : '/tmp/walls.png' });
  // save a znovunačtení
  await A.pg.evaluate(() => __dbg.S && window.dispatchEvent(new Event('beforeunload')));
  const nW = await A.pg.evaluate(() => __dbg.S.pcs.filter(p => p.t === 'wall').length);
  await A.pg.reload(); await A.pg.click('#bPlay'); await fr(A, 5);
  const r4 = await A.pg.evaluate(() => ({ n: __dbg.S.pcs.filter(p => p.t === 'wall').length, col: __dbg.WALLS.length, blk: __dbg.KW.edgeBlocked(1, 0, 2, 0, 3) }));
  ok(r4.n === nW && r4.col === nW - 1 && r4.blk, 'zdi přežijí znovunačtení (' + r4.n + ')');
  // bourání vrátí polovinu
  const r5 = await A.pg.evaluate(() => {
    const d = __dbg, S = d.S, n = t => S.items.filter(i => i === t).length + S.store.filter(i => i === t).length, p0 = n('plank');
    const w = S.pcs.find(p => p.t === 'wall' && p.k === 'w'); d.applyOp({ op: 'del', i: w.i });
    return { back: n('plank') - p0, left: S.pcs.filter(p => p.t === 'wall').length };
  });
  ok(r5.back === 1 && r5.left === nW - 1, 'zbouraný metr zdi vrátí 1 prkno');
  // kreslení myší: roh, roh → zeď; pokračuje z konce; Esc ukončí
  await A.pg.evaluate(() => { const d = __dbg; d.P.x = 1; d.P.z = .5; d.bMode(true); d.BLV = 1; d.BUI.tool = 'wall'; d.BUI.a = null; });
  await fr(A, 40);
  const pt = async (x, z) => { const s = await A.pg.evaluate(([x, z]) => __dbg.toScreen(x, 4.65, z), [x, z]); await A.pg.mouse.move(s.x, s.y); await fr(A); await A.pg.mouse.down(); await A.pg.mouse.up(); await fr(A); };
  const before = await A.pg.evaluate(() => __dbg.S.pcs.filter(p => p.t === 'wall').length);
  await pt(-2.1, -2.1); await pt(-2.0, 1.1); await pt(0, 1.1);
  const r6 = await A.pg.evaluate(() => ({ why: __dbg.BUI.why, op: JSON.stringify(__dbg.BUI.op), planks: __dbg.S.store.filter(i => i === 'plank').length + __dbg.S.items.filter(i => i === 'plank').length, n: __dbg.S.pcs.filter(p => p.t === 'wall').length, a: __dbg.BUI.a }));
  ok(r6.n === before + 5 && r6.a && r6.a.x === 0 && r6.a.z === 1, 'myší: roh → roh postaví zeď a kreslí se dál z konce (' + (r6.n - before) + ' m)' + (r6.n === before + 5 ? '' : ' ' + JSON.stringify(r6)));
  await A.pg.keyboard.press('Escape');
  ok(await A.pg.evaluate(() => __dbg.BUI.a === null && __dbg.BUI.on), 'Esc ukončí kreslení zdi, návrhář zůstane otevřený');
  await A.ctx.close(); await b.close();
  console.log(fails ? fails + ' FAIL' : 'vše OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
