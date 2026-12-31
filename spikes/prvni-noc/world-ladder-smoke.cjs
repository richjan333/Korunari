// Desktop: žebřík mezi patry vede z dolní plošiny průlezem nahoru; v návrháři se přesouvá jako nábytek a po přesunu po něm jde vylézt.
// node world-ladder-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/wladder-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const action=name=>p.getByRole('button',{name,exact:true}).click({timeout:6000});
 const wait=(fn,timeout=16000)=>p.waitForFunction(fn,null,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.setupAny=()=>{
    s.day=4;s.stage2='d4day';s.inv.prkna=30;s.inv.klady=8;s.d2.stones=true;s.d2.firePit=true;s.d2.saw=true;s.d2.deck2=true;s.d2.marta.here=true;s.d2.martaBedMoved=true;
    const h=Platforms.all(s)[0].id,r=Platforms.found(s,{name:'Nahoře',tree:'main',y:5,mode:'center',w:3,d:3,link:{from:h,kind:'ladder'},built:true,free:true});if(!r.ok)throw Error(r.reason);
    s.world.stock.chair=1;const c=Community.ensure(s);c.nextArrival=1e9;c.members=[];C.syncFixtures(s);
    const v=Platforms.get(s,h),a=v.access[0].cell;s.level=v.n;s.y=v.y;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;window.UP=r.id;window.ladderSpot=()=>{const v=Platforms.get(s,h),cur=Platforms.get(s,r.id).link.ends[h];for(let c=0;c<v.cols;c++)for(let w=0;w<v.rows;w++)if((c!==cur[0]||w!==cur[1])&&Math.hypot(c-cur[0],w-cur[1])>=2&&Platforms.checkMoveLink(s,r.id,h,[c,w]).ok)return [c,w];return null;};window.ladderAt=()=>Platforms.get(s,r.id).link.ends[h];
   };window.toHome=()=>{const v=Platforms.all(s)[0],a=v.access[0].cell;s.level=v.n;s.y=v.y;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;};
   window.wdm=()=>designerModel();window.ST=()=>s;window.CC=()=>C;window.dbgI=()=>{const o=s.world.orders[0];return {proj:C.martaProject(s),ready:C.readyOrder(s)?.id,space:o&&WorldGame.orderSpace(s,o),reach:o&&Platforms.reachable(s,o.pl),site:o&&WorldGame.orderSite(s,o),can:C.can?.(s,'install'),plan:s.d2.marta.wplan&&s.d2.marta.wplan.length,talking:s.d2.talking,meal:!!s.d2.marta.meal,isDay:C.isDay(s),clock:s.d2.clock,stage:s.stage2,inst:sites.install,lv:lvOf(sites.install),wplan:(()=>{const m=s.d2.marta,t=sites.install;const pl=WorldWalk.plan(s,{level:m.level,x:m.x,z:m.z},{level:lvOf(t),x:t[0],z:t[2]});return pl?pl.length:'null';})(),wkey:s.d2.marta.wplanKey,route:Platforms.route(s,'pl1','pl2'),tr:WorldWalk.transits(s,1).map(x=>[x.to,x.start]),p1:(()=>{const m=s.d2.marta,t=WorldWalk.transits(s,1).find(x=>x.to===2);return t&&JSON.stringify(WorldWalk.deckPath(Platforms.byLevel(s,1),[m.x,m.z],[t.start[0],t.start[2]]));})(),p2:(()=>{const t=WorldWalk.transits(s,1).find(x=>x.to===2),st=WorldGame.orderSite(s,s.world.orders[0]);return t&&JSON.stringify(WorldWalk.deckPath(Platforms.byLevel(s,2),[t.end[0],t.end[2]],[st.x,st.z]));})(),g2:(()=>{const v=Platforms.byLevel(s,2),g=Platforms.grid(v);return g.map(c=>c.map(x=>x?String(x)[0]:'.').join('')).join('|');})(),g1:(()=>{const v=Platforms.byLevel(s,1),g=Platforms.grid(v);return g.map(c=>c.map(x=>x?String(x)[0]:'.').join('')).join('|');})(),mx:[s.d2.marta.x,s.d2.marta.z],mhere:s.d2.marta.here,mjobless:!s.d2.job,link:!!s.d2.marta.link,carry:!!s.d2.marta.carryBed,tour:!!s.d2.marta.tour};};window.wfix=k=>{return WorldGame.fixture(s,k)};window.anyCell=(type,op)=>{const dk=designerDeck,[l,b,r,f]=dk.rect,c=Platforms.CELL;
    for(let col=0;col<Math.floor((r-l)/c+1e-8);col++)for(let row=0;row<Math.floor((f-b)/c+1e-8);row++)
     if(C.checkFurniture(s,{op,type,deck:dk.id,col,row,rot:0}).ok)return [col,row];return null;
   };window.pickCell=(col,row)=>{const [l,b]=designerDeck.rect,c=Platforms.CELL;
    for(let y=20;y<680;y+=5)for(let x=50;x<1220;x+=5){const q=art.designerPick(x,y);if(!q)continue;
     if(Math.floor((q[0]-l)/c)===col&&Math.floor((q[1]-b)/c)===row&&Math.abs((q[0]-l)/c-col-.5)<.3&&Math.abs((q[1]-b)/c-row-.5)<.3&&!document.elementFromPoint(x,y).closest('#designer'))return [x,y];}
   };window.giveRoof=()=>{s.inv.plachty=1;s.inv.prkna=Math.max(s.inv.prkna|0,10);s.inv.klady=Math.max(s.inv.klady|0,4);};window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','3');url.searchParams.set('rychle','1');await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);await p.evaluate(()=>setupAny());
  // žebřík z dílny vede průlezem svisle nahoru na plošinu nad ní
  const L=await p.evaluate(()=>{const v=Platforms.get(ST(),UP);return {hatch:!!v.link.hatch,a:v.link.a,b:v.link.b};});
  assert.ok(L.hatch,'průlez');assert.ok(Math.abs(L.a[0]-L.b[0])<1e-6&&Math.abs(L.a[2]-L.b[2])<1e-6,'svisle z dolní plošiny na horní');
  await action('Navrhnout plošinu');await p.locator('#designer .designer-actions').waitFor({timeout:5000});await p.waitForTimeout(800);
  const m=await p.evaluate(()=>wdm().items.filter(i=>i.ladder).map(i=>i.name));assert.ok(m.some(n=>/Žebřík nahoru: Nahoře/.test(n)),'žebřík je v návrháři jako kus: '+m);
  const cur=await p.evaluate(()=>ladderAt()),to=await p.evaluate(()=>ladderSpot());assert.ok(to,'jiné místo pro žebřík');
  const ptA=await p.evaluate(([c,r])=>pickCell(c,r),cur);assert.ok(ptA,'bod žebříku');await p.mouse.click(...ptA);await p.waitForTimeout(300);
  const ptB=await p.evaluate(([c,r])=>pickCell(c,r),to);assert.ok(ptB,'bod cíle');await p.mouse.click(...ptB);await p.waitForTimeout(300);await shot('preview');
  await p.locator('#designer [data-a=place]').click({timeout:4000});await p.waitForTimeout(300);
  assert.deepEqual(await p.evaluate(()=>ladderAt()),to,'žebřík stojí na nové buňce');await shot('moved');
  await p.mouse.click(...ptB);await p.waitForTimeout(200);await p.locator('#designer [data-a=remove]').click();
  assert.match(await p.locator('#designer .designer-msg').innerText(),/uklidit nejde/i,'žebřík se neuklízí');
  await p.locator('#designer [data-a=done]').click();await p.waitForTimeout(300);
  // po žebříku na novém místě jde vylézt
  await p.evaluate(()=>{const s=ST(),t=WorldWalk.transits(s,s.level).find(t=>t.kind==='ladder'&&t.up);s.x=t.start[0]+.1;s.z=t.start[2];});
  await action('Vylézt: Nahoře');await wait(()=>{const s=ST();return s.level===2&&!s.wlink;},20000);await shot('nahore');
  assert.deepEqual(errors,[]);console.log('PASS žebřík: z dolní plošiny průlezem nahoru, v návrháři se přesouvá jako nábytek, po novém místě jde vylézt');
 }catch(e){console.error('CHYBA',e.message);await shot('error');process.exitCode=1;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
