// Desktop, nový svět: 1. den dílna stojí jako návrh, postaví ji první noc; ruční uložení a načtení zachová plošiny, nábytek
// a objednávky nového světa a scéna se po načtení překreslí. node world-save-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const wait=(fn,timeout=16000,arg)=>p.waitForFunction(fn,arg,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.ST=()=>s;window.CC=()=>C;window.WDBG=()=>art.worldDebug();window.secondDay=`)});});
  const go=async params=>{const url=new URL(process.argv[2]);url.searchParams.set('menu','0');for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);await p.goto(url.href);await wait(()=>document.body.dataset.ready==='1',60000);};
  // 1) první den: dílna je návrh, stojí až po stavbě první noci
  await go({svet:'novy'});await wait(()=>!!ST().world);
  assert.equal(await p.evaluate(()=>ST().day),1);assert.equal(await p.evaluate(()=>Platforms.all(ST())[0].state),'planned');
  await p.evaluate(()=>{ST().built=true;});await wait(()=>Platforms.all(ST())[0].state==='built');
  // 2) uložení a načtení
  await p.evaluate(()=>localStorage.clear());await go({svet:'novy',den:'3',rychle:'1'});
  await p.evaluate(()=>{const s=ST(),C=CC();s.day=4;s.stage2='d4day';s.d2.marta.here=true;s.inv.prkna=30;C.syncFixtures(s);const h=Platforms.all(s)[0].id;
   const r=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:h,kind:'bridge'},built:true,free:true});if(!r.ok)throw Error(r.reason);
   s.world.stock.chair=1;const v=Platforms.get(s,r.id);for(let c=0;c<v.cols;c++)for(let w=0;w<v.rows;w++)if(C.applyFurniture(s,{op:'place',type:'chair',deck:r.id,col:c,row:w,rot:0}).ok)return;throw Error('židle');});
  await p.waitForTimeout(500);const before=await p.evaluate(()=>JSON.stringify(ST().world.platforms.map(x=>[x.id,x.state]))+JSON.stringify(ST().world.items.map(i=>[i.type,i.pl])));
  await p.locator('#gear').click();await p.locator('#saveGame').click();assert.match(await p.locator('#saveStatus').innerText(),/uložena/i);
  await p.evaluate(()=>{const s=ST();Platforms.removePlatform(s,'pl2');});assert.equal(await p.evaluate(()=>Platforms.all(ST()).length),1);
  await p.locator('#loadGame').click();assert.match(await p.locator('#saveStatus').innerText(),/načtena/i);await p.locator('#settingsClose').click().catch(()=>{});
  const after=await p.evaluate(()=>JSON.stringify(ST().world.platforms.map(x=>[x.id,x.state]))+JSON.stringify(ST().world.items.map(i=>[i.type,i.pl])));
  assert.equal(after,before,'svět po načtení odpovídá uloženému');
  await wait(()=>WDBG()?.parts.length===2&&WDBG().parts[1].items.includes('chair'),8000);
  assert.deepEqual(errors,[]);console.log('PASS nový svět: dílna stojí po první noci; uložení a načtení zachová plošiny a nábytek');
 }catch(e){console.error('CHYBA',e.message);console.error(errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
