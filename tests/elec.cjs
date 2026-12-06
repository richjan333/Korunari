// Test elektřiny (E10): power.js (Node) a ve hře: režim základní/pokročilý, drát od rozvodnice přes zeď k žárovce,
// odbočka ke svítidlu na zeď, bourání, svítidlo padá se zdí, kreslení drátu myší v detailním pohledu, save.
// Spuštění: python3 server.py 18099 & ; node tests/elec.cjs [url]   (nebo tests/run-all.sh)
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

// --- power.js (Node) ---
{
  const KP = require('../power.js');
  const src = [{ id: 's', p: [0, 1, 0] }], loads = [{ id: 'a', p: [3, 1, 0] }, { id: 'b', p: [3, 1, 3] }, { id: 'c', p: [9, 1, 9] }];
  const w1 = { i: 1, pts: [[0, 1, 0], [3, 1, 0]] }, w2 = { i: 2, pts: [[1.5, 1, 0], [1.5, 1, 3], [3, 1, 3]] }, w3 = { i: 3, pts: [[8, 1, 8], [9, 1, 9]] };
  const r = KP.solve('adv', [w1, w2, w3], src, loads);
  ok(r.on.has('a') && r.on.has('b') && !r.on.has('c'), 'pokročilý: proud teče po drátu i odbočkou T, nepřipojený spotřebič nesvítí');
  ok(r.live.has(1) && r.live.has(2) && !r.live.has(3), 'dráty pod proudem: jen ty spojené se zdrojem');
  ok(KP.solve('basic', [], src, loads).on.size === 3, 'základní: se zdrojem svítí všechno bez drátů');
  ok(KP.solve('basic', [w1], [], loads).on.size === 0 && KP.solve('adv', [w1], [], loads).on.size === 0, 'bez zdroje nesvítí nic');
  ok(KP.solve('adv', [{ i: 1, pts: [[0, 1, 0], [1, 1, 0]] }, { i: 2, pts: [[1.03, 1, 0], [3, 1, 0]] }], src, loads).on.has('a'), 'body do 6 cm se spojí');
  ok(/převěs/.test(KP.check([[0, 0, 0], [4.5, 0, 0]])) && /dva body/.test(KP.check([[0, 0, 0]])) && /stejném/.test(KP.check([[0, 0, 0], [0, 0, 0]])), 'kontrola: dlouhý převěs, málo bodů, stejný bod');
  ok(KP.cost([[0, 0, 0], [3, 0, 0]]).wire === 1 && KP.cost([[0, 0, 0], [3, 0, 0], [3, 0, .5]]).wire === 2, 'cena: klubko drátů za (začaté) 3 m');
  ok(JSON.stringify(KP.clean([[1.23456, 'x', 2], 5])) === '[[1.235,0,2],[0,0,0]]', 'body ze sítě se očistí');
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
  const store = Array(40).fill('plank').concat(Array(20).fill('wire'), Array(6).fill('part'));
  const A = await player(b, 'Ema', { v: 5, caps: 0, items: [], store, q: 20, time: 20, st: { bhint: 1 }, built: { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1, hut: 1, solar: 1 }, px: 1, pz: 1, lv: 1 });
  await A.pg.goto(URL); await A.pg.click('#bPlay'); await fr(A);
  const DY = 4.65;
  const r1 = await A.pg.evaluate(() => {
    const d = __dbg, S = d.S;
    d.applyOp({ op: 'wall', k: 'w', lv: 1, x0: -1, z0: -1, x1: 3, z1: -1 });
    const bulb = d.applyOp({ op: 'piece', t: 'bulb', lv: 1, cx: 1, cz: 1, r: 0 }), b = S.pcs.find(p => p.t === 'bulb');
    const basic = d.power().on.has('pc' + b.i);
    d.applyOp({ op: 'elec', mode: 'adv' });
    return { bulb, basic, adv: d.power().on.has('pc' + b.i), mode: S.elec, id: 'pc' + b.i };
  });
  ok(r1.bulb && r1.basic, 'základní režim: žárovka se solárem svítí bez drátů');
  ok(r1.mode === 'adv' && !r1.adv, 'pokročilý režim: žárovka bez drátu nesvítí');
  // drát: svorka rozvodnice → líc zdi z=-1 (strana +z) → po zdi → dolů na podlahu → k patě žárovky
  const F = -1 + .085;
  const r2 = await A.pg.evaluate(([F, DY, id]) => {
    const d = __dbg, S = d.S, n = t => S.store.filter(i => i === t).length + S.items.filter(i => i === t).length, w0 = n('wire');
    const pts = [d.SOLT, [-.875, DY + 1, F], [1.5, DY + 1, F], [1.5, DY + .03, F], [1.5, DY + .03, 1.5]];
    const okW = d.applyOp({ op: 'wire', lv: 1, pts });
    const far = d.opWhy({ op: 'wire', lv: 1, pts: [[0, DY + 1, F], [0, DY + 1, F + 5]] });
    return { okW, far, used: w0 - n('wire'), on: d.power().on.has(id), live: d.power().live.size };
  }, [F, DY, r1.id]);
  ok(r2.okW && r2.on && r2.live === 1, 'drát od rozvodnice k žárovce: žárovka svítí, drát je pod proudem');
  ok(r2.used === 3 && /převěs/.test(r2.far), 'drát stojí 3 klubka (≈ 6.9 m), převěs přes 4 m nejde');
  // svítidlo na zeď a odbočka z drátu na zdi
  const r3 = await A.pg.evaluate(([F, DY]) => {
    const d = __dbg, S = d.S;
    const okL = d.applyOp({ op: 'wlamp', lv: 1, x: 0, z: -1, d: 0, s: 1, u: .5 }), L = S.pcs.find(p => p.t === 'wlamp'), id = 'pc' + L.i;
    const dup = d.opWhy({ op: 'wlamp', lv: 1, x: 0, z: -1, d: 0, s: 1, u: .25 });
    const before = d.power().on.has(id);
    d.applyOp({ op: 'wire', lv: 1, pts: [[.5, DY + 1, F], [.5, DY + 1.63, F]] });
    return { okL, dup, before, after: d.power().on.has(id), id, lid: L.i };
  }, [F, DY]);
  ok(r3.okL && /už svítidlo/.test(r3.dup), 'svítidlo na zeď postaveno, druhé na stejný metr nejde');
  ok(!r3.before && r3.after, 'svítidlo bez drátu nesvítí, odbočkou z drátu na zdi svítí');
  // v noci svítí světlo do mapy
  const r4 = await A.pg.evaluate(async (id) => {
    const d = __dbg; d.S.time = 0.5; await new Promise(r => setTimeout(r, 400));
    const L = d.KL.lights.get(id); return { on: !!(L && L.on && L.I > 0) };
  }, r3.id);
  ok(r4.on, 'svítidlo pod proudem svítí v noci do světelné mapy');
  // save a znovunačtení
  await A.pg.evaluate(() => window.dispatchEvent(new Event('beforeunload')));
  await A.pg.reload(); await A.pg.click('#bPlay'); await fr(A, 5);
  const r5 = await A.pg.evaluate((id) => ({ mode: __dbg.S.elec, wires: __dbg.S.pcs.filter(p => p.t === 'wire').length, on: __dbg.power().on.has(id) }), r1.id);
  ok(r5.mode === 'adv' && r5.wires === 2 && r5.on, 'režim, dráty i proud přežijí znovunačtení');
  // zbourání hlavního drátu: zhasne všechno; zbourání zdi shodí svítidlo
  const r6 = await A.pg.evaluate(([id, lid]) => {
    const d = __dbg, S = d.S, w = S.pcs.find(p => p.t === 'wire' && p.pts.length === 5);
    d.applyOp({ op: 'del', i: w.i }); const off = !d.power().on.has(id) && d.power().live.size === 0;
    const wall = S.pcs.find(p => p.t === 'wall' && p.x === 0 && p.z === -1); d.applyOp({ op: 'del', i: wall.i });
    return { off, lamp: S.pcs.some(p => p.i === lid) };
  }, [r1.id, r3.lid]);
  ok(r6.off, 'bez hlavního drátu nesvítí nic');
  ok(!r6.lamp, 'svítidlo spadne se zdí');
  // kreslení myší v detailním pohledu: rozvodnice → líc zdi → svorka žárovky (spojí a ukončí)
  await A.pg.evaluate(() => { const d = __dbg; d.P.x = 1.2; d.P.z = .6; d.bMode(true); d.BLV = 1; d.BUI.tool = 'wire'; d.BUI.wire = null; d.bTarget(0, 0); });
  await fr(A, 40);
  ok(await A.pg.evaluate(() => __dbg.DETAIL), 'nástroj Drát zapne detailní pohled');
  const click = async (x, y, z) => { const s = await A.pg.evaluate(([x, y, z]) => __dbg.toScreen(x, y, z), [x, y, z]); if (process.env.DBG) console.log('  dbg', JSON.stringify(s), JSON.stringify(await A.pg.evaluate((s) => ({ el: (document.elementFromPoint(s.x, s.y) || {}).id, P: [__dbg.P.x, __dbg.P.z], cut: __dbg.WALLIM.map(q => Array.from(q.cut)) }), s))); await A.pg.mouse.move(s.x, s.y); await fr(A); await A.pg.mouse.down(); await A.pg.mouse.up(); await fr(A); return A.pg.evaluate(() => ({ op: __dbg.BUI.op && __dbg.BUI.op.op, kind: __dbg.BUI.hit && __dbg.BUI.hit.kind, wire: __dbg.BUI.wire && __dbg.BUI.wire.length, why: __dbg.BUI.why })); };
  const n0 = await A.pg.evaluate(() => __dbg.S.pcs.filter(p => p.t === 'wire').length);
  const c1 = await click(-1.02, DY + 1, -2);
  const c2 = await click(2.2, DY + 1.2, -1 + .085);
  const c3 = await click(1.5, DY + .03, 1.5);
  const r7 = await A.pg.evaluate(id => ({ n: __dbg.S.pcs.filter(p => p.t === 'wire').length, on: __dbg.power().on.has(id), draft: __dbg.BUI.wire, last: __dbg.S.pcs.filter(p => p.t === 'wire').pop() }), r1.id);
  ok(c1.kind === 'term' && c1.wire === 1, 'myší: první bod se přichytí na svorku rozvodnice (' + JSON.stringify(c1) + ')');
  ok(c2.kind === 'wall' && c2.wire === 2, 'myší: druhý bod se přichytí na líc zdi (' + JSON.stringify(c2) + ')');
  ok(r7.n === n0 + 1 && r7.on && !r7.draft, 'myší: klik na svorku žárovky drát dokončí a žárovka svítí (' + JSON.stringify(c3) + ')');
  ok(r7.last && Math.abs(r7.last.pts[1][2] - (-1 + .085)) < 1e-6 && Math.abs((r7.last.pts[1][1] - DY) / .125 - Math.round((r7.last.pts[1][1] - DY) / .125)) < 1e-6, 'bod na zdi leží na líci a na mřížce 0.125 m');
  await A.pg.evaluate(() => { __dbg.BUI.tool = 'wlamp'; __dbg.applyOp({ op: 'wlamp', lv: 1, x: 1, z: -1, d: 0, s: 1, u: .5 }); });
  await fr(A, 20);
  await A.pg.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/elec.png' : '/tmp/elec.png' });
  await A.pg.keyboard.press('Escape'); await A.pg.evaluate(() => __dbg.bMode(false)); await fr(A, 3);
  ok(await A.pg.evaluate(() => !__dbg.DETAIL), 'po ukončení návrháře se detailní pohled vypne');
  await A.ctx.close(); await b.close();
  console.log(fails ? fails + ' FAIL' : 'vše OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
