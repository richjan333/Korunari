// Test návrháře plošin (E5): pravidla v build.js (Node) a ve hře: stavění, podpora, zřícení, save, host, ovládání myší.
// Spuštění: python3 server.py 18099 & ; node tests/build.cjs [url]
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

// --- pravidla (Node) ---
{
  const KB = require('../build.js');
  const T = [[0, 0], [6, 0], [12, 0], [6, 6], [0, 20], [3, 20], [6, 20], [9, 20], [3, 23]];
  const W = KB.make(T, () => false), st = { pcs: [], floor: { 1: new Set() } };
  ok(W.canBeam(st, 1, 0, 0, 6, 0) === null, 'trám mezi dvěma kmeny jde');
  ok(/dlouhý/.test(W.canBeam(st, 1, 0, 0, 12, 0)), 'trám delší než 8 m nejde');
  ok(/kotvu/.test(W.canBeam(st, 1, 0, 0, 3, 3)), 'trám s volným koncem nejde');
  ok(JSON.stringify(KB.COST.beam(6)) === '{"log":3}' && KB.COST.beam(5).log === 3, 'cena: 1 kláda za (začaté) 2 m');
  // max 4 trámy na strom: strom (3,20) má sousedy 0,6,(3,23) a ještě sloup
  st.pcs.push({ i: 1, t: 'post', lv: 1, x: 3, z: 15 });
  let i = 2; for (const [x, z] of [[0, 20], [6, 20], [3, 23], [3, 15]]) st.pcs.push({ i: i++, t: 'beam', lv: 1, x0: 3, z0: 20, x1: x, z1: z });
  st.pcs.push({ i: 50, t: 'post', lv: 1, x: 3, z: 25 });
  ok(/4 trámy/.test(W.canBeam(st, 1, 3, 20, 3, 25) || ''), 'strom unese nejvýš 4 trámy');
  st.pcs.length = 0;
  // řetěz: strom (0,0) → trám A → B → C → D (bez kotvy na druhé straně kromě dalšího trámu) – ukotvení přes ≤3 trámy
  st.pcs.push({ i: 1, t: 'beam', lv: 1, x0: 0, z0: 0, x1: 6, z1: 0 });
  st.pcs.push({ i: 2, t: 'post', lv: 1, x: 3, z: 6 });
  ok(W.canBeam(st, 1, 3, 0, 3, 6) === null, 'trám z bodu jiného trámu ke sloupu jde');
  st.pcs.push({ i: 3, t: 'beam', lv: 1, x0: 3, z0: 0, x1: 3, z1: 6 });
  // podlaha: u trámu podepřená, konzola max 2 buňky
  const s1 = W.support(st, 1);
  ok(W.canFloor(st, 1, 1, 0, s1) === null && /podpory/.test(W.canFloor(st, 1, 1, 4, s1)), 'podlaha jde jen do 1 m od trámu');
  for (const k of ['3,1', '3,2', '4,2']) st.floor[1].add(k);
  const s2 = W.support(st, 1);
  ok(s2.dist.get('3,1') === 0 && s2.dist.get('4,2') === 1 && W.canFloor(st, 1, 5, 2, s2) === null, 'buňky u kolmého trámu podepřené, konzola o 2 buňky jde');
  st.floor[1].clear(); for (const k of ['6,-1', '7,-1', '8,-1']) st.floor[1].add(k);
  const s3 = W.support(st, 1);
  ok(s3.dist.get('6,-1') === 0 && s3.dist.get('7,-1') === 1 && s3.dist.get('8,-1') === 2, 'konzola začíná u trámu');
  ok(W.canFloor(st, 1, 9, -1, s3) !== null, 'konzola delší než 2 buňky nejde');
  // zřícení: odstranění trámu 1 shodí trám 3 (visí na něm) a podlahu
  st.floor[1].clear(); for (const k of ['2,0', '2,3', '3,3']) st.floor[1].add(k);
  const c = W.collapse(st, { pc: 1 });
  ok(c.pcs.join() === '3' && c.cells[1].length === 3, 'zřícení: bez trámu spadne i trám na něm a podlaha (' + JSON.stringify(c) + ')');
  const c2 = W.collapse(st, { pc: 3 });
  ok(c2.pcs.length === 0 && c2.cells[1].sort().join() === '2,3,3,3', 'zřícení: bez kolmého trámu spadne jen jeho podlaha');
  const e = KB.floorEnc(new Set(['-5,3', '10,-60', '120,60'])), d = KB.floorDec(e);
  ok(d.size === 3 && d.has('-5,3') && d.has('120,60'), 'podlaha: bitmapa do savu tam a zpět');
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
const fr = p => p.pg.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  // zamčeno bez skladu
  const L = await player(b, 'Lea', { v: 5, caps: 0, items: [], q: 20, built: { plat: 1, mill: 1 }, px: 0, pz: 9, lv: 0 });
  await L.pg.goto(URL); await L.pg.click('#bPlay'); await fr(L);
  ok(!(await L.pg.isVisible('#bBuild')), 'bez skladu je návrhář zamčený');
  await L.ctx.close();

  const items = Array(8).fill('log');
  const A = await player(b, 'Adam', { v: 5, caps: 0, items, store: Array(10).fill('plank').concat(Array(10).fill('log')), q: 20, time: 20,
    built: { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1 }, px: 0, pz: 1.6, lv: 1 });
  await A.pg.goto(URL); await A.pg.click('#bPlay'); await fr(A);
  ok(await A.pg.isVisible('#bBuild'), 's pilou a skladem je tlačítko Stavět');
  // trám od kmene (-3.8,3.8) ke kmeni (-7.3,2.4), sloup a trám od středu prvního trámu ke sloupu
  const r1 = await A.pg.evaluate(() => {
    const d = __dbg, S = d.S, logs = () => S.items.filter(i => i === 'log').length + S.store.filter(i => i === 'log').length;
    const l0 = logs();
    const okA = d.applyOp({ op: 'beam', lv: 1, x0: -3.8, z0: 3.8, x1: -7.3, z1: 2.4 });
    const okP = d.applyOp({ op: 'post', lv: 1, x: -6, z: 7.5 });
    const okB = d.applyOp({ op: 'beam', lv: 1, x0: -5.55, z0: 3.1, x1: -6, z1: 7.5 });
    const bad = d.opWhy({ op: 'beam', lv: 1, x0: -3.8, z0: 3.8, x1: -15, z1: 9 });
    return { okA, okP, okB, bad, used: l0 - logs(), n: S.pcs.length };
  });
  ok(r1.okA && r1.okP && r1.okB && r1.n === 3, 'postaven trám, sloup a navazující trám');
  ok(r1.used === 2 + 3 + 3 && /dlouhý|kotvu/.test(r1.bad), 'cena se strhla z batohu i skladu (' + r1.used + ' klád), dlouhý trám nejde');
  // podlaha u trámu, chodí se po ní
  const r2 = await A.pg.evaluate(() => {
    const d = __dbg, out = [];
    for (const [cx, cz] of [[-5, 3], [-6, 3], [-6, 4], [-6, 5], [-6, 6]]) out.push(d.applyOp({ op: 'floor', lv: 1, cx, cz }));
    const far = d.opWhy({ op: 'floor', lv: 1, cx: -10, cz: 9 });
    return { out, far, walk: d.KW.walkable(1, -5.5, 3.5) && d.KW.walkable(1, -5.6, 6.5) && d.KW.walkable(1, -5.01, 3.5), fl: d.FLOOR[1].size };
  });
  ok(r2.out.every(Boolean) && r2.fl === 5, 'položeno 5 buněk podlahy');
  ok(/podpory/.test(r2.far), 'podlaha daleko od trámu nejde (bez podpory)');
  ok(r2.walk, 'po nové podlaze se dá chodit (walkable)');
  // hráč přejde z plošiny na novou podlahu
  const walked = await A.pg.evaluate(async () => { const P = __dbg.P; P.x = -3.9; P.z = 3.5; await new Promise(r => setTimeout(r, 100)); P.x = -5.5; P.z = 3.5; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return P.lv === 1 && Math.abs(P.x + 5.5) < .05; });
  ok(walked, 'hráč stojí na nové podlaze v patře 1');
  ok(await A.pg.evaluate(() => __dbg.LVG[1].children.some(o => o.isInstancedMesh && o.count === 5)), 'podlaha je InstancedMesh ve skupině patra 1');

  // zřícení: zbourat první trám → spadne navazující trám a podlaha, hráč na ní spadne a ztratí zdraví
  const r3 = await A.pg.evaluate(async () => {
    const d = __dbg, S = d.S, P = d.P; P.x = -5.5; P.z = 6.5; P.hp = 5;
    const beam = S.pcs.find(p => p.t === 'beam' && p.x0 === -3.8);
    const col = d.BW.collapse({ pcs: S.pcs, floor: d.FLOOR }, { pc: beam.i });
    d.applyOp({ op: 'del', i: beam.i });
    for (let k = 0; k < 10; k++) await new Promise(r => requestAnimationFrame(r));
    return { colN: col.pcs.length + (col.cells[1] || []).length, pcs: S.pcs.length, fl: d.FLOOR[1].size, piles: S.piles.map(p => p.it.length), lv: P.lv, hp: P.hp };
  });
  ok(r3.colN === 6 && r3.pcs === 1 && r3.fl === 0, 'zřícení: spadl trám a 5 buněk podlahy, sloup stojí (' + JSON.stringify(r3) + ')');
  ok(r3.piles.length === 1 && r3.piles[0] >= 2, 'dole je hromádka s polovinou surovin');
  ok(r3.lv === 0 && r3.hp === 4, 'hráč spadl o patro níž a ztratil 1 zdraví');
  // hromádku sebrat
  const took = await A.pg.evaluate(async () => { const S = __dbg.S, P = __dbg.P, p = S.piles[0], n0 = S.items.length; P.x = p.x + .3; P.z = p.z; await new Promise(r => setTimeout(r, 600)); return [S.piles.length, S.items.length - n0]; });
  ok(took[0] === 0 && took[1] > 0, 'hromádka se dá sebrat (' + took[1] + ' kusů)');

  // ovládání myší: B, nástroj Podlaha, klik na buňku u nového trámu
  await A.pg.evaluate(() => { const d = __dbg, P = d.P; P.lv = 1; P.y = d.KW.DY; P.x = 0; P.z = 1.6; d.applyOp({ op: 'beam', lv: 1, x0: -3.8, z0: 3.8, x1: -7.3, z1: 2.4 }); });
  await A.pg.keyboard.press('b');
  ok(await A.pg.isVisible('#bpal'), 'klávesa B otevře paletu stavění');
  await A.pg.click('#bpal >> text=Podlaha');
  await A.pg.waitForTimeout(1500); // kamera dojede za hráčem
  const sp = await A.pg.evaluate(() => __dbg.scr(-4.5, __dbg.KW.DY, 3.5));
  await A.pg.mouse.move(sp[0], sp[1]); await fr(A);
  ok(/cena/.test(await A.pg.textContent('#bwhy')), 'duch ukazuje cenu nad podepřenou buňkou');
  await A.pg.mouse.click(sp[0], sp[1]); await fr(A);
  ok(await A.pg.evaluate(() => __dbg.FLOOR[1].has('-5,3')), 'klik myší položí podlahu');
  await A.pg.keyboard.press('b');
  ok(!(await A.pg.isVisible('#bpal')), 'B zavře paletu');

  // save a znovunačtení
  await A.pg.evaluate(() => dispatchEvent(new Event('beforeunload')));
  const sv = await A.pg.evaluate(() => JSON.parse(localStorage.getItem('kor_pAdam_1')));
  ok(sv.pcs.length === 2 && typeof sv.floor[1] === 'string', 'díly i podlaha jsou v savu');

  // host ve světě zakladatele staví přes zakladatele
  await A.pg.click('#bNet'); await A.pg.click('text=Založit místnost'); await A.pg.waitForSelector('#netCode');
  const code = (await A.pg.textContent('#netCode')).trim(); await A.pg.click('#netBox >> text=Zavřít');
  const B = await player(b, 'Bara', { v: 5, caps: 0, items: [], q: 0, built: {} });
  await B.pg.goto(URL + '?room=' + code); await B.pg.click('text=Připojit');
  await B.pg.waitForFunction(() => window.__dbg && __dbg.GUEST && __dbg.FLOOR[1] && __dbg.FLOOR[1].has('-5,3'), null, { timeout: 15000 }).catch(() => {});
  ok(await B.pg.evaluate(() => __dbg.GUEST && __dbg.FLOOR[1].has('-5,3') && __dbg.KW.walkable(1, -4.5, 3.5)), 'host dostal seznam dílů (revize pcr)');
  await B.pg.evaluate(() => { __dbg.S.items.push('plank'); __dbg.buildOp({ op: 'floor', lv: 1, cx: -6, cz: 3 }); });
  await A.pg.waitForFunction(() => __dbg.FLOOR[1].has('-6,3'), null, { timeout: 6000 }).catch(() => {});
  ok(await A.pg.evaluate(() => __dbg.FLOOR[1].has('-6,3')), 'stavba hosta proběhla u zakladatele');
  await B.pg.waitForFunction(() => __dbg.FLOOR[1].has('-6,3'), null, { timeout: 6000 }).catch(() => {});
  ok(await B.pg.evaluate(() => __dbg.FLOOR[1].has('-6,3') && __dbg.pcsVer === __dbg.S.pcr), 'host má novou podlahu a sedí mu revize');

  await b.close();
  console.log(fails ? fails + ' chyb' : 'vše prošlo');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
