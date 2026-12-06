// Test kuše a čelovky: stupně kuše (model v ruce, dosah), střelba jen na viditelné nepřátele s otočením k cíli,
// čelovka svítí kuželem ve směru postavy (vpředu světlo, vzadu jen slabá záře u nohou).
// Spuštění: python3 server.py 18099 & ; node tests/xbow.cjs [url]   (nebo tests/run-all.sh)
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const save = { v: 6, caps: 0, items: [], store: [], q: 20, time: 20, st: { bhint: 1 }, built: { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1, hut: 1, solar: 1, xbow: 1, lamp: 1 }, px: 12, pz: 20, lv: 0 };

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean) });
  const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
  await ctx.addInitScript(s => {
    if (sessionStorage.getItem('t_init')) return; sessionStorage.setItem('t_init', '1');
    localStorage.clear(); localStorage.setItem('kor_profiles', JSON.stringify([{ id: 'pA', name: 'A' }]));
    localStorage.setItem('kor_pA_1', JSON.stringify(s)); localStorage.setItem('kor_active', 'kor_pA_1');
  }, save);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL); await pg.click('#bPlay'); await pg.waitForTimeout(500);
  const wait = ms => pg.waitForTimeout(ms);

  // stupně a model v ruce
  ok(await pg.evaluate(() => __dbg.xbTier() === 1 && __dbg.XBG.children.length > 0), 'ruční kuše je vidět v ruce postavy');
  const sizes = await pg.evaluate(async () => {
    const d = __dbg, r = []; for (const k of ['xbow2', 'xbow3']) { d.S.built[k] = 1; await new Promise(q => setTimeout(q, 120)); r.push([d.xbTier(), d.XBG.children.length, d.XBT[d.xbTier()].rng]); }
    delete d.S.built.xbow2; delete d.S.built.xbow3; await new Promise(q => setTimeout(q, 120)); return r;
  });
  ok(sizes[0][0] === 2 && sizes[1][0] === 3 && sizes[1][1] > sizes[0][1] - 1 && sizes[1][2] > sizes[0][2], 'vylepšení mění stupeň, model i dosah (' + JSON.stringify(sizes) + ')');

  // noc, hráč stojí čelem k +z
  await pg.evaluate(() => { const d = __dbg; d.S.time = 160 * 2 + 125; d.P.lv = 0; d.P.y = 0; d.P.x = 12; d.P.z = 20; d.P.face = 0; d.pg.rotation.y = 0; d.E.forEach(e => e.dead = true); });
  await wait(1500);
  const lt = await pg.evaluate(() => { const d = __dbg, K = d.KL; return { front: K.lightAt(12.3, 25.3, 0), back: K.lightAt(12.3, 15.3, 0), side: K.lightAt(17.3, 20.3, 0), feet: K.lightAt(12.3, 19.3, 0) }; });
  ok(lt.front > .3 && lt.back < .05 && lt.side < lt.front / 2, 'čelovka svítí dopředu, ne dozadu ani do strany (' + JSON.stringify(lt) + ')');
  ok(lt.feet > 0, 'kolem postavy je slabá záře');

  // nepřítel bokem ve tmě: nevidí ho, nestřílí; před hráčem ve světle: otočí se a střílí
  const sh = await pg.evaluate(async () => {
    const d = __dbg; d.spawnE('zombie', 18.5, 19.5); const e = d.E[d.E.length - 1]; e.spd = 0;
    const pin = setInterval(() => { e.x = 18.5; e.z = 19.5; d.E.forEach(o => { if (o !== e) o.dead = true; }); }, 5); d.P.xb = 0;
    await new Promise(q => setTimeout(q, 1500)); const r = { visSide: d.KL.visible(e.x, e.z), hpSide: e.hp };
    clearInterval(pin); const pin2 = setInterval(() => { e.x = 13.5; e.z = 25.5; d.E.forEach(o => { if (o !== e) o.dead = true; }); }, 5); d.P.face = 0; d.pg.rotation.y = 0;
    await new Promise(q => setTimeout(q, 2500)); clearInterval(pin2);
    return Object.assign(r, { visFront: d.KL.visible(13.5, 25.5), hpFront: e.dead ? 0 : e.hp, face: d.P.face });
  });
  ok(!sh.visSide && sh.hpSide === 3, 'na nepřítele ve tmě mimo světlo kuše nestřílí (' + JSON.stringify(sh) + ')');
  ok(sh.visFront && sh.hpFront < 3 && Math.abs(sh.face - Math.atan2(1.5, 5.5)) < .3, 'na viditelného nepřítele před sebou střílí a otočí se k němu');
  ok(errs.length === 0, 'bez chyb na stránce' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close(); await b.close();
  console.log(fails ? fails + ' FAIL' : 'vše OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
