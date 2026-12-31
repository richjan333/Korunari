// Desktop, nový svět: dialog „Založit plošinu“ – strom, patro, kmen, rozměr, spojení; hráč postaví sám, druhou plošinu zadá Martě.
// node world-found-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/wfound-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const action=name=>p.getByRole('button',{name,exact:true}).click({timeout:6000});
 const wait=(fn,timeout=16000)=>p.waitForFunction(fn,null,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.setupF=()=>{
    s.day=4;s.stage2='d4day';s.inv.prkna=60;s.inv.klady=30;s.inv.hrebiky=40;s.d2.stones=true;s.d2.firePit=true;s.d2.saw=true;s.d2.marta.here=true;s.d2.martaBedMoved=true;
    const c=Community.ensure(s);c.nextArrival=1e9;c.members=[];C.syncFixtures(s);
    const v=Platforms.all(s)[0],a=v.access[0].cell;s.level=v.n;s.y=v.y;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;
   };window.ST=()=>s;window.secondDay=`)});});
  const url=new URL(process.argv[2]);for(const [k,v] of [['den','3'],['rychle','1'],['svet','novy']])url.searchParams.set(k,v);await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);await p.evaluate(()=>setupF());
  await action('Založit plošinu');await p.locator('#treedeck [data-wa=found]').waitFor({timeout:5000});
  const pv=await p.evaluate(()=>korunariWorldFound().preview);assert.ok(pv.ok,'výchozí návrh jde postavit: '+pv.reason);await shot('dialog');
  // rozměr +, pak zpět − (kontrola ovládání)
  await p.locator('#treedeck [data-wa="w+"]').click();await p.locator('#treedeck [data-wa="w-"]').click();
  const p0=await p.evaluate(()=>ST().inv.prkna);await p.locator('#treedeck [data-wa=found]').click();
  await wait(()=>Platforms.all(ST()).length===2&&Platforms.all(ST())[1].state==='built');assert.ok(await p.evaluate(p0=>ST().inv.prkna<p0,p0),'prkna se odečetla');
  assert.equal(await p.evaluate(()=>korunariWorldFound().open),false,'dialog se zavřel');await p.waitForTimeout(600);await shot('built');
  // druhá plošina: zadat Martě
  await action('Založit plošinu');await p.locator('#treedeck [data-wa=martafound]').waitFor({timeout:5000});
  assert.ok(await p.evaluate(()=>korunariWorldFound().preview.ok),'druhý návrh jde postavit');
  await p.locator('#treedeck [data-wa=martafound]').click();await p.locator('#treedeck [data-wa=close]').click();
  assert.equal(await p.evaluate(()=>Platforms.all(ST())[2]?.state),'planned');
  await wait(()=>Platforms.all(ST())[2]?.state==='built',150000);await p.waitForTimeout(600);await shot('marta');
  assert.deepEqual(errors,[]);console.log('PASS nový svět: zakládání plošin – hráč postaví sám, druhou plošinu postaví Marta');
 }catch(e){console.error('CHYBA',e.message);await shot('error');console.error(await p.evaluate(()=>{const s=window.ST?.();return s&&{job:s.d2.job,queue:s.d2.queue,pls:Platforms.all(s).map(v=>[v.id,v.state,v.tree,v.y]),inv:s.inv,marta:[s.d2.marta.level,s.d2.marta.x,s.d2.marta.z]};}).catch(x=>x.message),errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
