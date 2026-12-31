// Herní část people-shots.cjs: hráč, Marta a obyvatelé zblízka ve skutečné scéně, s filtrem i bez (?filtr=0).
module.exports = async (b, base, out) => {
 for (const filtr of ['0', '']) { const tag = filtr === '0' ? 'bez' : 's-filtrem', p = await b.newPage({viewport: {width: 1280, height: 800}}), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await p.route(/\/platform\.js\?/, async r => { const res = await r.fetch(); await r.fulfill({response: res, body: (await res.text()).replace('window.secondDay=', 'window.__t={s:()=>s,art:()=>art};window.secondDay=')}); });
  await p.goto(base + '?den=5&rychle=1' + (filtr ? '&filtr=' + filtr : '')); await p.waitForFunction(() => document.body.dataset.ready === '1', null, {timeout: 60000});
  await p.evaluate(() => { const s = __t.s(), d = s.d2; Object.assign(d, {beds: true, deck2: true, playerDeck: true, bridgeWest: true, clock: 10, rats: [], zombies: []}); d.marta.here = true; document.body.insertAdjacentHTML('beforeend', '<style>body>*:not(#view){visibility:hidden!important}</style>');
   const c = Community.ensure(s); for (const id of ['jirka', 'vera', 'hruby', 'bohous', 'ruzena', 'ota', 'lenka', 'tomas', 'kaja']) if (!c.members.some(m => m.id === id)) { const q = Community.spawnVisitor(s, id, {x: 7, y: 0, z: 7}); if (q.ok) { d.beds = true; const v = c.visitor; c.visitor = null; c.members.push({...v, id, level: 0}); } } });
  const shot = async (name, zoom, look, at) => { await p.evaluate(([z, a]) => { window.__survivorDebug = {zoom: z}; if (a) Object.assign(__t.s(), a); }, [zoom, at]); await p.waitForTimeout(look || 900); await p.screenshot({path: `${out}/hra-${name}-${tag}.png`}); };
  // přehlídka: obyvatelé v řadě vedle hráče na mýtině
  await p.evaluate(() => { const s = __t.s(); window.__row = setInterval(() => { s.d2.clock = 10; s.d2.rats = []; s.d2.zombies = []; const M = [s.d2.marta, ...s.d2.community.members]; M.forEach((m, i) => { Object.assign(m, {level: 0, y: 0, x: 2.6 + (i - 4.5) * .5 * 1.27, z: 5.4 - (i - 4.5) * .5 + (i % 2) * .4 - .8, heading: .67, moving: false, climbing: 0, link: null, pose: 'idle', chore: null, here: true, meal: null, carry: 0, work: null}); }); }, 5); Object.assign(s, {level: 0, y: 0, x: 3.3, z: 6.1, heading: .67, climbing: 0}); });
  await shot('prehlidka', 8.5, 3500); await shot('hrac', 3.2, 900);
  await p.keyboard.down('KeyD'); await p.waitForTimeout(350); await shot('beh', 4, 60); await p.keyboard.up('KeyD');
  const lad = async f => { await p.evaluate(f => { const s = __t.s(); Object.assign(s, {x: -1.42, z: 1.66, level: 0, y: 0, climbing: f, down: 0}); }, f); await shot('zebrik-' + Math.round(f * 100), 4.5, 250); }; await lad(.05); await lad(.45);
  await p.evaluate(() => clearInterval(window.__row)); console.log(tag, 'chyby', JSON.stringify(errors), 'postav', await p.evaluate(() => __t.art().peopleDebug().length)); await p.close(); }
};
