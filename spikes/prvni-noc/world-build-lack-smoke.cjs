// Desktop: stavba plošiny, když chybí materiál (3. den, málo hřebíků). Dialog i seznam plošin řeknou, co chybí; Marta řekne, proč nezačne,
// a po doplnění materiálu plošinu postaví.
// node world-found-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/wlack-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const action=name=>p.getByRole('button',{name,exact:true}).click({timeout:6000});
 const wait=(fn,timeout=16000)=>p.waitForFunction(fn,null,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.setupF=()=>{
    s.day=3;s.stage2='d3day';s.inv.prkna=31;s.inv.klady=6;s.inv.hrebiky=1;s.d2.stones=true;s.d2.firePit=true;s.d2.saw=true;s.d2.marta.here=true;s.d2.martaBedMoved=true;
    const c=Community.ensure(s);c.nextArrival=1e9;c.members=[];C.syncFixtures(s);
    const v=Platforms.all(s)[0],a=v.access[0].cell;s.level=v.n;s.y=v.y;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;
   };window.ST=()=>s;window.secondDay=`)});});
  const url=new URL(process.argv[2]);for(const [k,v] of [['den','3'],['rychle','1']])url.searchParams.set(k,v);await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);await p.evaluate(()=>setupF());
  await action('Založit plošinu');const info=p.locator('#treedeck .floors-info');await info.waitFor({timeout:5000});
  const pv=await p.evaluate(()=>korunariWorldFound().preview);assert.ok(pv.ok,'návrh je platný: '+pv.reason);
  assert.ok(pv.cost.hrebiky<=2,'plošina stojí nejvýš 2 hřebíky, ne '+pv.cost.hrebiky);
  assert.match(await info.innerText(),/Chybí ti: 1 hřebík\./,'dialog řekne, co chybí');assert.match(await info.innerText(),/rezavého plotu/,'a kde to najít');await shot('dialog');
  await p.locator('#treedeck [data-wa=plan]').click();
  assert.match(await info.innerText(),/tvůj návrh/,'překážející vlastní návrh je vysvětlený');
  const why=p.locator('#treedeck .floors-why');await why.first().waitFor({timeout:5000});assert.match(await why.first().innerText(),/Chybí: 1 hřebík/,'seznam u neaktivního „Postavit“ řekne proč');
  await p.locator('#treedeck [data-wa=martabuild]').first().click();
  assert.match(await info.innerText(),/Zakázka je u Marty\. Zatím nemůže začít: .*Chybí 1 hřebík/,'Marta řekne, proč nezačne');await shot('marta-ceka');
  await p.locator('#treedeck [data-wa=close]').click();
  await p.waitForTimeout(3000);assert.equal(await p.evaluate(()=>Platforms.all(ST())[1].state),'planned','bez hřebíku se nestaví');
  await p.evaluate(()=>{ST().inv.hrebiky=2;});
  await wait(()=>Platforms.all(ST())[1]?.state==='built',150000);await p.waitForTimeout(600);await shot('postaveno');
  assert.equal(await p.evaluate(()=>ST().inv.hrebiky),0,'Marta použila 2 hřebíky');
  assert.deepEqual(errors,[]);console.log('PASS chybějící materiál: dialog, seznam i Marta řeknou co chybí; po doplnění Marta postaví');
 }catch(e){console.error('CHYBA',e.message);await shot('error');console.error(await p.evaluate(()=>{const s=window.ST?.();return s&&{job:s.d2.job,queue:s.d2.queue,pls:Platforms.all(s).map(v=>[v.id,v.state,v.tree,v.y]),inv:s.inv,marta:[s.d2.marta.level,s.d2.marta.x,s.d2.marta.z]};}).catch(x=>x.message),errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
