// Batoh a regál v reálném Chromiu (myš + dotyk): HUD batohu, přetížení zpomalí chůzi, uložit do regálu a vzít zpět.
// Start ?den=4 (regál v dílně už stojí); jediný testovací zásah: doplnění konzerv (window.give).
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.give=n=>{s.inv.konzervy=n;};window.secondDay=`)});});
  const url=new URL(process.argv[2]||'http://192.168.1.46:18124/spikes/prvni-noc/?v=batoh1');url.searchParams.set('den','4');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout});
  const btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const action=async name=>{try{await (mobile?btn(name).tap({timeout:8000}):btn(name).click({timeout:8000}));}
   catch(e){const st=await p.evaluate(()=>{const s=secondDay();return {x:+s.x.toFixed(2),z:+s.z.toFixed(2),level:s.level,inv:s.inv,buttons:[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)};});throw new Error(`Akce ${name} chybí: ${JSON.stringify(st)}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;
  const drag=async(dx,dz,ms)=>{const mx=ox+Math.round(52*(.786*dx-.618*dz)),my=oy+Math.round(52*(.618*dx+.786*dz));
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   await p.waitForTimeout(ms);if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();};
  async function walk(gx,gz,r=.3){for(let leg=0;leg<3;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],6000);return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  // batoh je vidět na postavě a v HUD
  assert.equal(await p.evaluate(()=>!!window.__pack),true,'batoh je připnutý na zádech postavy');
  assert.match(await p.locator('[data-k=pack]').textContent(),/0,8\/3 kg/);
  // přetížení: 9 konzerv = 3,6 kg > 3 kg → chůze je pomalejší
  const speed=async()=>{const a=await read();await drag(1,0,260);const b=await read();await drag(-1,0,260);return Math.hypot(b.x-a.x,b.z-a.z);};
  await walk(-2.0,-1.5,.3);const normal=await speed();await p.evaluate(()=>give(9));await p.waitForTimeout(150);
  assert.match(await p.locator('[data-k=pack]').textContent(),/3,6\/3 kg !/);const heavy=await speed();
  assert.ok(heavy<normal*.85,`přetížený jde pomaleji (${heavy.toFixed(2)} < ${normal.toFixed(2)})`);await shot('pretizeny');
  // regál v dílně: uložit vše, vzít zpět, zavřít
  await walk(-2.0,-1.5,.3);await walk(-.5,-2.75,.3);await action(/^Otevřít regál v dílně/);await action('Uložit: Konzervy (9)');
  let s=await read();assert.deepEqual([s.inv.konzervy,s.d2.store.shelf1.konzervy],[0,9]);assert.match(await p.locator('[data-k=pack]').textContent(),/0,0\/3 kg/);
  await shot('regal');await action('Vzít: Konzervy (9)');s=await read();assert.deepEqual([s.inv.konzervy,s.d2.store.shelf1.konzervy],[7,2],'vezme jen co se vejde do 3 kg');
  assert.match(await p.locator('#d2say').innerText(),/víc se do batohu nevejde/);await action('Zavřít regál');
  await btn(/^Otevřít regál v dílně \(2 ks\)/).waitFor({timeout:3000}); // regál ukazuje uložené kusy (tlačítko se překreslí v dalším snímku)
  // uložení hry zachová obsah regálu
  assert.equal(JSON.parse(JSON.stringify(await read())).d2.store.shelf1.konzervy,2);
  assert.deepEqual(errors,[]);console.log(`PASS ${tag}: batoh na zádech + HUD, přetížení zpomalí (${normal.toFixed(2)}→${heavy.toFixed(2)} m), regál uložit/vzít do nosnosti`);await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
