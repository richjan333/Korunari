// Desktop, nový svět: lesní plošina v designéru – židle ze skladu, louč objednaná u Marty (vyrobí, donese, nainstaluje), střecha;
// na dílně jsou ohniště a kozlík obyčejný nábytek, který jde přesunout. node world-designer-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/wdesign-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const action=name=>p.getByRole('button',{name,exact:true}).click({timeout:6000});
 const wait=(fn,timeout=16000)=>p.waitForFunction(fn,null,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.setupAny=()=>{
    s.day=4;s.stage2='d4day';s.inv.prkna=30;s.inv.klady=8;s.d2.stones=true;s.d2.firePit=true;s.d2.saw=true;s.d2.deck2=true;s.d2.marta.here=true;s.d2.martaBedMoved=true;
    const h=Platforms.all(s)[0].id,r=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:h,kind:'bridge'},built:true,free:true});if(!r.ok)throw Error(r.reason);
    s.world.stock.chair=1;const c=Community.ensure(s);c.nextArrival=1e9;c.members=[];C.syncFixtures(s);
    const v=Platforms.get(s,r.id),a=v.access[0].cell;s.level=v.n;s.y=v.y;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;window.LES=r.id;
   };window.toHome=()=>{const v=Platforms.all(s)[0],a=v.access[0].cell;s.level=v.n;s.y=v.y;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;};
   window.wdm=()=>designerModel();window.ST=()=>s;window.CC=()=>C;window.dbgI=()=>{const o=s.world.orders[0];return {proj:C.martaProject(s),ready:C.readyOrder(s)?.id,space:o&&WorldGame.orderSpace(s,o),reach:o&&Platforms.reachable(s,o.pl),site:o&&WorldGame.orderSite(s,o),can:C.can?.(s,'install'),plan:s.d2.marta.wplan&&s.d2.marta.wplan.length,talking:s.d2.talking,meal:!!s.d2.marta.meal,isDay:C.isDay(s),clock:s.d2.clock,stage:s.stage2,inst:sites.install,lv:lvOf(sites.install),wplan:(()=>{const m=s.d2.marta,t=sites.install;const pl=WorldWalk.plan(s,{level:m.level,x:m.x,z:m.z},{level:lvOf(t),x:t[0],z:t[2]});return pl?pl.length:'null';})(),wkey:s.d2.marta.wplanKey,route:Platforms.route(s,'pl1','pl2'),tr:WorldWalk.transits(s,1).map(x=>[x.to,x.start]),p1:(()=>{const m=s.d2.marta,t=WorldWalk.transits(s,1).find(x=>x.to===2);return t&&JSON.stringify(WorldWalk.deckPath(Platforms.byLevel(s,1),[m.x,m.z],[t.start[0],t.start[2]]));})(),p2:(()=>{const t=WorldWalk.transits(s,1).find(x=>x.to===2),st=WorldGame.orderSite(s,s.world.orders[0]);return t&&JSON.stringify(WorldWalk.deckPath(Platforms.byLevel(s,2),[t.end[0],t.end[2]],[st.x,st.z]));})(),g2:(()=>{const v=Platforms.byLevel(s,2),g=Platforms.grid(v);return g.map(c=>c.map(x=>x?String(x)[0]:'.').join('')).join('|');})(),g1:(()=>{const v=Platforms.byLevel(s,1),g=Platforms.grid(v);return g.map(c=>c.map(x=>x?String(x)[0]:'.').join('')).join('|');})(),mx:[s.d2.marta.x,s.d2.marta.z],mhere:s.d2.marta.here,mjobless:!s.d2.job,link:!!s.d2.marta.link,carry:!!s.d2.marta.carryBed,tour:!!s.d2.marta.tour};};window.wfix=k=>{return WorldGame.fixture(s,k)};window.anyCell=(type,op)=>{const dk=designerDeck,[l,b,r,f]=dk.rect,c=Platforms.CELL;
    for(let col=0;col<Math.floor((r-l)/c+1e-8);col++)for(let row=0;row<Math.floor((f-b)/c+1e-8);row++)
     if(C.checkFurniture(s,{op,type,deck:dk.id,col,row,rot:0}).ok)return [col,row];return null;
   };window.pickCell=(col,row)=>{const [l,b]=designerDeck.rect,c=Platforms.CELL;
    for(let y=20;y<680;y+=5)for(let x=50;x<1220;x+=5){const q=art.designerPick(x,y);if(!q)continue;
     if(Math.floor((q[0]-l)/c)===col&&Math.floor((q[1]-b)/c)===row&&Math.abs((q[0]-l)/c-col-.5)<.3&&Math.abs((q[1]-b)/c-row-.5)<.3&&!document.elementFromPoint(x,y).closest('#designer'))return [x,y];}
   };window.giveRoof=()=>{s.inv.plachty=1;s.inv.prkna=Math.max(s.inv.prkna|0,10);s.inv.klady=Math.max(s.inv.klady|0,4);};window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','3');url.searchParams.set('rychle','1');url.searchParams.set('svet','novy');await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);await p.evaluate(()=>setupAny());await action('Navrhnout plošinu');
  await p.locator('#designer [data-type=chair]').waitFor({timeout:5000});
  const offered=await p.locator('#designer [data-order]').evaluateAll(b=>b.map(x=>x.dataset.order));
  for(const t of ['chair','table','shelf','torch','bed'])assert.ok(offered.includes(t),'objednat jde '+t+': '+offered);
  // 1) židle ze skladu
  await p.locator('#designer [data-type=chair]').click();await p.waitForTimeout(1000);
  const [c1,r1]=await p.evaluate(()=>anyCell('chair','place'));const pt1=await p.evaluate(([c,r])=>pickCell(c,r),[c1,r1]);assert.ok(pt1,'bod na plošině');
  await p.mouse.click(...pt1);await p.locator('#designer [data-a=place]').click({timeout:4000});await shot('chair');
  assert.ok(await p.evaluate(()=>ST().world.items.some(i=>i.pl===LES&&i.type==='chair')),'židle stojí na lesní plošině');
  // 2) louč objednaná u Marty
  await p.locator('#designer [data-order=torch]').click();await p.waitForTimeout(500);
  const [c2,r2]=await p.evaluate(()=>anyCell('torch','order'));const pt2=await p.evaluate(([c,r])=>pickCell(c,r),[c2,r2]);assert.ok(pt2);
  await p.mouse.click(...pt2);await p.locator('#designer [data-a=place]').click({timeout:4000});
  assert.equal(await p.evaluate(()=>ST().world.orders.filter(o=>o.pl===LES).length),1);await shot('order');
  await p.locator('#designer [data-a=done]').click();
  await wait(()=>ST().world.items.some(i=>i.pl===LES&&i.type==='torch'),150000);await shot('installed');
  const st=await p.evaluate(()=>({orders:ST().world.orders.length,torch:ST().world.stock.torch|0}));
  assert.deepEqual(st,{orders:0,torch:0});
  // 3) střecha nad lesní plošinou z designéru
  await p.evaluate(()=>giveRoof());
  await action('Navrhnout plošinu');const rb=p.locator('#designer [data-a=roof]');await rb.waitFor({timeout:5000});if(await rb.isDisabled())throw Error('Střecha nejde: '+await p.locator('#designer .designer-roof-state').textContent()+' inv='+JSON.stringify(await p.evaluate(()=>ST().inv)));await rb.click();
  assert.equal(await p.evaluate(()=>Platforms.get(ST(),LES).roof),true,'střecha stojí');await p.locator('#designer [data-a=done]').click();
  await p.waitForTimeout(1500);await shot('roof');
  // 4) dílna: ohniště a kozlík jsou nábytek – jdou přesunout; ohniště jde i uklidit, kozlík ne
  await p.evaluate(()=>toHome());await p.waitForTimeout(300);await action('Navrhnout plošinu');await p.locator('#designer').waitFor({timeout:5000});
  const m=await p.evaluate(()=>wdm().items.map(i=>i.fixedKind).filter(Boolean).sort());assert.deepEqual(m,['fire','saw']);
  const moved=await p.evaluate(()=>{const C=CC(),it=wfix('saw'),v=Platforms.get(ST(),it.pl);for(let rot=0;rot<4;rot++)for(let c=0;c<v.cols;c++)for(let r=0;r<v.rows;r++){if(c===it.col&&r===it.row)continue;
   const q=C.applyFurniture(ST(),{op:'move',id:it.id,col:c,row:r,rot});if(q.ok)return [c,r];}return null;});assert.ok(moved,'kozlík jde přesunout');
  assert.match(await p.evaluate(()=>CC().checkFurniture(ST(),{op:'remove',id:wfix('saw').id}).reason),/jen přesunout/);
  assert.equal(await p.evaluate(()=>CC().checkFurniture(ST(),{op:'remove',id:wfix('fire').id}).ok),true,'ohniště jde uklidit do skladu');
  await p.locator('#designer [data-a=done]').click();await p.waitForTimeout(800);await shot('dilna');assert.deepEqual(errors,[]);
  console.log('PASS nový svět: designér lesní plošiny (židle ze skladu, louč od Marty, střecha), ohniště a kozlík na dílně jako nábytek');
 }catch(e){console.error('CHYBA',e.message);try{console.error(JSON.stringify(await p.evaluate(()=>dbgI())));}catch(x){console.error('dbg',x.message);}await shot('error');console.error(await p.evaluate(()=>{const d=window.secondDay?.().d2;return d&&{job:d.job,queue:d.queue,orders:window.ST?.().world?.orders,stock:window.ST?.().world?.stock,marta:{lv:d.marta.level,x:d.marta.x,z:d.marta.z}};}),errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
