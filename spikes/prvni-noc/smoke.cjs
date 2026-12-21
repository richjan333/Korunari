const assert = require('node:assert/strict');
const { chromium } = require(process.env.PW || 'playwright');
const url = process.argv[2] || 'http://192.168.1.46:18124/spikes/prvni-noc/chata.html';
(async () => {
 const b = await require('./smoke-launch.cjs')(chromium);
 try {
  for(const mobile of [false,true]) {
   const p = await b.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
   const errors=[]; p.on('pageerror',e=>errors.push(e.message));
   const storage=()=>p.evaluate(()=>[localStorage.length,sessionStorage.length]);
   const click=async selector=>{const el=p.locator(selector); await (mobile?el.tap():el.click());};
   const stage=async id=>p.waitForFunction(id=>document.body.dataset.stage===id,id,{timeout:15000});
   await p.goto(url); assert.equal(await p.title(),'Korunáři — První noc');
   await stage('wood'); const before=await storage();
   assert.equal(await p.locator('#action').innerText(),'Jít pro dřevo');
   assert.equal(await p.locator('#cut').isDisabled(),true);
   await click('#action'); await stage('build'); assert.equal(await p.locator('#wood').innerText(),'4 / 4');
   await click('#action'); await stage('climb'); assert.equal(await p.locator('#wood').innerText(),'0 / 4');
   await click('#action'); await stage('lamp');
   assert.equal(await p.locator('#cut').getAttribute('aria-pressed'),'true');
   await click('#cut'); await p.waitForFunction(()=>document.querySelector('#cut').getAttribute('aria-pressed')==='false');
   await p.waitForTimeout(600);
   if(!mobile && process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+'/exterier.png'});
   await click('#cut'); await p.waitForFunction(()=>document.querySelector('#cut').getAttribute('aria-pressed')==='true');
   await click('#action'); await stage('done'); assert.match(await p.locator('#objective').innerText(),/První noc/);
   await p.waitForTimeout(1800);
   if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+(mobile?'/rez-mobil.png':'/rez-desktop.png')});
   assert.deepEqual(await storage(),before); assert.deepEqual(errors,[]);
   await click('#restart'); await stage('wood');
   assert.equal(await p.locator('#cut').isDisabled(),true);
   console.log(`PASS ${mobile?'mobilní emulace s tap':'desktop'}: dřevo → stavba → výstup → řez i fasáda → lucerna → restart; bez zápisu do úložiště a bez JS chyb`);
   await p.close();
  }
 } finally {await b.close();}
})().catch(err=>{ console.error(err); process.exitCode=1; });
