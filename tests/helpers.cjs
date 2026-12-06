// Test pomocníků přes patra (E8): cesty A* se spojnicemi, lezení místo teleportu, noční útěk, plošiny z návrháře, kopání.
// Spuštění: python3 server.py 18099 & ; node tests/helpers.cjs [url]
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

// --- cesty v Node ---
{
  const KW = require('../world.js');
  KW.setRects(1, 'a', [[-4.3, 4.3, -4.3, 4.3]]); KW.setRects(1, 'b', [[10, 14, 0, 4]]);
  const lad = { typ: 'ladder', a: { lv: 0, x: 0, z: 7.1 }, b: { lv: 1, x: 0, z: 3.4 }, pts: [[0, 0, 6.6], [0, 4.65, 4.3]], cost: () => 4 };
  const r1 = KW.route({ lv: 0, x: 5, z: 10 }, { lv: 1, x: 2, z: -2 }, [lad], KW.walkable, new Map());
  ok(r1 && r1.map(s => s.k).join() === 'walk,link,walk' && r1[1].up, 'route: na plošinu přes žebřík');
  ok(KW.route({ lv: 0, x: 5, z: 10 }, { lv: 1, x: 12, z: 2 }, [lad], KW.walkable, new Map()) === null, 'route: nepropojená plošina nemá cestu');
  const lad2 = { typ: 'ladder', a: { lv: 0, x: 11.5, z: 5 }, b: { lv: 1, x: 11.5, z: 3.5 }, pts: [], cost: () => 4 };
  const st2 = { typ: 'stairs', a: { lv: 0, x: 12.5, z: 9 }, b: { lv: 1, x: 12.5, z: 3.5 }, pts: [], cost: () => 1 };
  const r3 = KW.route({ lv: 0, x: 12.5, z: 12 }, { lv: 1, x: 12, z: 2 }, [lad, lad2, st2], KW.walkable, new Map());
  ok(r3 && r3.find(s => s.k === 'link').l === st2, 'route: levnější spojnice (schody) vyhrává');
  const r4 = KW.route({ lv: 1, x: 2, z: 2 }, { lv: 0, x: 5, z: 12 }, [lad], KW.walkable, new Map());
  ok(r4 && r4[r4.length - 2].k === 'link' && r4[r4.length - 2].up === false, 'route: dolů po žebříku');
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
  return { ctx, pg, name };
}
// záznam polohy pomocníka po snímcích, dokud f() nevrátí true (nebo timeout)
const track = (p, setup, until, ms) => p.pg.evaluate(async ([setup, until, ms]) => {
  const h = __dbg.HPS[0]; (new Function('h', 'd', setup))(h, __dbg); const rec = [], t0 = performance.now();
  while (performance.now() - t0 < ms) { await new Promise(r => requestAnimationFrame(r)); rec.push([+h.x.toFixed(2), +h.y.toFixed(2), +h.z.toFixed(2), h.lv | 0]); if ((new Function('h', 'd', 'return ' + until))(h, __dbg)) break; }
  return rec;
}, [setup, until, ms]);

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(' ') : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const built = { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1, shop: 1, walk: 1, exW: 1, bedW1: 1 };
  const A = await player(b, 'Adam', { v: 5, caps: 0, items: [], q: 20, time: 20, built, helpers: 1, looks: [[0xff8a1f, 0xffffff, 0xd9a07a, 0xffd23a]],
    lift: Array(30).fill('log'), mill: { i: 40, o: 40 }, shop: { i: 0, o: 40 }, store: Array(30).fill('plank').concat(Array(30).fill('log'), Array(4).fill('wire'), Array(2).fill('iron')), px: 3, pz: 12, lv: 0 });
  await A.pg.goto(URL); await A.pg.click('#bPlay'); await A.pg.waitForTimeout(500);

  // šrot do skladu: pomocník leze po žebříku (žádný teleport), šrot vysype do skladu a vrátí se dolů
  const sc0 = await A.pg.evaluate(() => __dbg.S.store.filter(i => i === 'scrap').length); // dílna si šrot ze skladu bere, počítá se i S.shop.i
  const rec = await track(A, "h.x=1;h.z=9;h.y=0;h.lv=0;h.rt=null;h.s='go';h.it='scrap';h.c=4;h.n=null;h.job='scrap';d.S.shop.i=0;d.S.shop.o=40;", "h.lv===0&&d.S.store.filter(i=>i==='scrap').length+d.S.shop.i>=" + (sc0 + 4) + "&&!h.rt", 40000);
  const mid = rec.filter(r => r[1] > .5 && r[1] < 4.2), jump = rec.some((r, i) => i && Math.hypot(r[0] - rec[i - 1][0], r[2] - rec[i - 1][2]) > 1.5);
  ok(mid.length > 3 && mid.every(r => Math.abs(r[0]) < .2), 'pomocník leze po příběhovém žebříku (' + mid.length + ' snímků mezi patry)');
  ok(!jump, 'pomocník se nikam neteleportuje');
  ok(await A.pg.evaluate(n => __dbg.S.store.filter(i => i === 'scrap').length + __dbg.S.shop.i >= n, sc0 + 4) && rec[rec.length - 1][3] === 0, 'šrot je ve skladu a pomocník je zpátky dole');

  // noční útěk do postele po cestě
  const nrec = await track(A, "h.x=2;h.z=10;h.y=0;h.lv=0;h.rt=null;h.s='find';h.c=0;d.S.time=112;", "h.up", 40000);
  ok(nrec.some(r => r[1] > .5 && r[1] < 4.2) && await A.pg.evaluate(() => __dbg.HPS[0].up && __dbg.HPS[0].lv === 1), 'v noci jde pomocník do postele po žebříku');
  await A.pg.evaluate(() => { __dbg.S.time = 160 + 20; });
  await A.pg.waitForFunction(() => !__dbg.HPS[0].up, null, { timeout: 5000 }).catch(() => {});

  // plovoucí plošina z návrháře jen se žebříkem: pomocník dojde nahoru
  const fr = await A.pg.evaluate(async () => {
    const d = __dbg, A = o => d.applyOp(o);
    A({ op: 'beam', lv: 1, x0: 9.4, z0: -2.9, x1: 3.8, z1: -3.8 });
    for (const [cx, cz] of [[6, -4], [6, -5], [7, -4], [7, -5]]) A({ op: 'floor', lv: 1, cx, cz });
    const ok0 = A({ op: 'piece', t: 'ladder', lv: 0, cx: 6, cz: -5 });
    const h = d.HPS[0]; h.rt = null; h.lv = 0; h.y = 0; h.x = 6; h.z = -9; h.s = 'x'; h.job = 'test';
    return { ok0, go: d.hGo(h, 1, 7.5, -3.5, 'test', () => { h.s = 'arrived'; }) };
  });
  ok(fr.go, 'cesta na plošinu z návrháře existuje (přes žebřík)');
  await A.pg.waitForFunction(() => __dbg.HPS[0].s === 'arrived', null, { timeout: 30000 }).catch(() => {});
  ok(await A.pg.evaluate(() => { const h = __dbg.HPS[0]; return h.s === 'arrived' && h.lv === 1 && Math.hypot(h.x - 7.5, h.z + 3.5) < .3; }), 'pomocník došel na plovoucí plošinu');

  // kopání pod zemí: šachta, nic jiného na práci → pomocník kope a nosí výnos do skladu
  const d0 = await A.pg.evaluate(() => {
    const d = __dbg, h = d.HPS[0]; delete d.S.built.shop; d.S.shop.i = 40;
    const sw = d.opWhy({ op: 'piece', t: 'shaft', lv: 0, cx: 11, cz: -7 }); d.applyOp({ op: 'piece', t: 'shaft', lv: 0, cx: 11, cz: -7 });
    h.rt = null; h.lv = 0; h.y = 0; h.x = 3; h.z = 10; h.s = 'find'; h.c = 0; h.job = null; h.load = [];
    return { dug: d.DUG[-1].size, store: d.S.store.length, sw };
  });
  await A.pg.waitForFunction(n => __dbg.DUG[-1].size >= n + 3, d0.dug, { timeout: 45000 }).catch(() => {});
  const d1 = await A.pg.evaluate(() => ({ dug: __dbg.DUG[-1].size, job: __dbg.HPS[0].job, sup: [...__dbg.DUG[-1]].every(k => { const [x, z] = k.split(',').map(Number); return __dbg.ugSupported(-1).has(k); }) }));
  ok(d1.job === 'dig' && d0.dug === 4 && d1.dug >= d0.dug + 3, 'pomocník kope pod zemí (' + d0.dug + ' → ' + d1.dug + ' buněk, ' + d0.sw + ', úkol ' + d1.job + ')');
  ok(d1.sup, 'pomocník kope jen vyztužené buňky');
  await A.pg.waitForFunction(n => __dbg.S.store.length > n, d0.store, { timeout: 60000 }).catch(() => {});
  ok(await A.pg.evaluate(n => __dbg.S.store.length > n, d0.store), 'výnos z kopání skončil ve skladu');

  // skryté waypointy: přes řeku jen po mostě (navTo i hGo), bez mostu cesta není
  const nv = await A.pg.evaluate(() => {
    const d = __dbg, h = d.HPS[0], sim = (tx, tz) => { let maxX = -1e9, n = 0; for (let i = 0; i < 1500 && Math.hypot(h.x - tx, h.z - tz) > .5; i++, n++) { d.navTo(h, tx, tz, 3.3, 1 / 30); maxX = Math.max(maxX, h.x); } return [Math.hypot(h.x - tx, h.z - tz) < .6, n]; };
    const keep = { job: h.job, s: h.s }; h.job = 'test'; h.s = 'x'; h.rt = null; h.lv = 0; h.y = 0;
    d.S.built.bridge = 1; h.x = 12; h.z = 16; const a = sim(34, 16);
    const p1 = d.KW.navPath(12, 16, 34, 16), viaBridge = p1 && p1.some(q => q[0] > 18 && q[0] < 26 && Math.abs(q[1]) < 2.5);
    delete d.S.built.bridge; d.navSync(); const p2 = d.KW.navPath(12, 16, 34, 16);
    d.S.built.bridge = 1; d.navSync(); h.x = 12; h.z = 16; const r = d.hGo(h, 0, 34, -14, 'test', () => { });
    const rt = r && h.rt.steps[0].pts.length > 1; h.rt = null; delete d.S.built.bridge; d.navSync(); Object.assign(h, keep);
    return { arrived: a[0], frames: a[1], viaBridge, noBridge: p2, routeHasWaypoints: rt };
  });
  ok(nv.arrived && nv.viaBridge, 'pomocník dojde přes řeku po mostě po skrytých bodech (' + JSON.stringify(nv) + ')');
  ok(nv.noBridge === null, 'bez mostu cesta přes řeku není');
  ok(nv.routeHasWaypoints, 'hGo na zemi plánuje cestu přes waypointy');

  // brambory: pomocník sklidí zahrádku a donese úrodu do truhly na zemi (sklad na zemi), bez truhly na plošinu
  const pt = await A.pg.evaluate(async () => {
    const d = __dbg, h = d.HPS[0], np = () => d.S.store.filter(i => i === 'potato').length;
    d.S.built.garden = 1; d.S.garden.n = 8; d.applyOp({ op: 'piece', t: 'chest', lv: 0, cx: -5, cz: 0, r: 0 });
    h.rt = null; h.lv = 0; h.y = 0; h.x = 1; h.z = 9; h.s = 'find'; h.job = null; h.load = []; h.c = 0; h.it = null; h.n = null; h.dg = null;
    const p0 = np(), seen = { harvest: 0, lvMax: 0 };
    for (let i = 0; i < 400 && np() < p0 + 4; i++) { await new Promise(r => setTimeout(r, 100)); if (h.txt === 'Sklízím brambory') seen.harvest++; seen.lvMax = Math.max(seen.lvMax, h.lv | 0); }
    const r1 = { got: np() - p0, garden: d.S.garden.n, near: Math.hypot(h.x + 4.5, h.z - .5) < 1.6, harvest: seen.harvest, lvMax: seen.lvMax };
    // bez truhly nese nahoru do skladu na plošině
    const ch = d.S.pcs.find(c => c.t === 'chest' && c.lv === 0); d.applyOp({ op: 'del', i: ch.i });
    const p1 = np(); for (let i = 0; i < 500 && np() < p1 + 4; i++) { await new Promise(r => setTimeout(r, 100)); seen.lvMax = Math.max(seen.lvMax, h.lv | 0); }
    return Object.assign(r1, { got2: np() - p1, up: seen.lvMax, garden2: d.S.garden.n, c: h.c, it: h.it });
  });
  ok(pt.got === 4 && pt.garden === 4 && pt.harvest > 0 && pt.near && pt.lvMax === 0, 'pomocník sklidí 4 brambory a donese je do truhly na zemi bez lezení (' + JSON.stringify(pt) + ')');
  ok(pt.got2 === 4 && pt.up === 1 && pt.garden2 === 0, 'bez truhly nese brambory do skladu na plošině');
  ok(!pt.c && pt.it !== 'potato', 'po donášce pomocník nic nenese');

  // nouzový teleport: v noci pod zemí bez šachty (žádná cesta) → rovnou do postele
  const em = await A.pg.evaluate(async () => {
    const d = __dbg, h = d.HPS[0], sh = d.S.pcs.find(p => p.t === 'shaft');
    h.rt = null; h.lv = -1; h.y = -d.KW.DY; h.x = 11.5; h.z = -6.5; h.s = 'find'; h.job = null; h.load = []; h.dg = null;
    d.applyOp({ op: 'del', i: sh.i }); d.S.time = 160 * 2 + 112;
    // první snímek: z podzemí cesta není → nouzově ven; pak v noci po žebříku do postele
    for (let i = 0; i < 300 && !h.up; i++) await new Promise(r => setTimeout(r, 100));
    return [h.up, h.lv, h.txt, !!h.rt, h.job, d.night, d.S.time];
  });
  ok(em[0] === true && em[1] === 1, 'bez cesty z podzemí se pomocník nouzově přenese ven a v noci dojde do postele (' + JSON.stringify(em) + ')');

  await b.close();
  console.log(fails ? fails + ' chyb' : 'vše prošlo');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
