const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.fixture=()=>{Object.assign(s,{day:3,stage2:'d3day',x:-3.6,y:4.55,z:-1.83,level:2});Object.assign(s.inv,{prkna:5,konzervy:2});Object.assign(s.d2,{deck2:true,shelf2:true,beds:true,saw:true,firePit:true});Wires.migrate(s);};window.secondDay=`)});});
  const url=process.argv[2]||'http://192.168.1.46:18124/spikes/prvni-noc/?v=kamerasave&den=2';
  const ready=()=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});
  await p.goto(url);await ready();await p.evaluate(()=>fixture());
  const btn=name=>p.getByRole('button',{name,exact:true}),action=name=>mobile?btn(name).tap({timeout:5000}):btn(name).click({timeout:5000});
  const camera=()=>p.evaluate(()=>korunariCamera());
  // kamera dojíždí po snímcích: na vytíženém stroji nestačí pevná pauza, čeká se, až se přestane hýbat
  const settled=async()=>{await p.waitForTimeout(1000);let prev=await camera();for(let i=0;i<20;i++){await p.waitForTimeout(400);const now=await camera();if(Math.hypot(...now.focus.map((v,j)=>v-prev.focus[j]))<.01)return;prev=now;}};
  const state=()=>p.evaluate(()=>{const s=secondDay();return {day:s.day,level:s.level,x:s.x,y:s.y,z:s.z,inv:s.inv,deck:s.d2.deck2,shelf:s.d2.shelf2};});
  const shot=key=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/${key}-${tag}.png`}):Promise.resolve();
  if(process.env.ONLY!=='save'){
   await settled();const upper=await camera();await action('Slézt na hlavní plošinu');await p.waitForFunction(()=>secondDay().level===1);await settled();const main=await camera();
   assert.ok(upper.focus[1]-main.focus[1]>.6,`Kamera po sestupu nepřešla na hlavní patro: ${JSON.stringify({upper,main})}`);
   const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?465:415,x=ox+42,y=oy+30;
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});}
   else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(x,y);}
   try{await p.waitForFunction(()=>secondDay().x>-2.15,null,{timeout:6000});}
   finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}
   await settled();const walked=await camera();assert.ok(walked.focus[0]-main.focus[0]>.6,'Kamera nesleduje chůzi po hlavní plošině');await shot('hlavni');
  }
  if(process.env.ONLY!=='camera'){
   const saved=await state();await action('Nastavení');await action('Uložit hru');await p.getByRole('status').filter({hasText:'Hra uložena'}).waitFor();await shot('ulozeno');
   await p.reload();await ready();assert.equal((await state()).day,2);await action('Nastavení');await action('Načíst hru');
   await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();assert.deepEqual(await state(),saved);
   await action('Zavřít');await p.evaluate(()=>fixture());await action('Slézt na hlavní plošinu');
   await p.waitForFunction(()=>secondDay().y<4.4&&secondDay().level===2);await action('Nastavení');
   const onLadder=await state();assert.equal(onLadder.level,2);await action('Uložit hru');await p.reload();await ready();
   await action('Nastavení');await action('Načíst hru');assert.deepEqual(await state(),onLadder);
   await action('Zavřít');await p.waitForFunction(()=>secondDay().level===1);await action('Nastavení');const beforeCorruption=await state();
   await p.evaluate(()=>localStorage.setItem('korunari.prvniNoc.save','{neplatná data'));await action('Načíst hru');
   await p.getByRole('status').filter({hasText:'Poškozená'}).waitFor();assert.deepEqual(await state(),beforeCorruption);
  }
  assert.deepEqual(errors,[]);console.log(`PASS ${tag}: ${process.env.ONLY||'kamera + uložení a načtení po reloadu'}`);await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});