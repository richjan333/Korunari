// Test zvuků (audio.js): efekty se přehrají bez chyb, zásah a sekání mají vlastní zvuk, ambient se řídí světem
// (bažina, noc, podzemí), mrtvolák poblíž sténá, hlasitost a ztlumení se ukládají a jsou ve Vzhledu.
// Spuštění: tests/run-all.sh tests/sound.cjs
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const save = { v: 6, caps: 0, items: [], store: [], q: 20, time: 20, st: { bhint: 1 }, built: { fire: 1, plat: 1, lift: 1, mill: 1, sklad: 1, hut: 1 }, px: 3, pz: 12, lv: 0 };

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: ['--autoplay-policy=no-user-gesture-required'].concat((process.env.CHROME_ARGS || '').split(' ').filter(Boolean)) });
  const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
  await ctx.addInitScript(s => {
    if (sessionStorage.getItem('t_init')) return; sessionStorage.setItem('t_init', '1');
    localStorage.clear(); localStorage.setItem('kor_profiles', JSON.stringify([{ id: 'pA', name: 'A' }]));
    localStorage.setItem('kor_pA_1', JSON.stringify(s)); localStorage.setItem('kor_active', 'kor_pA_1');
  }, save);
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(URL); await pg.click('#bPlay'); await pg.waitForTimeout(500);
  const wait = ms => pg.waitForTimeout(ms);

  const st = await pg.evaluate(async () => { const c = KA.ctx(); for (let i = 0; i < 20 && c && c.state !== 'running'; i++) await new Promise(r => setTimeout(r, 100)); return c && c.state; });
  ok(st === 'running', 'po kliknutí na Hrát běží AudioContext (' + st + ')');

  // všechny efekty jdou zahrát (i s polohou)
  const all = await pg.evaluate(() => KA.keys.map(k => [k, KA.play(k), KA.play(k, { d: 6, dx: -3 })]).filter(r => !r[1] || !r[2]));
  ok(all.length === 0, 'všech ' + (await pg.evaluate(() => KA.keys.length)) + ' efektů se přehraje' + (all.length ? ': chybí ' + JSON.stringify(all) : ''));

  // herní události mají vlastní zvuk
  const ev = await pg.evaluate(() => {
    const p0 = Object.assign({}, KA.played), d = __dbg;
    sfx('coin');
    const e = { x: d.P.x + 2, z: d.P.z, hp: 2, type: 'zombie', g: new d.scene.constructor() }; dmg(e, 1); dmg(e, 1);
    const n = d.nodes.find(n => n.item === 'log'); if (n) { const hp = n.hp; hitNode(n, 'p'); n.hp = hp; }
    const df = k => (KA.played[k] || 0) - (p0[k] || 0);
    return { coin: df('coin'), hit: df('hit'), kill: df('kill'), chop: df('chop'), hasLog: !!n };
  });
  ok(ev.coin === 1 && ev.hit === 1 && ev.kill === 1, 'víčka, zásah a skolení nepřítele mají zvuk (' + JSON.stringify(ev) + ')');
  ok(!ev.hasLog || ev.chop === 1, 'sekání stromu ťuká');

  // ambient: bažina a noc (cvrčci), mrtvolák poblíž sténá
  await pg.evaluate(() => { const d = __dbg; d.P.x = d.SWAMP.x; d.P.z = d.SWAMP.z + d.SWAMP.r + 2; });
  await wait(800);
  const sw = await pg.evaluate(() => Object.assign({}, KA.amb));
  ok(sw.swamp > .02 && sw.under === 0, 'u bažiny je slyšet bažina (' + JSON.stringify(sw) + ')');
  await pg.evaluate(() => { const d = __dbg; d.P.x = 3; d.P.z = 12; d.S.time = Math.floor(d.S.time / 160) * 160 + 125; KA.events = {}; });
  await pg.waitForFunction(() => KA.events.cricket > 0, null, { timeout: 12000 }).catch(() => { });
  ok(await pg.evaluate(() => KA.events.cricket > 0 && !KA.events.bird), 'v noci cvrkají cvrčci, ptáci ne (' + JSON.stringify(await pg.evaluate(() => KA.events)) + ')');
  await pg.evaluate(() => { const d = __dbg; d.P.hp = 99; d.spawnE('zombie', d.P.x + 4, d.P.z + 1); });
  await pg.waitForFunction(() => KA.events.groan > 0, null, { timeout: 15000 }).catch(() => { });
  ok(await pg.evaluate(() => KA.events.groan > 0), 'mrtvolák poblíž sténá');
  await pg.evaluate(() => { const d = __dbg; d.P.hp = 5; d.S.time = Math.floor(d.S.time / 160) * 160 + 180; });

  // ztlumení a hlasitost: ve Vzhledu, uloží se
  await pg.click('#bStyle'); await wait(200);
  const ui = await pg.evaluate(() => ({ n: document.querySelectorAll('#lookV input[type=range]').length, m: document.getElementById('lookM').textContent }));
  ok(ui.n === 3, 'Vzhled má tři posuvníky hlasitosti (' + JSON.stringify(ui) + ')');
  await pg.evaluate(() => { const r = document.getElementById('vol_a'); r.value = 25; r.dispatchEvent(new Event('input')); });
  await pg.click('#lookM'); await wait(100);
  const mu = await pg.evaluate(() => ({ muted: KA.muted, play: KA.play('coin'), ls: localStorage.getItem('kor_mute'), vol: JSON.parse(localStorage.getItem('kor_vol') || '{}').a, dis: document.getElementById('vol_m').disabled }));
  ok(mu.muted && mu.play === false && mu.ls === '1' && mu.dis, 'tlačítko Zvuk ztlumí všechno (' + JSON.stringify(mu) + ')');
  ok(mu.vol === .25, 'hlasitost okolí se uloží');
  await pg.click('#lookM'); await pg.click('#lookX');
  ok(await pg.evaluate(() => !KA.muted && KA.play('coin')), 'po zapnutí zvuk zase hraje');

  ok(errs.length === 0, 'bez chyb na stránce' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close(); await b.close();
  console.log(fails ? fails + ' FAIL' : 'vše OK'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
