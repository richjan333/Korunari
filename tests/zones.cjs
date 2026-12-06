// Test rozšířeného světa (E11): hranice chůze, nové oblasti (hlášky při vstupu, obrnění mrtvoláci ve vojenském
// areálu, bahno zpomaluje), převod prozkoumané mapy ze starého savu, cesta pomocníků kolem jezera, minimapa.
// Spuštění: python3 server.py 18099 & ; node tests/zones.cjs [url]   (nebo tests/run-all.sh)
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const save = { v: 6, caps: 0, items: [], store: [], q: 20, time: 30, st: { bhint: 1 }, built: { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1, hut: 1, solar: 1, bridge: 1 }, px: 0, pz: 9, lv: 0 };

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean) });
  const ctx = await b.newContext({ viewport: { width: 1000, height: 700 } });
  await ctx.addInitScript(s => {
    if (sessionStorage.getItem('t_init')) return; sessionStorage.setItem('t_init', '1');
    localStorage.clear(); localStorage.setItem('kor_profiles', JSON.stringify([{ id: 'pA', name: 'A' }]));
    localStorage.setItem('kor_pA_1', JSON.stringify(s)); localStorage.setItem('kor_active', 'kor_pA_1'); localStorage.setItem('kor_lbl', 'off');
  }, save);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL); await pg.click('#bPlay'); await pg.waitForTimeout(800);
  const wait = ms => pg.waitForTimeout(ms);
  const tp = (x, z) => pg.evaluate(([x, z]) => { const d = __dbg; d.P.lv = 0; d.P.y = 0; d.P.x = x; d.P.z = z; d.S.time = 30; d.E.forEach(e => e.dead = true); }, [x, z]);

  // hranice: svět sahá daleko na západ a sever/jih; na východ za zátaras až se branou
  await tp(-200, -300); await wait(300);
  let p = await pg.evaluate(() => [__dbg.P.x, __dbg.P.z]);
  ok(p[0] < -90 && p[0] >= -95 && p[1] < -95 && p[1] >= -100, 'západní a severní hranice světa je daleko (' + p.map(v => v.toFixed(1)) + ')');
  await tp(200, 0); await wait(300);
  p = await pg.evaluate(() => __dbg.P.x); ok(p <= 80, 'bez brány se nejde za zátaras (' + p.toFixed(1) + ')');
  await pg.evaluate(() => { __dbg.S.built.gate = 1; }); await tp(200, 20); await wait(300);
  p = await pg.evaluate(() => __dbg.P.x); ok(p > 170 && p <= 175, 's bránou je svět i na východě větší (' + p.toFixed(1) + ')');

  // vojenský areál: hláška, obrnění mrtvoláci (víc zdraví), hlídají i ve dne
  await tp(119, -70); await wait(1500);
  ok(await pg.evaluate(() => !!__dbg.S.st.z_mil), 'při vstupu do vojenského areálu se ukáže hláška');
  const br = await pg.evaluate(async () => { const d = __dbg; for (let i = 0; i < 80; i++) { d.P.x = 119; d.P.z = 70 * -1; const e = d.E.find(e => e.type === 'brute' && !e.dead); if (e) return { hp: e.hp, sc: e.sc, day: d.S.time < 100 }; await new Promise(q => setTimeout(q, 150)); } return null; });
  ok(br && br.hp === 7 && br.sc > 1, 've vojenském areálu se objeví obrněný mrtvolák se 7 životy (' + JSON.stringify(br) + ')');

  // bahno: v bažině jde postava pomaleji než na suchu
  const walk = async (x, z) => { await tp(x, z); await wait(200); const a = await pg.evaluate(() => [__dbg.P.x, __dbg.P.z]); await pg.keyboard.down('KeyD'); await wait(800); await pg.keyboard.up('KeyD'); const c = await pg.evaluate(() => [__dbg.P.x, __dbg.P.z]); return Math.hypot(c[0] - a[0], c[1] - a[1]); };
  const dry = await walk(-72, -20), mud = await walk(-60, -60);
  ok(mud > .3 && mud < dry * .8, 'v bahně se jde pomaleji (sucho ' + dry.toFixed(2) + ' m, bahno ' + mud.toFixed(2) + ' m)');
  ok(await pg.evaluate(() => !!__dbg.S.st.z_swamp), 'hláška u bažiny');

  // starý save: prozkoumaná mapa v menší bitmapě se převede na správná místa
  const mig = await pg.evaluate(() => { const K = __dbg.KL, u = new Uint8Array(200 * 128); u[(20 + 64) * 200 + (10 + 64)] = 1; K.loadExp({ 0: K.rleEnc(u) }); const r = [K.explored(0, 10.5, 20.5), K.explored(0, 11.5, 20.5), K.explored(0, -90, -90)]; K.seed(0, 0, 2, 26); return r; });
  ok(mig[0] && !mig[1] && !mig[2], 'prozkoumaná mapa ze starého savu sedí i ve větším světě (' + mig + ')');

  // cesta pomocníků: z mýtiny k rybářské boudě obejde jezero
  const nav = await pg.evaluate(() => { const d = __dbg; d.navSync(); const pth = d.KW.navPath(-46, -74, -8, -74); let wet = 0, prev = [-46, -74]; for (const q of pth) { for (let t = 0; t <= 1; t += .05) { const x = prev[0] + (q[0] - prev[0]) * t, z = prev[1] + (q[1] - prev[1]) * t; if (d.inLake(x, z, -1)) wet++; } prev = q; } return { n: pth.length, wet, end: pth[pth.length - 1] }; });
  ok(nav.n > 1 && nav.wet === 0, 'cesta pomocníka vede kolem jezera, ne přes vodu (' + JSON.stringify(nav) + ')');

  // minimapa: malá sleduje hráče, velká ukáže celý svět
  await tp(-80, 40); await wait(400);
  const mb = await pg.evaluate(() => __dbg.MB.slice()); ok(mb[0] < -80 && mb[1] > -80 && mb[1] - mb[0] < 130, 'malá minimapa je výřez kolem hráče (' + mb.map(v => v.toFixed(0)) + ')');
  await pg.click('#map'); await wait(300);
  const big = await pg.evaluate(() => [__dbg.mapC.width, __dbg.MB[0], __dbg.MB[1]]); ok(big[0] > 400 && big[1] === -95 && big[2] === 175, 'velká minimapa ukáže celý svět (' + big + ')');
  await pg.click('#map'); await wait(300);
  ok(await pg.evaluate(() => __dbg.mapC.width === 240), 'minimapa jde zpátky zmenšit');
  ok(errs.length === 0, 'bez chyb na stránce' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close(); await b.close();
  console.log(fails ? fails + ' FAIL' : 'vše OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
