// Desktop: připravená osada, skutečný designér, dialog palandy a uložení během chůze.
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/bunks-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const action=name=>p.getByRole('button',{name,exact:true}).click({timeout:6000});
 const wait=(fn,timeout=16000)=>p.waitForFunction(fn,null,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.setupHousing=()=>{
    s.day=4;s.stage2='d4day';s.x=-3.13;s.z=-.86;s.inv.prkna=30;s.inv.klady=8;
    for(const tree of ['mid:2','mid:5'])for(const op of ['rope','plan','construct','link']){
     const r=TreeDecks.applyDraft(s,{tree,y:3.2,mode:'center',side:0,w:3,d:3,op});if(!r.ok)throw Error(r.reason);}
    s.d2.furnishing.stock.bed=1;s.inv.prkna=0;
    const c=Community.ensure(s);c.nextArrival=20;
    c.members=['hruby','ota'].map((id,i)=>({id,bed:null,joined:4,level:1,x:-2+i*.4,y:2.96,z:-1.6,pose:'idle',heading:0}));
    const v=s.d2.treeDecks[1];s.level=v.level;[s.x,s.y,s.z]=v.ladder[1];
   };window.pickHousing=()=>{const [l,b]=designerDeck.rect;
    for(let y=20;y<680;y+=6)for(let x=50;x<1220;x+=6){const [u,v]=art.designerPick(x,y);
     if(Math.abs(u-l-2.75)<.07&&Math.abs(v-b-1.25)<.07&&!document.elementFromPoint(x,y).closest('#designer'))return [x,y];}
   };window.approachBed=()=>{[s.x,s.y,s.z]=C.furnitureView(s,'p2')[0].site;};window.dusk=()=>s.d2.clock=520;window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','3');await p.goto(url.href);
  const ready=()=>wait(()=>document.body.dataset.ready==='1',60000);
  await ready();await p.evaluate(()=>setupHousing());await action('Navrhnout plošinu');
  await p.locator('#designer [data-type=bed]').click({timeout:5000});await p.waitForTimeout(1200);
  const point=await p.evaluate(()=>pickHousing());assert.ok(point);await p.mouse.click(...point);await shot('editor');
  await p.locator('#designer [data-a=place]').click({timeout:4000});await p.locator('#designer [data-a=done]').click();
  await p.evaluate(()=>approachBed());await action('Palanda: kdo tu spí');
  await action('Přiřadit sem: doktor Hrubý (dolní)');await action('Přiřadit sem: Ota (horní)');await shot('dialog');await action('Zavřít');
  await wait(()=>secondDay().d2.community.members.some(m=>m.link?.bridge==='tree:p2'&&m.link.t>.15));
  await action('Nastavení');await action('Uložit hru');await p.reload();await ready();await action('Nastavení');await action('Načíst hru');
  await p.getByRole('status').filter({hasText:'Hra načtena'}).waitFor({timeout:5000});
  const members=()=>p.evaluate(()=>secondDay().d2.community.members);
  assert.ok((await members()).some(m=>m.link?.bridge==='tree:p2'&&m.link.t>0));await action('Zavřít');
  await wait(()=>secondDay().d2.community.members.every(m=>m.level===14&&!m.link));await p.waitForTimeout(1500);await shot('arrival');
  await p.evaluate(()=>dusk());await wait(()=>secondDay().d2.community.members.every(m=>m.pose==='sleep'));
  const [a,b]=await members();assert.equal(a.bed.split('#')[0],b.bed.split('#')[0]);assert.deepEqual([a.bedY,b.bedY],[.45,1.1]);
  await p.waitForTimeout(600);await shot('night');assert.deepEqual(errors,[]);console.log('PASS palanda: designér, dvě přiřazení, načtení na lávce, spánek',a.bed,b.bed);
 }catch(e){await shot('error');console.error(await p.evaluate(()=>window.secondDay?.().d2?.community?.members),errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
