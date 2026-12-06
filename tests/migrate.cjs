// Test migrace savů v4 → v5 (z příběhu zmizela kuše na zábradlí: úkoly 'kuse' a 'zap').
// Spuštění: python3 server.py 18099 & ; node tests/migrate.cjs [url]
const PW = process.env.PW || '/home/deck/.npm/_npx/45df0b9154053328/node_modules/playwright-core';
const CHROME = process.env.CHROME || process.env.HOME + '/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome';
const { chromium } = require(PW);
const URL = process.argv[2] || 'http://127.0.0.1:18099/';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const OLD = 'chop,fire,plat,climb,caps,lift,mill,planks,hut,sleep,kuse,terrace,bed,hire,walk,bridge,scrap,shop,panel,solar,zap,radio,gate,battery,axe,xbow,meds,station,call,garden,barrel,potato,sellfood,gears,wheel,stone,forge,iron,traps,palisade,kills,railbridge,drezina,ride,colony,dlv,signal,redmoon'.split(',');

(async () => {
  const b = await chromium.launch({ executablePath: CHROME, args: process.env.CHROME_ARGS ? process.env.CHROME_ARGS.split(' ') : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 800, height: 600 } });
  const save = { v: 4, caps: 5, items: [], q: OLD.indexOf('radio'), built: { plat: 1, kuse: 1, zap: 1, hut: 1 },
    paid: { kuse: { plank: 6, caps: 20 }, zap: { part: 6, wire: 4, caps: 60 }, hut: { plank: 8, caps: 15 } }, store: [], px: 1, pz: 9, lv: 0 };
  await ctx.addInitScript(save => {
    if (sessionStorage.getItem('t_init')) return; sessionStorage.setItem('t_init', '1');
    localStorage.setItem('kor_profiles', JSON.stringify([{ id: 'pX', name: 'X' }]));
    localStorage.setItem('kor_pX_1', JSON.stringify(save)); localStorage.setItem('kor_active', 'kor_pX_1');
  }, save);
  const pg = await ctx.newPage();
  pg.on('pageerror', e => { console.log('pageerror', e.message); fails++; });
  await pg.goto(URL);

  // čistá migrace: každý úkol mimo kuši ukazuje po migraci na stejný úkol
  const r = await pg.evaluate(OLD => {
    const { migrate, QIDS } = __dbg, out = { same: true, bad: [] };
    OLD.forEach((id, q) => {
      const j = migrate({ v: 4, q, built: {}, paid: {} }), want = id === 'kuse' ? 'terrace' : id === 'zap' ? 'radio' : id;
      if (QIDS[j.q] !== want) { out.same = false; out.bad.push([id, QIDS[j.q]]); }
    });
    out.end = migrate({ v: 4, q: OLD.length, built: {} }).q === QIDS.length;
    out.v3 = QIDS[migrate({ v: 3, q: 9, built: {} }).q];   // v3 'tower' → kuše → po v5 terasa
    // v5 → v6: nové úkoly sklad a design za prkny; kdo je dál, pokračuje svým úkolem
    const V5 = QIDS.filter(k => k !== 'sklad' && k !== 'design');
    out.v5 = ['planks', 'hut', 'redmoon'].map(id => QIDS[migrate({ v: 5, q: V5.indexOf(id), built: {} }).q]).join();
    out.order = QIDS.slice(QIDS.indexOf('planks'), QIDS.indexOf('planks') + 4).join();
    return out;
  }, OLD);
  ok(r.same, 'migrace: úkoly se neposunou (' + JSON.stringify(r.bad) + ')');
  ok(r.end, 'migrace: dohraný příběh zůstane dohraný');
  ok(r.v5 === 'planks,hut,redmoon' && r.order === 'planks,sklad,design,hut', 'migrace v5 → v6: nové úkoly za prkny, ostatní pokračují (' + r.v5 + ')');
  ok(r.v3 === 'terrace', 'migrace v3 → v5: úkol věže přejde na terasu (' + r.v3 + ')');

  // načtený save: kuše zmizí, suroviny se vrátí, úkol je rádio
  await pg.click('#bPlay');
  await pg.waitForTimeout(2500);
  const s = await pg.evaluate(() => ({ v: __dbg.S.v, q: __dbg.QIDS[__dbg.S.q], b: __dbg.S.built, caps: __dbg.S.caps, st: __dbg.S.store.slice(), toast: document.querySelector('#toast').textContent }));
  ok(s.v === 6 && s.q === 'radio', 'save: verze 6, aktuální úkol rádio (' + s.q + ')');
  ok(!s.b.kuse && !s.b.zap && s.b.hut, 'save: kuše zmizela, ostatní stavby zůstaly');
  ok(s.caps === 85 && s.st.filter(i => i === 'plank').length === 6 && s.st.filter(i => i === 'part').length === 6 && s.st.filter(i => i === 'wire').length === 4, 'save: suroviny vráceny (víčka ' + s.caps + ', sklad ' + s.st.length + ')');
  ok(/Kuše na zábradlí zmizela/.test(s.toast), 'hráč dostane zprávu o zmizelé kuši');
  ok(!(await pg.locator('.lab', { hasText: 'Kuše na zábradlí' }).count()), 'pad kuše už není');

  await b.close();
  console.log(fails ? fails + ' chyb' : 'vše prošlo');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
