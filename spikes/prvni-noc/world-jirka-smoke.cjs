// Desktop: zakázky pro Jirku – v seznamu plošin „Zadat Jirkovi“: Jirka dojde na místo a navrženou plošinu postaví (souběžně s Martou);
// v návrháři „Vyrobí: Jirka“ – Jirka stůl vyrobí u kozlíku, Marta ho nainstaluje. node world-jirka-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/jirka-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.stack);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const wait=(fn,timeout=16000,arg)=>p.waitForFunction(fn,arg,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.ST=()=>s;window.CC=()=>C;window.Com=Com;
   window.setup=()=>{const d=s.d2;Object.assign(s.inv,{prkna:80,klady:30,hrebiky:30,plachty:2});Object.assign(d,{beds:true,firePit:true,saw:true,stones:true,shelf1:true,fuel:1});d.marta.here=true;
    const c=Com.ensure(s);c.nextArrival=1e9;C.syncFixtures(s);const h=Platforms.all(s)[0].id;
    const r=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:4,d:4,link:{from:h,kind:'bridge'},built:true,free:true});if(!r.ok)throw Error(r.reason);
    s.world.stock.bed=(s.world.stock.bed|0)+1;const v=Platforms.get(s,r.id);let ok=false;for(let rot=0;rot<4&&!ok;rot++)for(let col=0;col<v.cols&&!ok;col++)for(let row=0;row<v.rows&&!ok;row++)ok=C.applyFurniture(s,{op:'place',type:'bed',deck:r.id,col,row,rot}).ok;
    const a=Platforms.all(s)[0].link.a;c.visitor={id:'jirka',stage:'waiting',x:a[0]+1,y:0,z:a[2]+1,level:0,heading:0,moving:false};const q=Com.admit(s,'jirka');if(!q.ok)throw Error(q.reason);
    const pl=Platforms.found(s,{name:'Severní',tree:'mid:1',y:5,mode:'center',w:3.5,d:3.5,link:{from:r.id,kind:'ladder'}});if(!pl.ok)throw Error(pl.reason);window.PL=pl.id;
    const hv=Platforms.get(s,h),ac=hv.access[0].cell;s.level=hv.n;s.y=hv.y;s.x=hv.rect[0]+(ac[0]+.5)*.5;s.z=hv.rect[1]+(ac[1]+.5)*.5;d.clock=3;return pl.id;};
   window.jirka=()=>{const m=Com.ensure(s).members.find(x=>x.id==='jirka');return {pose:m.pose,level:m.level,job:C.crewOf(s,'jirka').job?.key||null,queue:C.crewOf(s,'jirka').queue.slice()};};
   window.anyCell=type=>{const dk=designerDeck;for(let col=0;col<12;col++)for(let row=0;row<12;row++)if(C.checkFurniture(s,{op:'order',type,deck:dk.id,col,row,rot:0}).ok)return [col,row];return null;};
   window.pickCell=(col,row)=>{const [l,b]=designerDeck.rect,c=Platforms.CELL;
    for(let y=20;y<680;y+=5)for(let x=50;x<1220;x+=5){const q=art.designerPick(x,y);if(!q)continue;
     if(Math.floor((q[0]-l)/c)===col&&Math.floor((q[1]-b)/c)===row&&Math.abs((q[0]-l)/c-col-.5)<.3&&Math.abs((q[1]-b)/c-row-.5)<.3&&!document.elementFromPoint(x,y).closest('#designer'))return [x,y];}};
   window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','4');await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);const pl=await p.evaluate(()=>setup());await p.waitForTimeout(500);
  // 1) stavba plošiny pro Jirku ze seznamu plošin
  await p.getByRole('button',{name:'Založit plošinu',exact:true}).click({timeout:6000});
  const jb=p.locator(`[data-wa=jirkabuild][data-id=${pl}]`);await jb.waitFor({timeout:5000});await jb.click();
  assert.match(await p.locator('.floors-info').innerText(),/Zakázka je u Jirky/);assert.match(await p.locator('.floors-row',{hasText:'Severní'}).innerText(),/Staví Jirka/);
  await shot('seznam');await p.locator('[data-wa=close]').click();
  let worked=false;for(let i=0;i<240;i++){const j=await p.evaluate(()=>jirka());if(j.pose==='work'&&j.job)worked=true;if(await p.evaluate(id=>Platforms.get(ST(),id).state==='built',pl))break;await p.waitForTimeout(500);}
  assert.ok(worked,'Jirka na stavbě pracoval');assert.equal(await p.evaluate(id=>Platforms.get(ST(),id).state,pl),'built','Jirka plošinu postavil');await shot('postaveno');
  // 2) výroba stolu u Jirky z návrháře
  await p.getByRole('button',{name:'Navrhnout plošinu',exact:true}).click({timeout:6000});await p.locator('#designer [data-a=maker][data-who=jirka]').click({timeout:5000});
  await p.locator('#designer [data-order=table]').click();await p.waitForTimeout(600);const c=await p.evaluate(()=>anyCell('table'));assert.ok(c,'místo pro stůl');
  const pt=await p.evaluate(([a,b])=>pickCell(a,b),c);assert.ok(pt);await p.mouse.click(...pt);await p.waitForTimeout(300);
  assert.equal(await p.locator('#designer [data-a=place]').innerText(),'Objednat u Jirky');await p.locator('#designer [data-a=place]').click();await shot('objednano');
  await p.locator('#designer [data-a=done]').click();
  assert.ok(await p.evaluate(()=>{const j=jirka();return j.queue.includes('make:table')||j.job==='make:table';}),'stůl vyrábí Jirka');
  assert.ok(!(await p.evaluate(()=>ST().d2.queue.includes('make:table'))),'Marta stůl nevyrábí');
  await wait(()=>ST().world.items.some(i=>i.type==='table'),150000);
  assert.deepEqual(errors,[]);console.log('PASS Jirka: postavil zadanou plošinu, vyrobil objednaný stůl (Marta ho nainstalovala)');
 }catch(e){console.error('CHYBA',e.message);await shot('error');console.error(await p.evaluate(()=>JSON.stringify({j:window.jirka?.(),q:ST().d2.queue,job:ST().d2.job,clock:ST().d2.clock,stage:ST().stage2})).catch(x=>x.message));process.exitCode=1;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
