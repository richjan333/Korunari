// Chromium, desktop: skutečný editor, cesta po lávce tam a zpět a přestěhování postele.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const tree of (process.env.LEGACY?[null]:['mid:1','mid:2'])){
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>(console.error(e.message),errors.push(e.message)));p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(`${r.status()} ${r.url()}`);});
  const early=!!tree;
 await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
  await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.martaFixture=()=>{Object.assign(s,{x:P.fire[0],z:P.fire[2]});s.d2.stones=true;s.inv.klady=1;};window.martaSupply=()=>{s.inv.prkna=12;s.inv.klady=2;};window.observeBed=()=>{const h=s.d2.martaHome;[s.x,s.y,s.z]=h.landing;s.level=h.level;};window.dusk=()=>{s.d2.clock=310;};window.legacy=()=>{s.d2.martaBuild={};};window.secondDay=`)});});
 const url=new URL(process.argv[2]||'http://127.0.0.1:18743/spikes/prvni-noc/');url.searchParams.set('den',early?'2':'3');
 if(!early)url.searchParams.set('rychle','1');
 await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout});
 const action=name=>p.getByRole('button',{name,exact:true}).click({timeout:8000});
 const step=name=>p.locator(`#treedeck [data-ta="${name}"]`);
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/marta-deck-${tree?.replace(':','-')||'old'}-${k}.png`}):null;
 async function walk(gx,gz,r=.2){for(let leg=0;leg<4;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
  await p.mouse.move(640,450);await p.mouse.down();await p.mouse.move(640+Math.round(52*(.786*dx-.618*dz)/n),450+Math.round(52*(.618*dx+.786*dz)/n));
  try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],3500);return;}catch{}finally{await p.mouse.up();}}
  const {x,z,level}=await read();throw new Error(`Chůze na ${gx},${gz} skončila na ${x},${z} (patro ${level})`);}
 if(early){await p.evaluate(()=>martaFixture());assert.equal((await read()).d2.marta.here,false);
  await action('Postavit a zapálit ohniště (kameny + kláda)');await wait(()=>secondDay().d2.marta.here);}
  else await p.evaluate(()=>legacy());
 await walk(-3.13,-.86,.34);
 let initial=(await read()).inv.prkna;assert.ok(early?initial===0:initial>=6);
 await action('Navrhnout Martinu plošinu');assert.equal(await step('build').count(),0);
  if(early){
   await step('tree').selectOption(tree);await p.locator('#treedeck [data-y="3.2"]').click();
   await step('rope').click();await step('plan').click();await shot('projekt');
   assert.equal(await step('build').isEnabled(),false);await p.evaluate(()=>martaSupply());
   await p.keyboard.press('Escape');await action('Navrhnout Martinu plošinu');await step('build').click();
   const pending=await read();assert.equal(pending.d2.treeDecks[0].tree,tree);assert.equal(pending.d2.deck2,false);
   await p.keyboard.press('Escape');await action('Nastavení');await action('Uložit hru');await p.reload();
   await wait(()=>document.body.dataset.ready==='1',null,60000);await action('Nastavení');await action('Načíst hru');
   await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();await action('Zavřít');
   assert.deepEqual((await read()).d2.treeDeckDraft,pending.d2.treeDeckDraft);
   await action('Dokončit přístup k Martině plošině');await step('link').click();
   const d=(await read()).d2,v=d.treeDecks[0];assert.equal(d.martaHome.id,v.id);assert.equal(v.span,'ready');
   try{
    await wait(()=>secondDay().d2.marta.link?.bridge&&secondDay().d2.marta.link.t>.1);
    await wait(()=>secondDay().d2.marta.carryBed&&secondDay().d2.marta.link?.bridge,null,38000);
    await shot('lavka');await wait(()=>secondDay().d2.martaBedMoved);await p.evaluate(()=>observeBed());await p.waitForTimeout(1100);await shot('hotovo');
    await p.evaluate(()=>dusk());await wait(()=>secondDay().d2.marta.pose==='sleep');await p.waitForTimeout(600);await shot('spanek');
   }catch(e){console.error((await read()).d2.marta,d.martaHome);throw e;}
   const m=(await read()).d2.marta;assert.equal(m.level,v.level);assert.ok(Math.hypot(...d.martaHome.bed.map((n,i)=>n-[m.x,m.y,m.z][i]))<.07);
   assert.deepEqual(errors,[]);console.log('PASS Marta den 2:',tree,v.level,d.martaHome.bed);await p.close();continue;
  }
  // Rozehraný starý save: lano už je přivázané.
 const modes=[];for(const mode of ['center','edge','corner']){await p.locator(`#treedeck [data-mode="${mode}"]`).click();
  const v=await p.evaluate(()=>korunariTreeDeck().preview);assert.ok(v.ok,v.reason);modes.push(JSON.stringify(v.sections));}
 assert.equal(new Set(modes).size,3);await shot('projekt');
 await step('plan').click();let s=await read();assert.equal(s.d2.martaBuild.plan.mode,'corner');assert.equal(s.inv.prkna,initial);assert.equal(s.d2.deck2,false);

 await p.keyboard.press('Escape');await action('Navrhnout Martinu plošinu');
 await step('build').click();s=await read();assert.equal(s.d2.martaBuild.built,true);assert.equal(s.d2.deck2,false);assert.equal(s.inv.prkna,initial-4);
 assert.equal(await p.getByRole('button',{name:'Přejít lávkou k Martě',exact:true}).count(),0);
 await p.keyboard.press('Escape');await action('Nastavení');await action('Uložit hru');await p.reload();
 await wait(()=>document.body.dataset.ready==='1',null,60000);await action('Nastavení');await action('Načíst hru');
 await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor();await action('Zavřít');
 assert.deepEqual((await read()).d2.martaBuild,s.d2.martaBuild);
 await action('Dokončit přístup k Martině plošině');
 await step('link').click();s=await read();assert.equal(s.d2.deck2,true);assert.equal(s.inv.prkna,initial-6);
 await action('Přejít lávkou k Martě');await wait(()=>secondDay().level===2);
 await wait(()=>secondDay().d2.martaBedMoved,null,40000);await shot('hotovo');
 await action('Přejít lávkou do dílny');await wait(()=>secondDay().level===1);

  assert.deepEqual(errors,[]);console.log('PASS desktop: starý návrh, lávka tam i zpět, Marta s postelí');
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});