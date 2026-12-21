// Visual QA shots for the first-night forest: meadow, forest floor, survivor poses, settings panel.
// Usage: SHOTS=dir PW=... CHROME=... node spikes/prvni-noc/visual-shots.cjs URL
const {chromium} = require(process.env.PW || 'playwright');
(async () => {
 const out = process.env.SHOTS || '.', url = process.argv[2];
 const b = await chromium.launch({executablePath: process.env.CHROME, args: (process.env.CHROME_ARGS || '').split(' ').filter(Boolean)});
 try {
  for (const mobile of [false, true]) {
   const p = await b.newPage({viewport: mobile ? {width: 390, height: 844} : {width: 1280, height: 800}, isMobile: mobile, hasTouch: mobile});
   const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url || '')) errors.push(m.text().slice(0, 400)); });
   await p.goto(url); await p.waitForFunction(() => document.body.dataset.stage === 'wood', null, {timeout: 30000}); await p.waitForTimeout(1500);
   const tag = mobile ? 'mobil' : 'desktop';
   await p.screenshot({path: `${out}/louka-${tag}.png`});
   // walk (keyboard) a bit so the stride pose is captured mid-step
   if (!mobile) {
    await p.keyboard.down('KeyA'); await p.waitForTimeout(650); await p.screenshot({path: `${out}/chuze-${tag}.png`}); await p.keyboard.up('KeyA');
    await p.keyboard.down('KeyW'); await p.waitForTimeout(500); await p.keyboard.up('KeyW');
    await p.waitForTimeout(900); await p.screenshot({path: `${out}/stoji-${tag}.png`});
   }
   await p.click('#gear'); await p.waitForTimeout(300); await p.screenshot({path: `${out}/nastaveni-${tag}.png`});
   const fps = async () => p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1500) requestAnimationFrame(f); else r(Math.round(n / 1.5)); }; requestAnimationFrame(f); }));
   const res = {};
   for (const lod of [1, 4]) { await p.locator('#lod').fill(String(lod)); await p.waitForTimeout(400); res['lod' + lod] = await fps(); }
   await p.locator('#lod').fill('3'); await p.locator('#shadows').fill('3'); await p.click('#settingsClose'); await p.waitForTimeout(600);
   await p.screenshot({path: `${out}/stiny3-${tag}.png`});
   await p.click('#gear'); await p.locator('#shadows').fill('0'); await p.click('#settingsClose'); await p.waitForTimeout(500); await p.screenshot({path: `${out}/stiny0-${tag}.png`});
   await p.click('#gear'); await p.locator('#shadows').fill('2'); await p.click('#settingsClose');
   console.log(tag, 'fps', JSON.stringify(res), 'stored', await p.evaluate(() => localStorage.getItem('korunari.prvniNoc.grafika')), 'errors', JSON.stringify(errors));
   await p.close();
  }
 } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
