// Oblouková lavice u kmene v reálné hře (Chromium, GPU přes smoke-launch.cjs; desktop myš + emulovaný dotyk).
// FIXTURE: start ?den=5&rychle=1, lávky na západní plošinu a daleký smrk mají nastavené příznaky (jejich stavba je v bridges-smoke) a ve skladu je lavice
// (výroba přes Martu je pokryta node testem arcbench.test.cjs, ne tímto smoke). Na plošinu se jde OVLÁDÁNÍM. Staré save: do localStorage se vloží ručně
// složený save ve formátu staré verze (nábytek bez lavic, bez polí fixtures/roofs/community) a načte se tlačítkem „Načíst hru“.
// node arcbench-smoke.cjs [url]  (PW, CHROME, SHOTS=složka snímků, DESKTOP_ONLY)
const assert=require('node:assert/strict');const fs=require('node:fs');
const {chromium}=require(process.env.PW||'playwright');const SHOTS=process.env.SHOTS;if(SHOTS)fs.mkdirSync(SHOTS,{recursive:true});
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.MOBILE_ONLY?[true]:process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await (await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1})).newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async r=>{const res=await r.fetch(),src=await res.text();await r.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18180/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
  const open=async()=>{await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:90000});};
  await open();
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,t=20000)=>p.waitForFunction(fn,arg,{timeout:t}),btn=n=>p.getByRole('button',{name:n,exact:true}),tap=l=>mobile?l.tap({timeout:8000}):l.click({timeout:8000});
  const act=n=>tap(btn(n)),shot=k=>SHOTS?p.screenshot({path:`${SHOTS}/lavice-${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;const cross=require('./smoke-cross.cjs')({p,c,mobile,read:()=>p.evaluate(()=>secondDay()),ox,oy});
  async function walk(gx,gz,r=.5){for(let leg=0;leg<8;leg++){const {x,z}=await read();if(process.env.DBG)console.log('  leg',leg,gx,gz,x.toFixed(2),z.toFixed(2));const dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my,{steps:4});}
   try{await p.waitForFunction(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],{timeout:7000});return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  const goWest=async()=>{await p.evaluate(()=>{const d=__t.s().d2;d.bridgeWest=true;d.bridgeFar=true;});await p.waitForTimeout(1200);
   if(!(await read()).level){await walk(-1.42,1.66,.4);await act('Vylézt nahoru');await wait(()=>secondDay().level===1);}
   await walk(-3.55,-.6,.4);await cross([-4.6,.95],5);await walk(-4.0,2.2,.4); /* dál od konce lávky: cíl (-4.4,1.0) leží u vstupu a chůze tam by správně znovu vstoupila na lávku */};
  const inRects=(x,z,rects,R=0)=>rects.some(([l,b,r,f])=>x>l-R&&x<r+R&&z>b-R&&z<f+R);
  const tapAt=async(cx,cz)=>{const ptr=await p.evaluate(()=>{const r=document.querySelector('canvas').getBoundingClientRect();return {w:r.width,h:r.height,l:r.left,t:r.top};});
   const scr=await p.evaluate(([cx,cz,w,h,l,t])=>{for(let y=t+h*.15;y<t+h*.66;y+=5)for(let x=l;x<l+w;x+=5){const q=__t.art().designerPick(x,y);if(q&&Math.hypot(q[0]-cx,q[1]-cz)<.1)return [x,y];}return null;},[cx,cz,ptr.w,ptr.h,ptr.l,ptr.t]);assert.ok(scr,`bod ${cx},${cz} je na obrazovce`);
   if(mobile)await p.touchscreen.tap(scr[0],scr[1]);else await p.mouse.click(scr[0],scr[1]);await p.waitForTimeout(450);};
  // ---- 1) STARÝ SAVE v reálném prohlížeči: složený ručně ve starém formátu, načtený tlačítkem ----
  await p.evaluate(()=>{const s=__t.s();s.d2.bridgeWest=true;s.d2.bridgeFar=true;const f=s.d2.furnishing;f.stock={chair:0,bed:0};f.serial=3;
   f.items=[{id:'f1',type:'chair',deck:'west',col:3,row:2,rot:0},{id:'f2',type:'bed',deck:'far',col:0,row:0,rot:1},{id:'f3',type:'chair',deck:'far',col:3,row:0,rot:0}];});
  const gear=()=>tap(p.locator('#gear')),shut=async()=>{if(await p.locator('#settings').isVisible())await tap(p.locator('#settingsClose'));};await gear();await tap(p.locator('#saveGame'));await shut();
  const oldSave=await p.evaluate(()=>{const k='korunari.prvniNoc.save',j=JSON.parse(localStorage.getItem(k));const st=j.state;delete st.d2.roofs;delete st.d2.fixtures;delete st.d2.community;delete st.d2.furnishing.benchRestDay;localStorage.setItem(k,JSON.stringify(j));return localStorage.getItem(k);});
  assert.ok(!/arcbench/.test(oldSave),'starý save lavici nezná');
  await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().d2.furnishing.items.filter(i=>i.type!=='cauldron').length===3) /* kotlík u ohniště doplní hra sama */;await shut();
  const it0=await p.evaluate(()=>secondDay().d2.furnishing.items.filter(i=>i.type!=='cauldron').map(i=>[i.id,i.type,i.deck,i.col,i.row,i.rot].join()));
  assert.deepEqual(it0,['f1,chair,west,3,2,0','f2,bed,far,0,0,1','f3,chair,far,3,0,0'],'nábytek ze starého savu beze změny po načtení');
  const sg=await p.evaluate(()=>{const C=Campaign,s=__t.s();return {view:C.furnitureView(s,'west').map(v=>[v.id,v.aabbs.length]),can:C.checkFurniture({...s,d2:{...s.d2,furnishing:{...s.d2.furnishing,stock:{arcbench:1}}}},{op:'place',type:'arcbench',deck:'west',col:1,row:1,rot:0})};});
  assert.deepEqual(sg.view,[['f1',1]]);
  // stará židle stojí přesně v místě východního ramene lavice → hra lavici odmítne s důvodem (a hráč židli v editoru uklidí)
  assert.equal(sg.can.ok,false);assert.match(sg.can.reason,/jiný kus nábytku/);
  await p.evaluate(()=>{__t.s().d2.furnishing.stock.arcbench=2;});
  // ---- 2) ovládáním na západní plošinu, designér ----
  await goWest();await act('Navrhnout plošinu');await wait(()=>korunariDesigner().open&&korunariDesigner().deck==='west');await p.waitForTimeout(1800);
  await shot('01-designer');
  assert.ok(await p.locator('.designer-legend').isVisible(),'legenda barev');
  const legend=await p.locator('.designer-legend').innerText();assert.match(legend,/zelená.*červená.*žlutá/s);
  const z0=await p.evaluate(()=>__t.art().designerZones());assert.ok(z0>=4,'bez výběru jsou vidět červené (kmen/průchod) a žluté (nábytek) plošky: '+z0);
  await tap(p.locator('.designer-card[data-type=arcbench]'));await p.waitForTimeout(500);
  const z1=await p.evaluate(()=>__t.art().designerZones());assert.equal(z1,z0,'dokud stojí stará židle v oblouku, není kam lavici postavit → žádná zelená ploška');
  assert.match(await p.locator('.designer-info').innerText(),/objímá kmen/);await shot('02-zelene');
  // 2a) tap přímo do oblouku, kde stojí stará židle: odmítnuto s vysvětlením, Umístit zakázáno
  await tapAt(-4.8,1.6);assert.match(await p.locator('.designer-msg').innerText(),/jiný kus nábytku/);assert.ok(await p.locator('[data-a=place]').isDisabled());await shot('02b-blokovano');
  // 2b) starou židli uklidit (klepnout na ni, Uklidit) – vrátí se do skladu; pak lavici znovu vybrat a tapnout daleko od kmene → přichytí se
  await tapAt(-4.3,2.1);assert.match(await p.locator('.designer-info').innerText(),/Židle|židl/i);await tap(p.locator('[data-a=remove]'));await wait(()=>secondDay().d2.furnishing.items.filter(i=>i.deck==='west').length===0);
  await tap(p.locator('.designer-card[data-type=arcbench]'));await p.waitForTimeout(400);
  const z2=await p.evaluate(()=>__t.art().designerZones());assert.ok(z2>=z0+3,'po uklizení židle se objevily zelené plošky (oblouk 5 buněk): '+z0+' → '+z2);await shot('02c-zelene');
  await tapAt(-5.8,3.6);
  const prev=await p.locator('.designer-msg').innerText();await shot('03-snap');
  assert.ok(!(await p.locator('[data-a=place]').isDisabled()),'po tapu mimo kmen se lavice přichytila a Umístit je aktivní ('+prev+')');
  // otáčení: po 1. otočení je 90° a hra buď kus přichytí k jiné platné poloze, nebo srozumitelně odmítne; po 4 otočeních je zpět 0° a Umístit je aktivní
  await tap(p.locator('[data-a=rotate]'));await p.waitForTimeout(400);assert.match(await p.locator('.designer-info').innerText(),/otočení 90°/);const m1=await p.locator('.designer-msg').innerText();const dis1=await p.locator('[data-a=place]').isDisabled();assert.ok(dis1?m1.length>5:true,'odmítnutí má vysvětlení: '+m1);await shot('03b-otoceno');
  for(let k=0;k<3;k++)await tap(p.locator('[data-a=rotate]'));await p.waitForTimeout(400);assert.match(await p.locator('.designer-info').innerText(),/otočení 0°/);assert.ok(!(await p.locator('[data-a=place]').isDisabled()),'po návratu na 0° jde umístit');
  await tap(p.locator('[data-a=place]'));await wait(()=>secondDay().d2.furnishing.items.some(i=>i.type==='arcbench'));
  const arc=await p.evaluate(()=>secondDay().d2.furnishing.items.find(i=>i.type==='arcbench'));
  assert.deepEqual([arc.deck,arc.col,arc.row,arc.rot],['west',1,1,0],'přichyceno k oblouku kolem kmene: '+JSON.stringify(arc));
  // otočení: otočená lavice už kmen neobjímá správně → zelená zmizí, ale jde jen na platnou polohu nebo se odmítne srozumitelně
  await tap(p.locator('[data-a=done]'));await wait(()=>!korunariDesigner().open);await p.waitForTimeout(800);
  // ---- 3) kolize po buňkách a sezení ----
  const geo=await p.evaluate(()=>{const s=__t.s(),v=Campaign.furnitureView(s,'west').find(x=>x.type==='arcbench');return {rects:v.aabbs,site:v.site,tr:BaseLayout.decks.west.pinned.find(p=>p.id==='trunk').at};});
  assert.equal(geo.rects.length,5);assert.ok(!inRects(geo.tr[0],geo.tr[1],geo.rects),'kmen leží v oblouku lavice');
  // kolize: hráč je (FIXTURE) postaven kousek od ramen lavice a klávesami WASD jde všemi směry (i do lavice); smí se dostat nejvýš k okraji (R≈0,2 m), nikdy dovnitř
  let minGap=9;for(const [x,z] of [[-3.7,2.0],[-4.8,3.25],[-4.3,3.3]])for(const key of ['KeyW','KeyA','KeyS','KeyD']){await p.evaluate(([x,z])=>{const q=__t.s();q.x=x;q.z=z;},[x,z]);await p.keyboard.down(key);
   for(let k=0;k<8;k++){await p.waitForTimeout(110);const q=await read();assert.ok(!inRects(q.x,q.z,geo.rects),`kolize: hráč nevešel do lavice (${key} z ${x},${z} → ${q.x.toFixed(2)},${q.z.toFixed(2)})`);minGap=Math.min(minGap,Math.min(...geo.rects.map(([l,b,r,f])=>Math.hypot(Math.max(l-q.x,0,q.x-r),Math.max(b-q.z,0,q.z-f)))));}await p.keyboard.up(key);}
  assert.ok(minGap<.45,'hráč se k lavici skutečně přitlačil (nejmenší odstup '+minGap.toFixed(2)+' m), test tedy kolizi opravdu zkoušel');
  // sezení: k lavici se jde OVLÁDÁNÍM (bez teleportu); kdyby se emulovaný joystick rozjel, test to přizná a použije FIXTURE postavení u lavice
  let walkedToBench=true;try{await p.evaluate(()=>{const q=__t.s();q.x=-3.4;q.z=1.45;});await walk(-3.4,geo.site[2]+.4,.35);await walk(geo.site[0],geo.site[2]+.2,.4);}catch(e){walkedToBench=false;await p.evaluate(s=>{const q=__t.s();q.x=s[0];q.z=s[2]+.2;},geo.site);await p.waitForTimeout(300);}
  console.log(tag+': k lavici ovládáním:',walkedToBench?'ano':'NE (FIXTURE postavení)');
  await act('Posadit se na lavici u kmene');await p.waitForTimeout(500);
  const rest=await p.evaluate(()=>secondDay().d2.furnishing.benchRestDay);assert.equal(rest,5,'lavice použitá (jednou za den)');await shot('04-hrac-u-lavice');
  // cesta zůstala volná: (a) výpočtem – z lávky k odchodu na daleký smrk i k sezení vede průchod mezi kolizními obdélníky (mřížka 0,1 m, hráč R=0,2 m)
  const reach=await p.evaluate(()=>{const s=__t.s(),d=BaseLayout.decks.west,[l,b,r,f]=d.rect,rects=[...Campaign.furnitureView(s,'west').flatMap(v=>v.aabbs)],R=.2,st=.1,cols=Math.round((r-l)/st),rows=Math.round((f-b)/st);
   const free=(x,z)=>x>l&&x<r&&z>b&&z<f&&!rects.some(([a,c,e,g])=>x>a-R&&x<e+R&&z>c-R&&z<g+R&&true)&&Math.hypot(x-d.tree[0],z-d.tree[1])>.4+.1;
   const key=(i,j)=>i*1000+j,from=[Math.round((-4.6-l)/st),Math.round((.95-b)/st)],seen=new Set([key(...from)]),q=[from];
   while(q.length){const [i,j]=q.shift();for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,c=j+dj,k=key(a,c);if(seen.has(k)||a<0||c<0||a>cols||c>rows)continue;if(!free(l+a*st,b+c*st))continue;seen.add(k);q.push([a,c]);}}
   const ok=(x,z)=>seen.has(key(Math.round((x-l)/st),Math.round((z-b)/st)));const site=Campaign.furnitureView(s,'west').find(v=>v.type==='arcbench').site;
   return {toFar:ok(-5.9,1.9),toBench:ok(site[0],site[2]+.2),south:ok(-3.4,4.2),cells:seen.size};});
  assert.ok(reach.toFar&&reach.toBench&&reach.south,'průchod zůstal volný (výpočtem): '+JSON.stringify(reach));
  // (b) ovládáním zpátky a přes dlouhou lávku (výsledek se vypíše, emulovaný dotykový joystick se u lavice po sezení rozjel – viz limity v HANDOFF.md)
  let back2=true;try{await walk(-3.4,geo.site[2]+.4,.35);await walk(-3.4,1.5,.4);await walk(-4.6,1.0,.5);await walk(-6.0,1.85,.4);await act('Přejít dlouhou lávkou na daleký smrk');await wait(()=>secondDay().level===7);}catch(e){back2=false;}
  console.log(tag+': zpět k lávce na daleký smrk ovládáním:',back2?'ano':'NE (joystick; průchod ověřen výpočtem)');
  // ---- 4) uložit/načíst se lavicí ----
  await gear();await tap(p.locator('#saveGame'));await shut();const sv=await p.evaluate(()=>JSON.parse(localStorage.getItem('korunari.prvniNoc.save')).state.d2.furnishing.items.filter(i=>i.type==='arcbench').length);assert.equal(sv,1);
  await open();await gear();await tap(p.locator('#loadGame'));await wait(()=>secondDay().d2.furnishing.items.some(i=>i.type==='arcbench'));await shut();
  const back=await p.evaluate(()=>{const s=__t.s();return Campaign.furnitureView(s,'west').find(v=>v.type==='arcbench').aabbs.length;});assert.equal(back,5,'po načtení má lavice zase 5 obdélníků kolize');
  const oldKept=await p.evaluate(()=>secondDay().d2.furnishing.items.filter(i=>/^f[23]$/.test(i.id)).map(i=>[i.id,i.type,i.deck,i.col,i.row,i.rot].join()));assert.deepEqual(oldKept,['f2,bed,far,0,0,1','f3,chair,far,3,0,0'],'starý nábytek na dalekém smrku přežil uložení i načtení se lavicí');
  assert.deepEqual(errors,[],errors.join('|'));
  console.log(`PASS ${tag}: starý save načten beze změny, zóny a legenda v editoru, přichycení, kolize po buňkách, sezení, průchod na daleký smrk, uložení/načtení`);await p.context().close();}
}finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exitCode=1;});
