// Test hry spolu (fáze 2): 3 hráči, zakladatel odejde, svět převezme další hráč.
// Ověřuje hlavně, že převzatý svět nikdy nepřepíše vlastní uložené pozice hráče.
// Spuštění: python3 server.py 18099 & ; node tests/coop.cjs [url]
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

// save = {slot: caps}; každá pozice má jiný počet víček, ať se dá poznat
async function player(b, name, saves) {
  const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
  await ctx.addInitScript(([name, saves]) => {
    if (sessionStorage.getItem('t_init')) return;
    sessionStorage.setItem('t_init', '1');
    const id = 'p' + name;
    localStorage.setItem('kor_profiles', JSON.stringify([{ id, name }]));
    for (const [slot, caps] of Object.entries(saves))
      localStorage.setItem('kor_' + id + '_' + slot, JSON.stringify({ v: 4, caps, items: [], q: 0, built: {} }));
    localStorage.setItem('kor_active', 'kor_' + id + '_1');
  }, [name, saves]);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => { console.log('[' + name + '] pageerror', e.message); fails++; });
  return { ctx, pg, name };
}
const ls = (p, k) => p.pg.evaluate(k => localStorage.getItem(k), k);
const caps = async (p, k) => { const v = await ls(p, k); return v ? JSON.parse(v).caps : null; };

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(' ') : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  // Bára má plné pozice 1 a 2, Cyril má plné všechny tři pozice
  const A = await player(b, 'Adam', { 1: 500 });
  const B = await player(b, 'Bara', { 1: 111, 2: 222 });
  const C = await player(b, 'Cyril', { 1: 1, 2: 2, 3: 3 });

  await A.pg.goto(URL);
  await A.pg.click('#bPlay');
  await A.pg.click('#bNet');
  await A.pg.click('text=Založit místnost');
  await A.pg.waitForSelector('#netCode');
  const code = (await A.pg.textContent('#netCode')).trim();
  ok(code.length === 4, 'místnost založena: ' + code);

  for (const P of [B, C]) {
    await P.pg.goto(URL + '?room=' + code);
    await P.pg.click('text=Připojit');
  }
  for (const P of [B, C]) await P.pg.waitForFunction(() => window.__dbg && __dbg.GUEST && __dbg.S.caps === 500, null, { timeout: 15000 }).catch(() => {});
  for (const P of [B, C]) {
    ok(await P.pg.evaluate(() => __dbg.GUEST), P.name + ' je host ve světě zakladatele');
    ok(await P.pg.evaluate(() => __dbg.S.caps) === 500, P.name + ' vidí víčka zakladatele (500)');
  }
  ok(await A.pg.evaluate(() => Object.keys(__dbg.G).length) === 2, 'zakladatel eviduje 2 hosty');

  // hosté mají pořád své vlastní pozice nedotčené
  ok(await caps(B, 'kor_pBara_1') === 111 && await caps(B, 'kor_pBara_2') === 222, 'Bára má své pozice nedotčené během hry');

  await A.ctx.close();
  await sleep(4000);
  const bg = await B.pg.evaluate(() => __dbg.GUEST), cg = await C.pg.evaluate(() => __dbg.GUEST);
  ok(!bg && cg, 'svět převzala Bára, Cyril zůstal hostem');
  ok(await B.pg.evaluate(() => __dbg.S.caps) === 500, 'Bára drží svět zakladatele (500 víček)');
  ok(await caps(B, 'kor_pBara_1') === 111, 'Bára: pozice 1 nedotčená');
  ok(await caps(B, 'kor_pBara_2') === 222, 'Bára: pozice 2 nedotčená');
  ok(await caps(B, 'kor_pBara_3') === 500, 'Bára: převzatý svět uložen do volné pozice 3');
  ok(await ls(B, 'kor_active') === 'kor_pBara_1', 'Bára: aktivní pozice se nezměnila');
  ok(await B.pg.evaluate(() => Object.keys(__dbg.G).length) === 1, 'Bára eviduje Cyrila jako hosta');

  // Bára odejde (zavře okno) → svět přebírá Cyril, který nemá volnou pozici
  await B.pg.evaluate(() => dispatchEvent(new Event('beforeunload')));
  await B.ctx.close();
  await sleep(4000);
  ok(!(await C.pg.evaluate(() => __dbg.GUEST)), 'svět převzal Cyril');
  for (const s of [1, 2, 3]) ok(await caps(C, 'kor_pCyril_' + s) === s, 'Cyril: pozice ' + s + ' nedotčená');
  const tk = await caps(C, 'kor_pCyril_t');
  ok(tk === 500, 'Cyril: převzatý svět uložen zvlášť jako „převzatý svět“ (' + tk + ')');
  ok(await ls(C, 'kor_active') === 'kor_pCyril_1', 'Cyril: aktivní pozice se nezměnila');

  await C.pg.evaluate(() => { sessionStorage.removeItem('kor_coop'); });
  await C.pg.goto(URL);
  await C.pg.click('#bProf');
  await C.pg.waitForSelector('#menu:not(.hide)');
  await C.pg.click('#menuBox .prow .btn');
  ok(await C.pg.locator('text=Převzatý svět').count() > 0, 'Cyril vidí v menu „Převzatý svět“');
  await b.close();
  console.log(fails ? fails + ' chyb' : 'vše prošlo');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
