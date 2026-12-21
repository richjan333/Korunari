// Kůlna jako skutečná výprava (Chromium, GPU přes smoke-launch.cjs; desktop myš + emulovaný dotyk). Cesta ovládáním, ne teleportem:
// hráč sleze žebříkem, pak je držen „joystick“ (myš / dotyk přes CDP) po trase Campaign.routes.shed, zpět stejně a nahoru žebříkem.
// FIXTURE: start ?den=5&rychle=1 (hotová základna ze startu dne 5); koridor se kontroluje i geometricky proti art.obstacles.
// node shed-expedition-smoke.cjs [url]   (PW, CHROME, CHROME_ARGS, SHOTS, DESKTOP_ONLY)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await (await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile})).newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18180/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,t=15000)=>p.waitForFunction(fn,arg,{timeout:t}),btn=n=>p.getByRole('button',{name:n,exact:typeof n==='string'});
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/shed-${k}-${tag}.png`}):null;
  const action=async n=>{try{await (mobile?btn(n).tap({timeout:8000}):btn(n).click({timeout:8000}));}catch(e){throw new Error(`Akce ${n} chybí: ${JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('#commands button,#nearby-actions button')].filter(b=>b.offsetParent).map(b=>b.textContent)))}`,{cause:e});}};
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;let maxStep=0,steps=0;
  async function walk(gx,gz,r=.5){for(let leg=0;leg<8;leg++){let {x,z}=await read();const dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await p.waitForFunction(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],{timeout:7000});return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}
   const b=await read();maxStep=Math.max(maxStep,Math.hypot(b.x-x,b.z-z));steps++;}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  // 1) geometrie: koridor trasy je volný (žádná překážka na úrovni země neleží blíž než poloměr + hráč), kůlna je daleko
  const geo=await p.evaluate(()=>{const R=Campaign.routes.shed,pts=[[-1.42,1.66],...R],obs=__t.art().obstacles.filter(o=>(o.lv||0)===0&&!(o.need&&!(__t.s().d2&&__t.s().d2[o.need]))&&!(o.d2&&__t.s().day<2));let worst=9,at=null,n=0;
   for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let t=0;t<=L;t+=.4){const x=a[0]+(b[0]-a[0])*t/L,z=a[1]+(b[1]-a[1])*t/L;n++;for(const o of obs){if(Math.hypot(o.x-Campaign.sites.shed[0],o.z-Campaign.sites.shed[2])<1.2)continue;const m=Math.hypot(x-o.x,z-o.z)-o.r;if(m<worst){worst=m;at=[x,z,o.r];}}}}
   return {worst,at,n,dist:Math.hypot(Campaign.sites.shed[0]+1.42,Campaign.sites.shed[2]-1.66)};});
  assert.ok(geo.dist>=35,'kůlna je daleko: '+geo.dist.toFixed(1));assert.ok(geo.worst>.6,`koridor je volný (nejtěsněji ${geo.worst.toFixed(2)} m u ${JSON.stringify(geo.at)})`);
  // 2) skutečná cesta: sleze, dojde po trase (ovládáním), značka ukazuje ke kůlně, akce je až u ní
  let s=await read();if(s.level){await walk(-1.42,-.95,.4);await action('Slézt dolů');await wait(()=>secondDay().level===0);}
  assert.ok(!(await read()).d2.shed,'kůlna ještě neprohledána');
  const route=await p.evaluate(()=>Campaign.routes.shed),site=await p.evaluate(()=>Campaign.sites.shed);
  // navigační značka: zvolit cíl v kompasu
  await p.locator('#campaign-menu > summary').click();  const opts=await p.locator('#campaign-goal option').allTextContents();assert.ok(opts.some(o=>/kůlnu/i.test(o)),'kompas nabízí kůlnu: '+opts.join('|'));
  await p.locator('#campaign-goal').selectOption({label:opts.find(o=>/kůlnu/i.test(o))});await p.waitForTimeout(600);
  const mk=await p.locator('#marker').boundingBox().catch(()=>null);assert.ok(await p.locator('#marker').isVisible(),'značka cíle je vidět');
  const t0=Date.now();for(const [x,z] of route){await walk(x,z,.6);if(process.env.DEBUG_WALK)console.log("leg",x,z,JSON.stringify(await read().then(s=>[+s.x.toFixed(1),+s.z.toFixed(1),s.level])));if(process.env.SHOTS&&Math.abs(x+12)<.1)await shot('cesta');}
  await walk(site[0],site[2],.45);const secs=(Date.now()-t0)/1000;
  await wait(([x,z])=>Math.hypot(secondDay().x-x,secondDay().z-z)<2.2,[site[0],site[2]]);assert.equal(await btn('Prohledat lesní kůlnu').count(),1,'akce je u kůlny');await shot('kulna');
  assert.equal((await p.evaluate(()=>__t.s().level)),0);
  await action('Prohledat lesní kůlnu');await wait(()=>secondDay().d2.shed===true);const loot=await read();assert.deepEqual([loot.inv.osivo,loot.inv.hrebiky],[4,12]);
  // 3) zpět stejnou cestou k žebříku a nahoru
  for(const [x,z] of route.slice(0,-1).reverse())await walk(x,z,.7);await walk(-1.42,1.66,.45);await action('Vylézt nahoru');await wait(()=>secondDay().level===1,null,20000);
  assert.deepEqual(errors,[],errors.join('|'));
  console.log(`PASS ${tag}: kůlna ${geo.dist.toFixed(0)} m, koridor volný (min. ${geo.worst.toFixed(2)} m), cesta ovládáním ${secs.toFixed(0)} s, značka, nález, návrat a žebřík`);await p.context().close();}
}finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
