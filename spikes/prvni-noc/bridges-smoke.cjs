// Visuté lávky v reálném Chromiu (myš + dotyk): stavba tří lávek, přechod tam i zpět, plošiny na sousedních smrcích.
// Start ?den=4; jediný testovací zásah: doplnění prken a hřebíků (window.give).
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();assert.ok(src.includes('window.secondDay='));
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.give=()=>{s.inv.prkna=20;s.inv.hrebiky=4;};window.secondDay=`)});});
  const url=new URL(process.argv[2]||'http://192.168.1.46:18124/spikes/prvni-noc/?v=lavky1');url.searchParams.set('den','4');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:40000});
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout});
  const btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const action=async name=>{try{await (mobile?btn(name).tap({timeout:8000}):btn(name).click({timeout:8000}));}
   catch(e){const st=await p.evaluate(()=>{const s=secondDay();return {x:+s.x.toFixed(2),z:+s.z.toFixed(2),level:s.level,inv:s.inv,job:s.d2.job,buttons:[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)};});throw new Error(`Akce ${name} chybí: ${JSON.stringify(st)}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;
  async function walk(gx,gz,r=.3){for(let leg=0;leg<3;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],6000);return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
 async function cross(gx,gz,level){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz),mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
  if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
  try{await wait(l=>secondDay().level===l,level,15000);}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
  await p.evaluate(()=>give());const s0=await read();assert.equal(s0.level,1,'den 4 začíná na hlavní plošině');
  // západní lávka
  await walk(-3.4,-.62,.25);await action(/visutou lávku na západní/);await wait(()=>secondDay().d2.bridgeWest&&!secondDay().d2.job);
  await shot('lavka-zapad');
  await cross(-4.6,.95,5);
  // uprostřed přechodu postava klesne do průvěsu – ověřeno už tím, že došla; teď chůze po nové plošině
  await walk(-5.4,2.2,.3);assert.equal((await read()).level,5);await shot('plosina-zapad');
  // dlouhá lávka na daleký smrk (hřebíky z kůlny)
  await p.evaluate(()=>give());await walk(-5.86,1.85,.22);await action(/dlouhou lávku na daleký smrk/);await wait(()=>secondDay().d2.bridgeFar&&!secondDay().d2.job,null,20000);
  assert.equal((await read()).inv.hrebiky,0);
  await cross(-8.6,2,7);await shot('dalekysmrk');
  await cross(-6,1.85,5);
  await walk(-4.6,1.05,.25);await cross(-3.55,-.6,1);
  // lávka k pěstební plošině (zadní smrk)
  // zkratka dne 4 (laterDayShortcut) má lávku k pěstební plošině už postavenou (gardenDeck → bridgeEast): stavba se nenabízí, jen přechod
  await walk(-.58,-2.98,.25);{const d=(await read()).d2;assert.ok(d.bridgeEast&&d.gardenDeck,'den 4 začíná s hotovou lávkou k pěstební plošině');}
  assert.equal(await btn(/visutou lávku k pěstební plošině/).count(),0,'hotová lávka už se znovu nestaví');
  await cross(-.38,-8.45,6);
  const GD=await p.evaluate(()=>BaseLayout.decks.garden),gEnd=GD.ladder[1],gSite=GD.planterSite,gFront=[GD.tree[0]+.36,GD.rect[3]-.4]; // body na pěstební plošině z BaseLayout (relativně k plošině)
  await walk(GD.tree[0]+.06,GD.rect[3]-.35,.3);await shot('plosina-pestebni');
  await walk(gEnd[0],gEnd[2]-.05,.25);await cross(-.5,-3.08,1);
  assert.deepEqual(errors,[]);console.log(`PASS ${tag}: 2 lávky postaveny (třetí k pěstební plošině už stojí), přechod všemi tam i zpět, chůze po plošinách na sousedních smrcích`);await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
