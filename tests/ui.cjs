// Smoke test: hra pro jednoho hráče + základ hry spolu (fáze 1: avatary, jména, chat) + sekání hosta.
// Spuštění: python3 server.py 18099 & ; node tests/ui.cjs [url]
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };

async function player(b, name) {
  const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
  await ctx.addInitScript(name => {
    if (sessionStorage.getItem('t_init')) return;
    sessionStorage.setItem('t_init', '1');
    const id = 'p' + name;
    localStorage.setItem('kor_profiles', JSON.stringify([{ id, name }]));
    localStorage.setItem('kor_' + id + '_1', JSON.stringify({ v: 4, caps: 0, items: [], q: 0, built: {} }));
    localStorage.setItem('kor_active', 'kor_' + id + '_1');
  }, name);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => { console.log('[' + name + '] pageerror', e.message); fails++; });
  return { ctx, pg, name };
}
// postav hráče vedle nejbližšího živého stromu
const toTree = pg => pg.evaluate(() => {
  const P = __dbg.P; let best = null, bd = 1e9;
  for (const n of __dbg.nodes) if (n.alive && n.type === 'tree') { const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < bd) { bd = d; best = n; } }
  P.x = best.x + best.r + .5; P.z = best.z; return true;
});

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const A = await player(b, 'Adam'), B = await player(b, 'Bara');

  // --- hra pro jednoho ---
  await A.pg.goto(URL);
  ok(!(await A.pg.locator('text=Bez WebGL').isVisible().catch(() => false)), 'WebGL běží');
  await A.pg.click('#bPlay');
  await toTree(A.pg);
  await A.pg.waitForFunction(() => __dbg.S.items.includes('log'), null, { timeout: 20000 }).catch(() => {});
  ok(await A.pg.evaluate(() => __dbg.S.items.includes('log')), 'sólo: sekání dává klády');
  await A.pg.evaluate(() => dispatchEvent(new Event('beforeunload')));
  ok(await A.pg.evaluate(() => JSON.parse(localStorage.getItem('kor_pAdam_1')).items.includes('log')), 'sólo: uložení do pozice 1');

  // --- spolu ---
  await A.pg.click('#bNet');
  await A.pg.click('text=Založit místnost');
  await A.pg.waitForSelector('#netCode');
  const code = (await A.pg.textContent('#netCode')).trim();
  await A.pg.click('#netBox >> text=Zavřít');
  await B.pg.goto(URL + '?room=' + code);
  await B.pg.click('text=Připojit');
  await B.pg.waitForFunction(() => window.__dbg && __dbg.GUEST, null, { timeout: 15000 }).catch(() => {});
  ok(await B.pg.evaluate(() => __dbg.GUEST), 'Bára je ve světě zakladatele');
  await B.pg.waitForTimeout(1500);
  ok(await A.pg.locator('.bub.net', { hasText: 'Bara' }).count() === 1, 'Adam vidí jmenovku Báry');
  ok(await B.pg.locator('.bub.net', { hasText: 'Adam' }).count() === 1, 'Bára vidí jmenovku Adama');
  ok(/2\/4/.test(await A.pg.textContent('#bNet')), 'tlačítko Spolu ukazuje 2/4');

  await B.pg.keyboard.press('t');
  await B.pg.keyboard.type('ahoj les');
  await B.pg.keyboard.press('Enter');
  await A.pg.waitForTimeout(1000);
  ok(await A.pg.locator('.bub.net', { hasText: 'ahoj les' }).count() === 1, 'chat: Adam vidí zprávu Báry');

  // šípy a blesky zakladatele vidí i host
  await A.pg.evaluate(() => { __dbg.spawnE('dog', __dbg.P.x + 6, __dbg.P.z); });
  await B.pg.waitForFunction(() => __dbg.E.some(e => e.type === 'dog'), null, { timeout: 10000 }).catch(() => {});
  ok(await B.pg.evaluate(() => __dbg.E.some(e => e.type === 'dog')), 'host vidí psa ze snímku');
  // počítadlo u hosta: zachytí šíp/blesk, i když zmizí dřív, než se stihneme podívat
  await B.pg.evaluate(() => { window.__fx = [0, 0]; const a = __dbg.ARR, z = __dbg.ZAP, pa = a.push, pz = z.push;
    a.push = function (...x) { __fx[0]++; return pa.apply(this, x); }; z.push = function (...x) { __fx[1]++; return pz.apply(this, x); }; });
  await A.pg.evaluate(() => { const e = __dbg.E.find(q => q.type === 'dog'); __dbg.arrow(e, __dbg.P.x, 1.2, __dbg.P.z); __dbg.zap(e); });
  await B.pg.waitForFunction(() => __fx[0] && __fx[1], null, { timeout: 5000 }).catch(() => {});
  const fx = await B.pg.evaluate(() => __fx);
  ok(fx[0] > 0 && fx[1] > 0, 'host vidí šíp i blesk zakladatele (' + fx + ')');
  // host seká, výsledek počítá zakladatel a Bára ho dostane do svého batohu
  await B.pg.click('#bPlay').catch(() => {});
  await toTree(B.pg);
  await A.pg.waitForFunction(() => Object.values(__dbg.G).some(g => g.items.includes('log')), null, { timeout: 30000 }).catch(() => {});
  ok(await A.pg.evaluate(() => Object.values(__dbg.G).some(g => g.items.includes('log'))), 'spolu: Bára nasekala kládu (u zakladatele)');
  ok(await B.pg.evaluate(() => localStorage.getItem('kor_pBara_1')).then(v => JSON.parse(v).items.length === 0), 'spolu: Bářina vlastní hra zůstala nedotčená');

  await b.close();
  console.log(fails ? fails + ' chyb' : 'vše prošlo');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
