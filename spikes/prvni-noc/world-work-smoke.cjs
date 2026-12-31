// Desktop, nový svět: práce osadníků s palandou na lesní plošině – Jirka nosí klády z hromad na dílnu, Věra upeče bramboru
// z regálu u ohně, Ota sbírá kořínky a ukládá je do regálu. node world-work-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/wwork-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const wait=(fn,timeout=16000,arg)=>p.waitForFunction(fn,arg,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.ST=()=>s;window.CC=()=>C;window.Com=Com;window.secondDay=`)});});
  const url=new URL(process.argv[2]);for(const [k,v] of [['den','4']])url.searchParams.set(k,v);await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);await wait(()=>!!ST().world);
  const start=await p.evaluate(()=>{const s=ST(),C=CC(),d=s.d2;s.inv.prkna=60;s.inv.klady=20;s.inv.hrebiky=20;Object.assign(d,{beds:true,firePit:true,saw:true,stones:true,shelf1:true,fuel:1,garden:true,planted:true});d.marta.here=true;
   const c=Com.ensure(s);c.nextArrival=1e9;C.syncFixtures(s);const h=Platforms.all(s)[0].id;
   const r=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:4,d:4,link:{from:h,kind:'bridge'},built:true,free:true});if(!r.ok)throw Error(r.reason);
   const put=type=>{s.world.stock[type]=(s.world.stock[type]|0)+1;const v=Platforms.get(s,r.id);for(let rot=0;rot<4;rot++)for(let col=0;col<v.cols;col++)for(let row=0;row<v.rows;row++)if(C.applyFurniture(s,{op:'place',type,deck:r.id,col,row,rot}).ok)return;throw Error('nejde '+type);};
   put('bed');put('bed');
   const box=(d.store||(d.store={})).shelf1||(d.store.shelf1={});box.brambory=4;box.pecene=6;
   const a=Platforms.all(s)[0].link.a;for(const id of ['jirka','vera','ota']){c.visitor={id,stage:'waiting',x:a[0]+1,y:0,z:a[2]+1,level:0,heading:0,moving:false};const q=Com.admit(s,id);if(!q.ok)throw Error(id+': '+q.reason);}
   const f=FoodWork.assign(s,'ota','gather');if(!f.ok)throw Error(f.reason);d.clock=25;
   return {stock:d.stock,klady:s.inv.klady};});
  await wait(()=>Com.ensure(ST()).veraCookDay===ST().day,150000); // upečená porce se hned může sníst, proto ne počet v regáluawait shot('vera');
  await wait(s0=>{const s=ST();return (s.d2.stock??0)>(s0.stock??0)||s.inv.klady>s0.klady;},180000,start);
  await wait(()=>{const st=ST().d2.store,sum=k=>Object.values(st).reduce((n,b)=>n+(b?.[k]|0),0);return (FoodWork&&ST().d2.foodWork?.ota?.done>0)||sum('korinky')>0||sum('maso')>0;},180000);await shot('done');
  assert.deepEqual(errors,[]);console.log('PASS nový svět: Věra upekla bramboru, Jirka přinesl klády, Ota nasbíral jídlo do regálu');
 }catch(e){console.error('CHYBA',e.message);await shot('error');console.error(await p.evaluate(()=>{const s=window.ST?.();return s&&{m:Com.ensure(s).members.map(m=>[m.id,m.level,+m.x.toFixed(2),+m.z.toFixed(2),m.pose,m.veraStatus,m.work&&m.work.ph,JSON.stringify(s.d2.foodWork?.[m.id]||null)]),store:s.d2.store,stock:s.d2.stock,klady:s.inv.klady,clock:s.d2.clock,stage:s.stage2};}).catch(x=>x.message),errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
