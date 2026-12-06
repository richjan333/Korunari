// Test okna skladu: sólo (klik, podržení, Vložit vše, Zavřít) a host ve světě zakladatele.
// Spuštění: python3 server.py 18099 & ; node tests/store.cjs [url]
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
const cnt = (a, t) => a.filter(x => x === t).length;
const st = p => p.pg.evaluate(() => ({ it: __dbg.S.items.slice(), sk: __dbg.S.store.slice() }));
const toPad = p => p.pg.evaluate(() => { const P = __dbg.P; P.lv = 1; P.y = __dbg.KW.DY; P.x = -2.9; P.z = 1.4; P.climb = null; });
const away = p => p.pg.evaluate(() => { const P = __dbg.P; P.x = -1; P.z = .5; });
const item = (p, col, name) => p.pg.locator('#store .col').nth(col).locator('.it', { hasText: name });

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(' ') : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const built = { fire: 1, plat: 1, lift: 1, sklad: 1, hut: 1 }; // bez pily, ta by si klády ze skladu brala
  const A = await player(b, 'Adam', { v: 4, caps: 0, items: ['log', 'log', 'log', 'plank'], store: ['scrap', 'scrap'], q: 20, built, px: -1, pz: .5, lv: 1, time: 20 });
  await A.pg.goto(URL);
  await A.pg.click('#bPlay');
  await A.pg.waitForTimeout(500);
  ok(!(await A.pg.isVisible('#store')), 'mimo pad je okno skladu zavřené');
  await toPad(A);
  await A.pg.waitForSelector('#store', { state: 'visible', timeout: 5000 }).catch(() => {});
  ok(await A.pg.isVisible('#store'), 'na padu skladu se otevře okno');
  ok(/Batoh 4\/\d+/.test(await A.pg.textContent('#store')) && await item(A, 1, 'šrot').count() === 1, 'okno ukazuje batoh i sklad seskupené po surovinách');

  await item(A, 0, 'klády').click();
  await A.pg.waitForTimeout(200);
  let s = await st(A);
  ok(cnt(s.it, 'log') === 2 && cnt(s.sk, 'log') === 1, 'klik vloží 1 kus');
  // podržení přesune všechny kusy daného druhu
  const bb = await item(A, 0, 'klády').boundingBox();
  await A.pg.mouse.move(bb.x + 20, bb.y + 10); await A.pg.mouse.down(); await A.pg.waitForTimeout(700); await A.pg.mouse.up();
  await A.pg.waitForTimeout(200);
  s = await st(A);
  ok(cnt(s.it, 'log') === 0 && cnt(s.sk, 'log') === 3, 'podržení vloží všechny klády');
  await item(A, 1, 'šrot').click({ modifiers: ['Shift'] });
  await A.pg.waitForTimeout(200);
  s = await st(A);
  ok(cnt(s.it, 'scrap') === 2 && cnt(s.sk, 'scrap') === 0, 'Shift + klik vezme ze skladu všechen šrot');
  await A.pg.click('#store >> text=Vložit vše');
  await A.pg.waitForTimeout(200);
  s = await st(A);
  ok(s.it.length === 0 && s.sk.length === 6, 'Vložit vše vysype batoh do skladu');
  await A.pg.click('#store >> text=Zavřít');
  await A.pg.waitForTimeout(300);
  ok(!(await A.pg.isVisible('#store')), 'Zavřít okno zavře');
  await away(A); await A.pg.waitForTimeout(300); await toPad(A);
  await A.pg.waitForSelector('#store', { state: 'visible', timeout: 5000 }).catch(() => {});
  ok(await A.pg.isVisible('#store'), 'po návratu na pad se okno zase otevře');
  await away(A); await A.pg.waitForTimeout(300);
  ok(!(await A.pg.isVisible('#store')), 'odchodem z padu se okno zavře');

  // host ve světě zakladatele: přesun jde přes zakladatele, sklad je společný
  await A.pg.click('#bNet');
  await A.pg.click('text=Založit místnost');
  await A.pg.waitForSelector('#netCode');
  const code = (await A.pg.textContent('#netCode')).trim();
  await A.pg.click('#netBox >> text=Zavřít');
  const B = await player(b, 'Bara', { v: 4, caps: 0, items: [], q: 0, built: {} });
  await B.pg.goto(URL + '?room=' + code);
  await B.pg.click('text=Připojit');
  await B.pg.waitForFunction(() => window.__dbg && __dbg.GUEST && __dbg.S.built.sklad, null, { timeout: 15000 }).catch(() => {});
  await toPad(B);
  await B.pg.waitForSelector('#store', { state: 'visible', timeout: 8000 }).catch(() => {});
  ok(await B.pg.isVisible('#store'), 'host: okno skladu se otevře');
  await B.pg.waitForTimeout(800);
  await item(B, 1, 'klády').click();
  await A.pg.waitForFunction(() => Object.values(__dbg.G).some(g => g.items.includes('log')), null, { timeout: 6000 }).catch(() => {});
  ok(await A.pg.evaluate(() => Object.values(__dbg.G).some(g => g.items.filter(i => i === 'log').length === 1) && __dbg.S.store.filter(i => i === 'log').length === 2), 'host vzal kládu: u zakladatele je v jeho batohu a ve skladu ubyla');
  await B.pg.waitForFunction(() => __dbg.S.items.includes('log'), null, { timeout: 5000 }).catch(() => {});
  ok(await B.pg.evaluate(() => __dbg.S.items.includes('log') && __dbg.S.store.filter(i => i === 'log').length === 2), 'host vidí kládu v batohu a sklad ze snímku');

  await b.close();
  console.log(fails ? fails + ' chyb' : 'vše prošlo');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
