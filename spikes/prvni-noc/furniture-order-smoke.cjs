'use strict';
// Objednávka nábytku u Marty v reálné hře: hráč v designéru vybere druh a buňku (myš/dotyk), objedná; Marta kus skutečně vyrobí (suroviny právě jednou),
// dojde na plošinu a nainstaluje (animace sestavení), kus se objeví až dokončením; uložení+načtení uprostřed práce nezdvojí spotřebu.
// FIXTURE (označeno): start ?den=4&rychle=1 (základna + Marta nahoře), prkna do batohu, vypnuté Martiny vlastní stavby (shelf2/stolička/truhla hotové),
// pevné hodiny dne, hráč teleportován na dílnu (akce „Navrhnout plošinu“ a objednání/instalace/uložení jsou skutečné). node furniture-order-smoke.cjs [url]
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const base=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');base.searchParams.set('den','4');base.searchParams.set('rychle','1');
  const ready=()=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000}),wait=(fn,a,t=40000)=>p.waitForFunction(fn,a,{timeout:t}),st=(fn,a)=>p.evaluate(fn,a);
  const btn=n=>p.getByRole('button',{name:n,exact:typeof n==='string'}),tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const keep=()=>st(()=>{clearInterval(window.__keep);window.__keep=setInterval(()=>{const s=__t.s(),d=s.d2;if(!d)return;d.clock=10;s.stage2='d4day';s.sytost=100;s.zdravi=100;d.rats=[];d.zombies=[];d.talking=false;},100);});
  await p.goto(base.href);await ready();
  // FIXTURE
  await st(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{deck2:true,beds:true,saw:true,shelf2:true,martaStool:true,martaChest:true,clock:10,queue:[],job:null,rats:[],zombies:[]});d.marta.here=true;s.inv.prkna=20;s.inv.klady=0;});
  await keep();
  const tele=()=>st(()=>{const s=__t.s();s.d2.talking=false;Object.assign(s,{level:1,x:-2.2,y:2.96,z:-1.2,climbing:0,down:0,upperClimb:null});});
  const j=()=>st(()=>{const s=__t.s(),d=s.d2,f=d.furnishing;return {prkna:s.inv.prkna,items:f.items.filter(i=>i.type!=='cauldron' /* kotlík u ohniště doplní hra sama při načtení */).map(i=>({...i})),stock:{...f.stock},orders:(f.orders||[]).map(o=>({...o})),job:d.job&&{key:d.job.key,order:d.job.order,time:d.job.time},queue:[...d.queue],marta:{level:d.marta.level,pose:d.marta.pose}};});
  // 1) designér + objednání přes UI (klepnutí na kartu a na buňku)
  await tele();await p.waitForTimeout(700);await tap(btn('Navrhnout plošinu'));await wait(()=>korunariDesigner().open&&document.body.classList.contains('designer-open'));await p.waitForTimeout(1500);
  assert.ok(await p.locator('.designer-orderable .designer-card[data-order=chair]').count(),'designér nabízí objednávku židle');
  await tap(p.locator('.designer-orderable .designer-card[data-order=chair]'));
  const spot=await st(()=>{for(let c=0;c<14;c++)for(let r=0;r<14;r++)for(const rot of [0])if(Campaign.checkFurniture(__t.s(),{op:'order',type:'chair',deck:'workshop',col:c,row:r,rot}).ok)return {col:c,row:r,rot};return null;});
  assert.ok(spot,'volné místo');
  const [x,y]=await st(([c,r])=>{const L=BaseLayout.decks.workshop,[l,b]=L.rect,k=BaseLayout.cellSize;return korunariProject([l+(c+.5)*k,L.y,b+(r+.5)*k]);},[spot.col,spot.row]);
  if(mobile)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);await p.waitForTimeout(300);
  assert.equal(await p.locator('#designer [data-a=place]').innerText(),'Objednat u Marty');assert.ok(await p.locator('#designer [data-a=place]').isEnabled(),'předběžně ok: '+await p.locator('.designer-msg').innerText());
  const before=await j();await tap(p.locator('#designer [data-a=place]'));
  const after=await j();assert.equal(after.orders.length,1);assert.equal(after.items.length,0,'objednání kus nepoloží');assert.equal(after.prkna,before.prkna,'objednání nespotřebuje suroviny');assert.deepEqual(after.stock,before.stock);
  assert.match(await p.locator('.designer-orders').innerText(),/Zrušit/);assert.deepEqual([after.orders[0].col,after.orders[0].row],[spot.col,spot.row]);
  // obsazené místo odmítne další objednávku/umístění
  const dup=await st(s=>Campaign.checkFurniture(__t.s(),{op:'order',type:'chair',deck:'workshop',...s}),spot);assert.equal(dup.ok,false);
  // nedostupná plošina (západní bez lávky) se bezpečně odmítne
  const unreach=await st(()=>{const s=__t.s();const w={...s.d2};return Campaign.checkFurniture(s,{op:'order',type:'chair',deck:'west',col:0,row:0,rot:0});});assert.equal(unreach.ok,false);
  await tap(p.locator('#designer [data-a=done]'));await wait(()=>!korunariDesigner().open);
  // 2) Marta vyrábí → instaluje; sledujeme kus ve skladu, zakázku install, její pozici a spotřebu
  const p0=(await j()).prkna;let sawInstall=null;
  await wait(()=>{const d=__t.s().d2;return d.job?.key==='install'&&d.furnishing.stock.chair>=1&&d.furnishing.items.length===0;},null,90000);
  sawInstall=await j();assert.ok(sawInstall.stock.chair>=1);assert.equal(sawInstall.items.length,0,'během instalace kus ještě nestojí');assert.equal(p0-sawInstall.prkna,2,'výroba odečetla 2 prkna jednou');
  // 3) uložení uprostřed instalace → reload → načtení
  await btn('Nastavení').click();await btn('Uložit hru').click();const saved=await j();
  await p.reload();await ready();await btn('Nastavení').click();await btn('Načíst hru').click();await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();await btn('Zavřít').click();await keep();
  const loaded=await j();assert.equal(loaded.items.length,0);assert.deepEqual(loaded.orders,saved.orders);assert.equal(loaded.prkna,saved.prkna);assert.equal(loaded.stock.chair,saved.stock.chair);
  await wait(([c,r])=>__t.s().d2.furnishing.items.some(i=>i.type==='chair'&&i.col===c&&i.row===r),[spot.col,spot.row],90000);
  await p.waitForTimeout(1500);const done=await j();
  assert.equal(done.items.length,1,'právě jeden kus');assert.equal(done.prkna,saved.prkna,'instalace už nic neodečetla (výroba jen jednou)');assert.equal(done.stock.chair||0,0);assert.equal(done.orders.length,0);assert.ok(!done.queue.includes('install'));assert.equal(done.job,null);
  // 4) objednávka v reálné scéně: kus je vidět ve scéně (furnitureView) a Marta pokračuje v běžném chování
  assert.equal(await st(()=>Campaign.furnitureView(__t.s(),'workshop').filter(v=>v.type==='chair').length),1);
  assert.deepEqual(errors,[]);console.log('PASS',tag,'objednávka → výroba → instalace → save/load',JSON.stringify({prkna:p0-done.prkna,item:done.items[0]}));
  await ctx.close();}
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
