// Test podzemí (E7): šachta, kopání a výnosy, výztuž, drolení a zával, tma a světla, skrytý povrch, save, host.
// Spuštění: python3 server.py 18099 & ; node tests/underground.cjs [url]
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

async function player(b, name, save) {
  const ctx = await b.newContext({ viewport: { width: 900, height: 700 } });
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
const wait = (p, f, t) => p.pg.waitForFunction(f, null, { timeout: t || 8000 }).catch(() => {});

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(' ') : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const A = await player(b, 'Adam', { v: 5, caps: 0, items: [], q: 20, time: 20, built: { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1 },
    store: Array(30).fill('plank').concat(Array(30).fill('log')), px: 10, pz: -6, lv: 0 });
  await A.pg.goto(URL); await A.pg.click('#bPlay'); await A.pg.waitForTimeout(500);

  // šachta na zemi → patro −1 se vykopanou místností 2×2
  const s1 = await A.pg.evaluate(() => {
    const d = __dbg, r = {};
    r.bad = d.opWhy({ op: 'piece', t: 'ladder', lv: -1, cx: 11, cz: -5 });
    r.why = d.opWhy({ op: 'piece', t: 'shaft', lv: 0, cx: 11, cz: -5 });
    r.ok = r.why === null && d.applyOp({ op: 'piece', t: 'shaft', lv: 0, cx: 11, cz: -5 });
    r.dug = [...d.DUG[-1]].sort();
    r.walk = d.KW.walkable(-1, 11.5, -4.5) && !d.KW.walkable(-1, 13.5, -4.5);
    return r;
  });
  ok(s1.ok && s1.dug.length === 4 && s1.walk, 'šachta postavena, dole vykopaná místnost 2×2 (' + s1.why + ')');
  // dolů šachtou
  await A.pg.evaluate(() => { const P = __dbg.P; P.x = 12; P.z = -4; P.lock = false; });
  await wait(A, () => __dbg.P.lv === -1 && !__dbg.P.climb);
  ok(await A.pg.evaluate(() => __dbg.P.lv === -1 && Math.abs(__dbg.P.y + __dbg.KW.DY) < .01), 'šachtou dolů do patra −1');
  ok(await A.pg.evaluate(() => !__dbg.LVG[0].visible && !__dbg.LVG[1].visible && __dbg.LVG[-1].visible), 'pod zemí je povrch skrytý');
  // tma: okolní světlo pod zemí skoro nic, ale u šachty denní světlo
  ok(await A.pg.evaluate(() => __dbg.KL.gl === -1 && __dbg.KL.cell(12, -4) < .1 && __dbg.KL.lightAt(12, -4, -1) > 0), 'pod zemí je tma, šachtou padá denní světlo');
  // kopání: hráč u stěny, práce běží sama
  const dig = await A.pg.evaluate(async () => {
    const d = __dbg, P = d.P, n0 = d.DUG[-1].size, it0 = d.S.items.length; P.x = 12.9; P.z = -4.5;
    for (let i = 0; i < 40 && d.DUG[-1].size === n0; i++) await new Promise(r => setTimeout(r, 100));
    return { dug: d.DUG[-1].has('13,-5'), items: d.S.items.length - it0, n: d.S.st.dug };
  });
  ok(dig.dug && dig.n === 1, 'u stěny se kope samo, buňka je vykopaná');
  // výnosy podle šumu: na vzorku jsou kámen, šrot i ruda, hlouběji víc rudy
  const y = await A.pg.evaluate(() => { const d = __dbg, c = { '-1': {}, '-2': {} }; for (const lv of [-1, -2]) for (let x = 0; x < 60; x++) for (let z = 0; z < 60; z++) { const t = d.ugYield(lv, x, z) || 'nic'; c[lv][t] = (c[lv][t] || 0) + 1; } return c; });
  ok(y[-1].stone > 1000 && y[-1].iron > 50 && y[-1].scrap > 50 && y[-2].iron > y[-1].iron, 'výnosy: kámen, šrot, ruda; v −2 víc rudy (' + JSON.stringify(y) + ')');
  // drolení a zával: vzdálená buňka bez výztuže
  const cave = await A.pg.evaluate(async () => {
    const d = __dbg; d.DUG[-1].add('17,-5'); d.DUG[-1].add('16,-5'); d.DUG[-1].add('15,-5'); d.DUG[-1].add('14,-5');
    const sup = d.ugSupported(-1), r = { unsup: !sup.has('17,-5') && !sup.has('16,-5') && sup.has('14,-5') };
    // výztuž sloupem: buňka 16 se podepře
    r.post = d.opWhy({ op: 'post', lv: -1, x: 15.5, z: -4.5 }); d.applyOp({ op: 'post', lv: -1, x: 15.5, z: -4.5 });
    const sup2 = d.ugSupported(-1); r.sup2 = sup2.has('17,-5') && sup2.has('16,-5');
    // bez výztuže: zbourat sloup a zrychlit časovač
    const post = d.S.pcs.find(p => p.t === 'post' && p.lv === -1); d.applyOp({ op: 'del', i: post.i });
    d.DUG[-1].add('19,-5'); d.DUG[-1].add('18,-5');
    await new Promise(r => setTimeout(r, 700));
    r.timer = (d.UGT.get('-1:19,-5') || 0) > 0;
    d.UGT.set('-1:19,-5', 19.9);
    await new Promise(r => setTimeout(r, 1200));
    r.caved = !d.DUG[-1].has('19,-5') && d.DUG[-1].has('14,-5');
    return r;
  });
  ok(cave.unsup, 'buňky dál než 3 m od výztuže drží jen výztuž (šachta podpírá okolí)');
  ok(cave.post === null && cave.sup2, 'sloup pod zemí podepře okolní buňky');
  ok(cave.timer && cave.caved, 'nepodepřená buňka se drolí a po 20 s se zasype');
  // světla a viditelnost pod zemí
  const lt = await A.pg.evaluate(async () => {
    const d = __dbg, P = d.P; P.x = 12; P.z = -4;
    d.applyOp({ op: 'piece', t: 'torch', lv: -1, cx: 14, cz: -5 });
    await new Promise(r => setTimeout(r, 300));
    return { l: d.KL.lightAt(14.5, -4.5, -1), a: d.KL.alpha(14.5, -4.5), rock: d.KL.alpha(14.5, -2.5) };
  });
  ok(lt.l > 0 && lt.a === 255, 'louč pod zemí svítí a osvětlená chodba je vidět');
  // nepřátelé pod zemí nesledují hráče a povrchové jsou skryté
  const en = await A.pg.evaluate(async () => { __dbg.spawnE('dog', 12, -3); const e = __dbg.E[__dbg.E.length - 1]; await new Promise(r => setTimeout(r, 300)); const v = e.g.visible; e.dead = true; if (e.g.parent) e.g.parent.remove(e.g); return v; });
  ok(en === false, 'nepřítel na povrchu není z podzemí vidět');
  // save: vykopané buňky, výztuže a prozkoumáno −1
  await A.pg.evaluate(() => dispatchEvent(new Event('beforeunload')));
  const sv = await A.pg.evaluate(() => JSON.parse(localStorage.getItem('kor_pAdam_1')));
  ok(typeof sv.dug[-1] === 'string' && sv.dug[-1].length < 200 && sv.exp[-1] && sv.pcs.some(p => p.t === 'shaft'), 'save: vykopané buňky (' + sv.dug[-1].length + ' znaků), šachta a prozkoumáno −1');
  // šachta z −1 do −2
  const s2 = await A.pg.evaluate(() => {
    const d = __dbg; for (const k of ['15,-4', '16,-4', '15,-5', '16,-5']) d.DUG[-1].add(k);
    const w = d.opWhy({ op: 'piece', t: 'shaft', lv: -1, cx: 15, cz: -5 });
    return { w, ok: w === null && d.applyOp({ op: 'piece', t: 'shaft', lv: -1, cx: 15, cz: -5 }), n2: d.DUG[-2].size };
  });
  ok(s2.ok && s2.n2 === 4, 'šachta z −1 do −2 (' + s2.w + ')');
  // znovu načíst: podzemí zůstalo
  await A.pg.evaluate(() => dispatchEvent(new Event('beforeunload')));
  await A.pg.reload(); await A.pg.click('#bPlay').catch(() => {}); await A.pg.waitForTimeout(800);
  ok(await A.pg.evaluate(() => __dbg.DUG[-1].has('13,-5') && __dbg.DUG[-2].size === 4 && __dbg.KW.walkable(-1, 13.5, -4.5)), 'po načtení je podzemí zpátky');

  // host ve světě zakladatele: kopání počítá zakladatel, host dostane vykopané buňky
  await A.pg.evaluate(() => { const P = __dbg.P; P.lv = 0; P.y = 0; P.x = 9; P.z = -7; });
  await A.pg.click('#bNet'); await A.pg.click('text=Založit místnost'); await A.pg.waitForSelector('#netCode');
  const code = (await A.pg.textContent('#netCode')).trim(); await A.pg.click('#netBox >> text=Zavřít');
  const B = await player(b, 'Bara', { v: 5, caps: 0, items: [], q: 0, built: {} });
  await B.pg.goto(URL + '?room=' + code); await B.pg.click('text=Připojit');
  await wait(B, () => window.__dbg && __dbg.GUEST && __dbg.DUG[-1].has('13,-5'), 15000);
  ok(await B.pg.evaluate(() => __dbg.GUEST && __dbg.DUG[-1].has('13,-5') && __dbg.KW.walkable(-1, 13.5, -4.5)), 'host dostal vykopané buňky');
  await B.pg.evaluate(() => { const P = __dbg.P; P.lv = -1; P.y = -__dbg.KW.DY; P.x = 11.1; P.z = -4.5; P.climb = null; });
  await wait(A, () => __dbg.DUG[-1].has('10,-5'), 12000);
  ok(await A.pg.evaluate(() => __dbg.DUG[-1].has('10,-5')), 'host kope, buňku vykopal zakladatel');
  await wait(B, () => __dbg.DUG[-1].has('10,-5'), 6000);
  ok(await B.pg.evaluate(() => __dbg.DUG[-1].has('10,-5') && __dbg.S.items.length >= 0), 'host má novou chodbu');

  await b.close();
  console.log(fails ? fails + ' chyb' : 'vše prošlo');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
