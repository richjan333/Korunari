// Same frames for each pixel filter preset: meadow overview + close-up of the survivor, desktop and mobile.
const {chromium} = require(process.env.PW || 'playwright');
(async () => {
 const out = process.env.SHOTS, base = process.argv[2];
 const b = await chromium.launch({executablePath: process.env.CHROME, args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean)});
 try {
  for (const f of ['', 'a', 'b', 'c']) for (const mobile of [false, true]) {
   const p = await b.newPage({viewport: mobile ? {width: 390, height: 844} : {width: 1280, height: 800}, isMobile: mobile, hasTouch: mobile});
   const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) errors.push(m.text().slice(0, 300)); });
   await p.goto(base + (f ? '&filtr=' + f : '')); await p.waitForFunction(() => document.body.dataset.stage === 'wood', null, {timeout: 30000}); await p.waitForTimeout(1800);
   const tag = (f || '0') + '-' + (mobile ? 'mobil' : 'desktop');
   await p.screenshot({path: `${out}/${tag}.png`});
   if (!mobile) { await p.evaluate(() => { window.__survivorDebug = {zoom: 4.2, pose: 'idle'}; }); await p.waitForTimeout(700); await p.screenshot({path: `${out}/${f || '0'}-detail.png`}); }
   const fps = await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const g = () => { n++; if (performance.now() - t0 < 1500) requestAnimationFrame(g); else r(Math.round(n / 1.5)); }; requestAnimationFrame(g); }));
   console.log(tag, 'fps', fps, 'errors', JSON.stringify(errors)); await p.close();
  }
 } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
