// Jedno rozbalovací menu místo tří panelů (Kompas, Volitelné příležitosti, Martiny zakázky): zavřené je jen jedno malé tlačítko,
// rozbalené má všechny tři části i s funkcemi. Chromium, myš + emulovaný dotyk. node menu-smoke.cjs [url]  (PW, CHROME, CHROME_ARGS, DESKTOP_ONLY)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',vp=mobile?{width:390,height:844}:{width:1280,height:800},p=await browser.newPage({viewport:vp,isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await p.waitForTimeout(1200);
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/menu-${k}-${tag}.png`}):null;
  // 1) zavřeno: v navigaci je viditelné jediné tlačítko menu, ne tři panely
  const visibleKids=()=>p.evaluate(()=>[...document.querySelectorAll('#campaign-nav > *')].filter(e=>e.getBoundingClientRect().height>0).map(e=>e.id));
  assert.deepEqual(await visibleKids(),['campaign-menu'],'jediný panel v navigaci');
  const closed=await p.locator('#campaign-menu').boundingBox();assert.ok(closed.height<=52&&closed.height>=44,`zavřené menu je jedno tlačítko (${closed.height})`);
  assert.equal(await p.locator('#campaign-menu').getAttribute('open'),null);
  for(const id of ['campaign-guide','opportunities','marta-queue'])assert.ok(await p.locator('#'+id).isHidden(),id+' je zavřený v menu');
  await shot('zavreno');
  // 2) rozbaleno: všechny tři části a jejich funkce
  await tap(p.locator('#campaign-menu > summary'));
  for(const id of ['campaign-guide','opportunities','marta-queue'])assert.ok(await p.locator('#'+id).isVisible(),id+' je v menu');
  assert.match(await p.locator('#campaign-guide').innerText(),/kompas/i);assert.match(await p.locator('#opportunities').innerText(),/volitelné příležitosti[\s\S]*(◇|✓)/i);
  assert.match(await p.locator('#marta-queue').innerText(),/martiny zakázky \(0\)[\s\S]*nemá žádnou zakázku/i);
  const open=await p.locator('#campaign-menu').boundingBox(),hud=await p.locator('#d2ui').boundingBox().catch(()=>null);
  assert.ok(open.x>=0&&open.y>=0&&open.x+open.width<=vp.width&&open.y+open.height<=vp.height,'otevřené menu se vejde na obrazovku');
  assert.ok(open.height<=vp.height*.62,`otevřené menu nezakrývá většinu výhledu (${open.height.toFixed(0)} z ${vp.height})`);
  if(!mobile&&await p.locator('#campaign-menu #d2ui').count()){ // na PC je inventář součástí menu; batoh a stav postavy v levé liště menu nesmí zakrýt
   const body=await p.locator('#campaign-menu-body').boundingBox(),bar=await p.locator('#top-status').boundingBox();
   assert.ok(body.x>=bar.x+bar.width-1||body.y>=bar.y+bar.height||body.y+body.height<=bar.y,'menu nepřekrývá stav postavy a batoh');}
  else if(hud&&!mobile)assert.ok(open.x+open.width<=hud.x,'menu nepřekrývá inventář');
  await shot('otevreno');
  // 3) Kompas funguje: volba cíle se uloží a menu se zavře, ať nezakrývá výhled
  const goal=p.locator('#campaign-goal'),opts=await goal.locator('option').allTextContents();assert.ok(opts.length>=2,'kompas nabízí cíle: '+opts.join('|'));
  await goal.selectOption({index:1});assert.equal(await p.locator('#campaign-menu').getAttribute('open'),null,'po volbě cíle se menu zavře');
  await p.locator('#marker').waitFor({state:'visible',timeout:5000}).catch(()=>{});assert.ok(await p.locator('#marker').isVisible(),'značka cíle je vidět');
  await tap(p.locator('#campaign-menu > summary'));assert.notEqual(await goal.inputValue(),'','volba cíle zůstala');await tap(p.locator('#campaign-menu > summary'));
  assert.deepEqual(errors,[],errors.join('|'));
  console.log(`PASS ${tag}: jedno menu (zavřené ${closed.height}px, otevřené ${open.height.toFixed(0)}px), kompas, příležitosti, zakázky Marty`);await p.close();
 }}finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exit(1);});
