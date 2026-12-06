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
  // točité schodiště: v patře nad ním kotva pro trámy a podpora podlahy; když spadne, vezme trámy na něm kotvené
  {
    const st2 = { pcs: [{ i: 1, t: 'beam', lv: 1, x0: 0, z0: 0, x1: 6, z1: 0 }, { i: 2, t: 'spiral', lv: 1, cx: 3, cz: 1, r: 0 }], floor: { 1: new Set(['3,0', '3,1', '4,1', '3,2', '4,2']), 2: new Set() } };
    ok(W.canBeam(st2, 2, 4, 2, 0, 0) === null && /kotvu/.test(W.canBeam(st2, 2, 2, 5, 0, 0)), 'sloup točitého schodiště je kotva v patře nad ním');
    st2.pcs.push({ i: 3, t: 'beam', lv: 2, x0: 4, z0: 2, x1: 0, z1: 0 }); st2.floor[2].add('5,3');
    ok(W.support(st2, 2).dist.get('5,3') === 0, 'buňky kolem sloupu schodiště nahoře jsou podepřené');
    const cc = W.collapse(st2, { pc: 1 });
    ok(cc.pcs.includes(2) && cc.pcs.includes(3) && cc.cells[2].includes('5,3'), 'zřícení: schodiště spadne s podlahou a vezme trám na něm (' + JSON.stringify(cc) + ')');
  }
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
  const b = await chromium.launch({ executablePath: CHROME, args: process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(' ') : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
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
  ok(/ODEMČENO/.test(await A.pg.textContent('#bnH')) && await A.pg.evaluate(() => __dbg.S.st.bhint === 1), 'odemčení návrháře ohlásí banner (jednou)');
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

  // úkol „design“: vlastní trám a podlaha ho splní
  const dq = await A.pg.evaluate(async () => { const d = __dbg, S = d.S; S.q = d.QIDS.indexOf('design');
    d.applyOp({ op: 'beam', lv: 1, x0: -3.8, z0: 3.8, x1: -7.3, z1: 2.4 }); d.applyOp({ op: 'floor', lv: 1, cx: -5, cz: 3 });
    await new Promise(r => setTimeout(r, 300)); const q = d.QIDS[S.q]; d.applyOp({ op: 'delc', lv: 1, cx: -5, cz: 3 }); const b = S.pcs.find(p => p.t === 'beam' && p.x0 === -3.8); if (b) d.applyOp({ op: 'del', i: b.i }); S.q = 20; return q; });
  ok(dq === 'hut', 'úkol „Postav vlastní trám a podlahu“ se splní (' + dq + ')');
  // ovládání myší: B, nástroj Podlaha, klik na buňku u nového trámu
  await A.pg.evaluate(() => { const d = __dbg, P = d.P; P.lv = 1; P.y = d.KW.DY; P.x = 0; P.z = 1.6; d.applyOp({ op: 'beam', lv: 1, x0: -3.8, z0: 3.8, x1: -7.3, z1: 2.4 }); });
  await A.pg.keyboard.press('b');
  ok(await A.pg.isVisible('#bpal'), 'klávesa B otevře paletu stavění');
  await A.pg.click('#bpal [data-c=svetlo]');
  ok(await A.pg.evaluate(() => __dbg.BUI.tool === 'lantern' && getComputedStyle(document.querySelector('#bpal [data-t=floor]')).display === 'none' && getComputedStyle(document.querySelector('#bElec')).display !== 'none'),
    'záložka Světlo vybere Lucernu, ukáže světla a elektřinu, schová nástroje stavby');
  await A.pg.click('#bpal [data-c=stavba]');
  ok(await A.pg.evaluate(() => __dbg.BUI.tool === 'beam' && getComputedStyle(document.querySelector('#bElec')).display === 'none'), 'záložka Stavba vybere Trám');
  await A.pg.click('#bpal >> text=Podlaha');
  await A.pg.waitForTimeout(1500); // kamera dojede za hráčem
  const sp = await A.pg.evaluate(() => __dbg.scr(-4.5, __dbg.KW.DY, 3.5));
  await A.pg.mouse.move(sp[0], sp[1]); await fr(A);
  ok(/cena/.test(await A.pg.textContent('#bwhy')), 'duch ukazuje cenu nad podepřenou buňkou');
  await A.pg.mouse.click(sp[0], sp[1]); await fr(A);
  ok(await A.pg.evaluate(() => __dbg.FLOOR[1].has('-5,3')), 'klik myší položí podlahu');
  await A.pg.keyboard.press('b');
  ok(!(await A.pg.isVisible('#bpal')), 'B zavře paletu');
  ok(await A.pg.evaluate(() => !document.body.classList.contains('bld')), 'po zavření palety se rozhraní vrátí');

  // save a znovunačtení
  await A.pg.evaluate(() => dispatchEvent(new Event('beforeunload')));
  const sv = await A.pg.evaluate(() => JSON.parse(localStorage.getItem('kor_pAdam_1')));
  ok(sv.pcs.length === 2 && typeof sv.floor[1] === 'string', 'díly i podlaha jsou v savu');

  // --- E6: díly kdekoliv, patro 2 ---
  const E = await player(b, 'Ema', { v: 5, caps: 0, items: [], q: 20, time: 20, built: { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1, hut: 1, solar: 1 },
    store: Array(60).fill('plank').concat(Array(30).fill('log'), Array(10).fill('wire'), Array(5).fill('iron'), Array(5).fill('scrap'), Array(5).fill('part')), px: 12.5, pz: -6, lv: 0 });
  await E.pg.goto(URL); await E.pg.click('#bPlay'); await fr(E);
  const e1 = await E.pg.evaluate(() => {
    const d = __dbg, A = o => { const w = d.opWhy(o); if (w) return w; return d.applyOp(o) ? null : 'apply'; }, r = {};
    r.beam = A({ op: 'beam', lv: 1, x0: 9.4, z0: 2.9, x1: 14.6, z1: 2.9 });
    r.floors = [[10, 2], [11, 2], [12, 2], [13, 2], [12, 3], [10, 3]].map(([cx, cz]) => A({ op: 'floor', lv: 1, cx, cz }));
    r.ladderBad = d.opWhy({ op: 'piece', t: 'ladder', lv: 0, cx: 11, cz: 6 });
    r.ladder = A({ op: 'piece', t: 'ladder', lv: 0, cx: 11, cz: 2 });
    r.stairsBad = d.opWhy({ op: 'piece', t: 'stairs', lv: 0, cx: 12, cz: -3, r: 0 });
    r.stairs = A({ op: 'piece', t: 'stairs', lv: 0, cx: 12, cz: -3, r: 1 });
    r.zip = A({ op: 'piece', t: 'zip', lv: 1, cx: 13, cz: 2, lv2: 0, cx2: 16, cz2: -1 });
    const c0 = d.capStore(); r.chest = A({ op: 'piece', t: 'chest', lv: 1, cx: 10, cz: 2 }); r.cap = d.capStore() - c0;
    r.table = A({ op: 'piece', t: 'table', lv: 1, cx: 12, cz: 2, r: 1 });
    r.tableBad = d.opWhy({ op: 'piece', t: 'table', lv: 1, cx: 13, cz: 3, r: 0 });
    r.lantern = A({ op: 'piece', t: 'lantern', lv: 1, cx: 10, cz: 3 });
    r.torch = A({ op: 'piece', t: 'torch', lv: 0, cx: 16, cz: -5 });
    r.bulb = A({ op: 'piece', t: 'bulb', lv: 0, cx: 8, cz: -1 });
    r.occ = d.opWhy({ op: 'piece', t: 'torch', lv: 0, cx: 16, cz: -5 });
    return r;
  });
  ok(e1.beam === null && e1.floors.every(v => v === null), 'E6: trám a plovoucí podlaha v patře 1');
  ok(/nikam/.test(e1.ladderBad) && e1.ladder === null, 'žebřík jde jen pod podlahu, postaven (' + e1.ladderBad + ')');
  ok(/nikam|stojí/.test(e1.stairsBad) && e1.stairs === null, 'schody musí nahoře na podlahu, postaveny (' + e1.stairsBad + ')');
  ok(e1.zip === null && e1.chest === null && e1.cap === 20, 'lanovka a truhla (+20 místa ve skladu)');
  ok(e1.table === null && /podlaha|stojí/.test(e1.tableBad), 'stůl 1×2 s otočením, mimo podlahu nejde');
  ok(e1.lantern === null && e1.torch === null && e1.bulb === null && /stojí/.test(e1.occ), 'lucerna, louč a žárovka; obsazená buňka nejde');
  // žebříkem nahoru na plovoucí podlahu
  await E.pg.evaluate(() => { const P = __dbg.P; P.lv = 0; P.y = 0; P.x = 11.5; P.z = 2.5; P.lock = false; });
  await E.pg.waitForFunction(() => __dbg.P.lv === 1 && !__dbg.P.climb, null, { timeout: 8000 }).catch(() => {});
  ok(await E.pg.evaluate(() => __dbg.P.lv === 1 && Math.abs(__dbg.P.y - __dbg.KW.DY) < .01), 'žebříkem nahoru na plovoucí podlahu');
  // truhla otevře okno skladu
  await E.pg.evaluate(() => { const P = __dbg.P; P.x = 10.5; P.z = 2.4; });
  await E.pg.waitForSelector('#store', { state: 'visible', timeout: 5000 }).catch(() => {});
  ok(await E.pg.isVisible('#store'), 'u truhly se otevře okno skladu');
  // světla z dílů
  ok(await E.pg.evaluate(() => __dbg.KL.lightAt(10.5, 3.5, 1) > 0 && __dbg.KL.lightAt(16.5, -4.5, 0) > 0 && __dbg.KL.lightAt(8.5, -.5, 0) > 0), 'lucerna (patro 1), louč a žárovka svítí v mapě');
  // lanovkou dolů
  await E.pg.evaluate(() => { const P = __dbg.P; P.x = 13.5; P.z = 2.5; P.lock = false; });
  await E.pg.waitForFunction(() => __dbg.P.lv === 0 && !__dbg.P.ride && Math.hypot(__dbg.P.x - 16.5, __dbg.P.z + .5) < .1, null, { timeout: 8000 }).catch(() => {});
  ok(await E.pg.evaluate(() => __dbg.P.lv === 0 && Math.hypot(__dbg.P.x - 16.5, __dbg.P.z + .5) < .1), 'lanovkou dolů na zem');
  // po schodech nahoru s plynulou výškou
  const ys = await E.pg.evaluate(async () => {
    const P = __dbg.P, out = []; P.lv = 0; P.y = 0; P.x = 12.5; P.z = -2.8;
    for (let z = -2.8; z <= 2.6; z += .3) { P.z = z; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); out.push([+P.y.toFixed(2), P.lv]); }
    return out;
  });
  const mono = ys.every((v, i) => i === 0 || v[0] >= ys[i - 1][0] - 1e-6), mid = ys.some(v => v[0] > .5 && v[0] < 4);
  ok(mono && mid && ys[ys.length - 1][1] === 1 && Math.abs(ys[ys.length - 1][0] - 4.65) < .01, 'schody: výška roste plynule a nahoře je patro 1 (' + ys.map(v => v[0]).join(' ') + ')');
  // patro 2: trám na kmenech, dlouhý sloup, podlaha
  const e2 = await E.pg.evaluate(async () => {
    const d = __dbg, r = {};
    r.beam = d.opWhy({ op: 'beam', lv: 2, x0: 9.4, z0: 2.9, x1: 14.6, z1: 2.9 }) || (d.applyOp({ op: 'beam', lv: 2, x0: 9.4, z0: 2.9, x1: 14.6, z1: 2.9 }) && null);
    r.post = d.opWhy({ op: 'post', lv: 2, x: 12, z: 6 }) || (d.applyOp({ op: 'post', lv: 2, x: 12, z: 6 }) && null);
    r.floor = d.opWhy({ op: 'floor', lv: 2, cx: 11, cz: 2 }) || (d.applyOp({ op: 'floor', lv: 2, cx: 11, cz: 2 }) && null);
    r.walk = d.KW.walkable(2, 11.5, 2.5);
    r.lad = d.opWhy({ op: 'piece', t: 'ladder', lv: 1, cx: 11, cz: 2 }) || (d.applyOp({ op: 'piece', t: 'ladder', lv: 1, cx: 11, cz: 2 }) && null);
    const P = d.P; P.lv = 1; P.y = d.KW.DY; P.x = 13.2; P.z = 2.2; P.lock = true; await new Promise(r => setTimeout(r, 400));
    r.hidden = !d.LVG[2].visible && d.LVG[2].children.some(o => o.isInstancedMesh && o.count === 1);
    return r;
  });
  ok(e2.beam === null && e2.post === null && e2.floor === null && e2.walk, 'patro 2: trám na kmenech, dlouhý sloup, podlaha');
  ok(e2.lad === null && e2.hidden, 'žebřík z patra 1 do 2; patro 2 je z patra 1 skryté');
  // zřícení bere i díly na podlaze (truhla, lucerna, stanice lanovky), díly na zemi zůstanou
  const e3 = await E.pg.evaluate(() => {
    const d = __dbg, S = d.S, bm = S.pcs.find(p => p.t === 'beam' && p.lv === 1);
    const n = t => S.pcs.filter(p => p.t === t).length, before = { chest: n('chest'), lantern: n('lantern'), zip: n('zip'), ladder: n('ladder'), stairs: n('stairs'), table: n('table') };
    d.applyOp({ op: 'del', i: bm.i });
    return { before, after: { chest: n('chest'), lantern: n('lantern'), zip: n('zip'), ladder: n('ladder'), stairs: n('stairs'), table: n('table') } };
  });
  ok(e3.after.chest === 0 && e3.after.lantern === 0 && e3.after.zip === 0 && e3.after.table === 0, 'zřícení: truhla, stůl, lucerna i lanovka spadly s podlahou');
  ok(e3.after.ladder === 1 && e3.after.stairs === 1, 'zřícení: žebřík ze země a schody zůstaly (žebřík 1→2 spadl)');
  // točité schodiště ze země: chůze po spirále, kotva v patře 1, pomocníci ho používají
  const spi = await E.pg.evaluate(() => {
    const d = __dbg, r = {}; r.why = d.opWhy({ op: 'piece', t: 'spiral', lv: 0, cx: 6, cz: 0 }); r.ok = r.why === null && d.applyOp({ op: 'piece', t: 'spiral', lv: 0, cx: 6, cz: 0 });
    r.landing = d.KW.walkable(1, 6.5, .5) && d.KW.walkable(1, 7.5, 1.5);
    r.beam = d.opWhy({ op: 'beam', lv: 1, x0: 7, z0: 1, x1: 9.4, z1: -2.9 }); if (!r.beam) d.applyOp({ op: 'beam', lv: 1, x0: 7, z0: 1, x1: 9.4, z1: -2.9 });
    r.floor = d.opWhy({ op: 'floor', lv: 1, cx: 8, cz: 2 });
    const route = d.KW.route({ lv: 0, x: 4, z: 5 }, { lv: 1, x: 7.5, z: 1.5 }, d.routeLinks(), d.KW.walkable, new Map());
    r.route = route && route.some(s => s.k === 'link' && s.l.typ === 'spiral');
    return r;
  });
  ok(spi.ok && spi.landing, 'točité schodiště postaveno, podesta nahoře je chodná (' + spi.why + ')');
  ok(spi.beam === null && spi.floor === null, 'ze sloupu schodiště jde trám a kolem něj podlaha');
  ok(spi.route, 'pomocníci mají cestu přes točité schodiště');
  const spy = await E.pg.evaluate(async () => { const P = __dbg.P, ys = []; P.climb = null; P.ride = null; P.lv = 0; P.y = 0; P.x = 6.5; P.z = .5; P.lock = false;
    for (let i = 0; i < 600 && !(P.lv === 1 && !P.climb); i++) { await new Promise(r => requestAnimationFrame(r)); ys.push(+P.y.toFixed(2)); } return { lv: P.lv, ys }; });
  ok(spy.lv === 1 && spy.ys.some(y => y > 1 && y < 3.5), 'hráč vyjde po spirále do patra 1'); if (spy.lv !== 1) console.log("  spirála:", spy.lv, spy.ys.slice(0, 12).join(" "), "…", spy.ys.slice(-6).join(" "));
  // kotvy v režimu Stavět a přepínání patra
  const an = await E.pg.evaluate(async () => { const d = __dbg; d.bMode(true); d.BUI.tool = 'beam'; d.bLvStep(1); await new Promise(r => setTimeout(r, 300)); const r = { lv: d.BLV, rings: d.ANCM && d.ANCM.count, crowns: d.GIANTP.every(g => !g.g2.visible), trunk: d.GIANTP.every(g => g.t1.visible && g.t1.scale.y > .5) }; d.bMode(false); return r; });
  ok(an.lv === 2 && an.rings >= 16 && an.crowns && an.trunk, 'v patře 2 se v režimu Stavět ukážou kotvy, kmeny nejsou useknuté a koruny nepřekáží (' + JSON.stringify(an) + ')');
  await E.ctx.close();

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
