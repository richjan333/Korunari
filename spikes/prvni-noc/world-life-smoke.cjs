// Desktop, nový svět: Martina postel a tvoje postel ze skladu na lesní plošině, záhonek na vybraném místě (postaví Marta),
// v noci Marta dojde do své postele na lesní plošině. node world-life-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/wlife-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const wait=(fn,timeout=16000,arg)=>p.waitForFunction(fn,arg,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.setupL=()=>{
    s.day=4;s.stage2='d4day';s.inv.prkna=40;s.inv.klady=20;s.d2.stones=true;s.d2.firePit=true;s.d2.saw=true;s.d2.beds=true;s.d2.soil=true;s.d2.marta.here=true;s.d2.martaBedMoved=true;
    const c=Community.ensure(s);c.nextArrival=1e9;c.members=[];C.syncFixtures(s);
    const h=Platforms.all(s)[0].id,r=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:h,kind:'bridge'},built:true,free:true});if(!r.ok)throw Error(r.reason);window.LES=r.id;
    const put=(type,op='place')=>{const v=Platforms.get(s,r.id);for(let rot=0;rot<4;rot++)for(let col=0;col<v.cols;col++)for(let row=0;row<v.rows;row++){const q=C.applyFurniture(s,{op,type,deck:r.id,col,row,rot});if(q.ok)return true;}throw Error('nejde '+type);};
    put('martaCot');put('playerCot');put('planter','order');
    const v=Platforms.all(s)[0],a=v.access[0].cell;s.level=v.n;s.y=v.y;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;
   };window.ST=()=>s;window.toLes=()=>{const v=Platforms.get(s,LES),a=v.access[0].cell;s.level=v.n;s.y=v.y;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;};
   window.night=()=>{s.stage2='d'+s.day+'night';};window.sleepSite=()=>sites.sleep;window.secondDay=`)});});
  const url=new URL(process.argv[2]);for(const [k,v] of [['den','3'],['rychle','1'],['svet','novy']])url.searchParams.set(k,v);await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);await p.evaluate(()=>setupL());
  assert.ok(await p.evaluate(()=>ST().d2.queue.includes('garden')),'záhonek je u Marty ve frontě');
  await wait(()=>ST().d2.garden&&WorldGame.fixture(ST(),'garden')?.pl===LES,150000);await p.evaluate(()=>toLes());await p.waitForTimeout(1200);await shot('garden');
  const ss=await p.evaluate(()=>{const b=WorldGame.bedOf(ST(),'playerBed'),q=sleepSite();return Math.hypot(b.site[0]-q[0],b.site[2]-q[2]);});assert.ok(ss<1e-6,'hráč spí u své postele');
  await p.evaluate(()=>night());
  await wait(()=>{const m=ST().d2.marta;return m.inBed&&m.level===Platforms.get(ST(),LES).n;},120000);await p.waitForTimeout(800);await shot('night');
  assert.deepEqual(errors,[]);console.log('PASS nový svět: postele ze skladu na lesní plošině, záhonek na vybraném místě (Marta), Marta v noci spí ve své posteli');
 }catch(e){console.error('CHYBA',e.message);await shot('error');console.error(await p.evaluate(()=>{const s=window.ST?.();return s&&{job:s.d2.job,queue:s.d2.queue,garden:s.d2.garden,orders:s.world.orders,stock:s.world.stock,marta:[s.d2.marta.level,s.d2.marta.x,s.d2.marta.z,s.d2.marta.inBed],stage:s.stage2};}).catch(x=>x.message),errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
