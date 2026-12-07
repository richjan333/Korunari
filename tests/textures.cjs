// Test textur povrchů: atlas se načte, přepínač Vypnuté/Jemné/Výrazné mění sílu i obraz, volba se pamatuje,
// shadery se přeloží bez chyb, menu Vzhled má tři tlačítka.
// Spuštění: python3 server.py 18099 & ; node tests/textures.cjs [url]   (nebo tests/run-all.sh)
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const save = { v: 5, caps: 0, items: [], store: [], q: 20, time: 20, st: { bhint: 1 }, built: { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1, hut: 1, solar: 1 }, px: 0, pz: 0, lv: 1 };

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean) });
  const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
  await ctx.addInitScript(s => {
    if (sessionStorage.getItem('t_init')) return; sessionStorage.setItem('t_init', '1');
    localStorage.clear(); localStorage.setItem('kor_profiles', JSON.stringify([{ id: 'pA', name: 'A' }]));
    localStorage.setItem('kor_pA_1', JSON.stringify(s)); localStorage.setItem('kor_active', 'kor_pA_1'); localStorage.setItem('kor_lbl', 'off');
  }, save);
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  pg.on('console', m => { if (m.type() === 'error' || /WebGLProgram|ERROR:/.test(m.text())) errs.push(m.text().slice(0, 300)); });
  await pg.goto(URL); await pg.click('#bPlay');
  await pg.waitForFunction(() => window.__dbg && __dbg.TEXOK, null, { timeout: 10000 }).catch(() => {});
  ok(await pg.evaluate(() => __dbg.TEXOK), 'atlas textur se načetl');
  ok(await pg.evaluate(() => __dbg.TEXV === 'full' && __dbg.CUT.uTexK.value === 1), 'výchozí volba je Výrazné');
  ok(await pg.evaluate(() => __dbg.PIXS === 2), 'výchozí velikost pixelu je Jemný 2×');
  ok(await pg.evaluate(() => __dbg.CUT.uTexM.value.every(v => v > .3 && v < 1)), 'průměrné jasy dlaždic jsou rozumné (normalizace)');
  const snap = async v => { await pg.evaluate(v => __dbg.setTex(v), v); await pg.waitForTimeout(500); return pg.screenshot({ clip: { x: 200, y: 150, width: 400, height: 300 } }); };
  const off = await snap('off'), full = await snap('full');
  ok(await pg.evaluate(() => __dbg.CUT.uTexK.value === 1), 'Výrazné = plná síla');
  ok(Buffer.compare(off, full) !== 0, 'zapnuté textury mění obraz');
  ok(await pg.evaluate(() => localStorage.getItem('kor_tex') === 'full'), 'volba se uloží');
  await pg.evaluate(() => __dbg.setTex('off'));
  ok(await pg.evaluate(() => __dbg.CUT.uTexK.value === 0), 'Vypnuté = síla 0');
  await pg.reload(); await pg.click('#bPlay'); await pg.waitForFunction(() => __dbg.TEXOK, null, { timeout: 10000 }).catch(() => {});
  ok(await pg.evaluate(() => __dbg.TEXV === 'off' && __dbg.CUT.uTexK.value === 0), 'po načtení zůstane Vypnuté');
  await pg.evaluate(() => openLook());
  ok(await pg.evaluate(() => document.querySelectorAll('#lookT button').length === 3), 'Vzhled má tři tlačítka textur');
  await pg.click('#lookT button:nth-child(2)');
  ok(await pg.evaluate(() => __dbg.TEXV === 'soft'), 'tlačítko v menu přepne texturu');
  ok(errs.length === 0, 'bez chyb v konzoli' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close(); await b.close();
  console.log(fails ? fails + ' FAIL' : 'vše OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
