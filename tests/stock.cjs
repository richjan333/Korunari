// Test skladu a popisků: rozšíření skladu v okně skladu, limity druhů pro pomocníky (kámen, šrot, brambory),
// akční lišta dole s detailem nejbližšího čtverce, cedulky s názvem u čtverců, vodní kolo napříč řekou.
// Spuštění: python3 server.py 18099 & ; node tests/stock.cjs [url]   (nebo tests/run-all.sh)
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const save = { v: 6, caps: 200, items: [], store: Array(30).fill('plank').concat(Array(12).fill('iron'), Array(2).fill('gear')), q: 20, time: 30, st: { bhint: 1 },
  built: { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1, hut: 1, solar: 1, wheel: 1 }, px: 0, pz: 0, lv: 1 };

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean) });
  const ctx = await b.newContext({ viewport: { width: 1000, height: 700 } });
  await ctx.addInitScript(s => {
    if (sessionStorage.getItem('t_init')) return; sessionStorage.setItem('t_init', '1');
    localStorage.clear(); localStorage.setItem('kor_profiles', JSON.stringify([{ id: 'pA', name: 'A' }]));
    localStorage.setItem('kor_pA_1', JSON.stringify(s)); localStorage.setItem('kor_active', 'kor_pA_1');
  }, save);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL); await pg.click('#bPlay'); await pg.waitForTimeout(800);
  const wait = ms => pg.waitForTimeout(ms);

  // limity druhů
  const lim = await pg.evaluate(() => { const d = __dbg; d.S.store = Array(24).fill('stone'); const a = d.tcapOk('stone'); d.S.store = Array(25).fill('stone'); const b2 = d.tcapOk('stone'), p = d.tcapOk('plank'); d.S.store = []; return [a, b2, p, d.capStore()]; });
  ok(lim[0] && !lim[1] && lim[2] && lim[3] === 100, 'kamene nosí pomocníci jen do čtvrtiny skladu, prkna bez limitu (' + lim + ')');

  // rozšíření skladu v okně
  await pg.evaluate(() => { const d = __dbg; d.S.store = Array(30).fill('plank').concat(Array(12).fill('iron'), Array(2).fill('gear')); d.P.x = -2.9; d.P.z = 1.4; });
  await wait(700);
  ok(await pg.locator('#skUp').count() === 1, 'v okně skladu je tlačítko rozšíření');
  await pg.click('#skUp'); await wait(400);
  let st = await pg.evaluate(() => [__dbg.capStore(), __dbg.S.caps, __dbg.S.store.filter(i => i === 'plank').length, __dbg.S.store.filter(i => i === 'iron').length]);
  ok(st[0] === 200 && st[1] === 160 && st[2] === 10 && st[3] === 8, 'první rozšíření: 200 míst, zaplaceno prkny, železem a víčky (' + st + ')');
  await pg.click('#skUp'); await wait(400);
  st = await pg.evaluate(() => [__dbg.capStore(), !!__dbg.S.built.sklad3]);
  ok(st[0] === 200 && !st[1], 'na druhé rozšíření chybí materiál, nic se nestane');
  await pg.evaluate(() => { const d = __dbg; d.S.store.push(...Array(20).fill('plank')); d.S.caps = 100; }); await wait(400);
  await pg.click('#skUp'); await wait(400);
  ok(await pg.evaluate(() => __dbg.capStore() === 350 && __dbg.S.built.sklad3 === 1), 'velký sklad: 350 míst');
  ok(await pg.locator('#skUp').count() === 0, 'po posledním rozšíření tlačítko zmizí');
  await pg.click('#store .btn.alt'); await wait(200);

  // akční lišta a cedulky
  await pg.evaluate(() => { const d = __dbg; d.P.x = -1.4; d.P.z = 1.4; }); await wait(600);
  const ab = await pg.evaluate(() => { const e = document.getElementById('act'); return [e.style.display, e.textContent]; });
  ok(ab[0] === 'block' && /Sklad/.test(ab[1]), 'u čtverce skladu ukazuje lišta dole jeho detail (' + ab[1] + ')');
  ok(await pg.evaluate(() => [...document.querySelectorAll('.lab')].every(e => e.style.display === 'none')), 'nad světem nevisí žádné plovoucí popisky');
  ok(await pg.evaluate(() => __dbg.pads.filter(p => p.sg && p.sg.visible).length >= 3), 'u čtverců na plošině jsou cedulky s názvem');
  await pg.evaluate(() => { const d = __dbg; d.P.lv = 0; d.P.y = 0; d.P.x = -20; d.P.z = 20; }); await wait(500);
  ok(await pg.evaluate(() => document.getElementById('act').style.display === 'none'), 'daleko od čtverců lišta zmizí');
  await pg.evaluate(() => __dbg.setLbl('off')); await wait(300);
  ok(await pg.evaluate(() => __dbg.pads.every(p => !p.sg || !p.sg.visible)), 'Popisky vypnuté schovají i cedulky');
  await pg.evaluate(() => __dbg.setLbl('near'));

  // vodní kolo: osa napříč řekou (po x), otáčí se
  const wh = await pg.evaluate(async () => { const W = __dbg.WHEEL, v = new THREE.Vector3(0, 1, 0); W.updateMatrixWorld(); const ax = v.clone().transformDirection(W.matrixWorld); const r0 = W.rotation.y; await new Promise(q => setTimeout(q, 300)); return [Math.abs(ax.x), r0 !== W.rotation.y]; });
  ok(wh[0] > .99 && wh[1], 'vodní kolo má osu napříč řekou a točí se (' + wh + ')');
  ok(errs.length === 0, 'bez chyb na stránce' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close(); await b.close();
  console.log(fails ? fails + ' FAIL' : 'vše OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
