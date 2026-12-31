// Desktop: šrot v lese a ohniště – sebrat šrot, uklidit první ohniště, postavit ho jinde, Marta vyrobí druhé ze šrotu.
// (setup převzatý z testu: večer u ohně – před setměním se Marta, Jirka a Věra sejdou u ohniště, sednou si na zem, povídají si (témata u ohně),
// po chvíli mají lepší náladu; hráč si může přisednout („Posedět u ohně“). Při setmění jdou spát. node world-fire-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/fire-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.stack);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const wait=(fn,timeout=16000,arg)=>p.waitForFunction(fn,arg,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.ST=()=>s;window.Com=Com;
   window.setup=()=>{const d=s.d2;Object.assign(s.inv,{prkna:80,klady:30,hrebiky:30,plachty:2});Object.assign(d,{beds:true,firePit:true,saw:true,stones:true,shelf1:true,fuel:0});d.marta.here=true;
    const c=Com.ensure(s);c.nextArrival=1e9;C.syncFixtures(s);const h=Platforms.all(s)[0].id;
    const r=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:4,d:4,link:{from:h,kind:'bridge'},built:true,free:true});if(!r.ok)throw Error(r.reason);
    const v=Platforms.get(s,r.id);for(let n=0;n<2;n++){s.world.stock.bed=(s.world.stock.bed|0)+1;let ok=false;for(let rot=0;rot<4&&!ok;rot++)for(let col=0;col<v.cols&&!ok;col++)for(let row=0;row<v.rows&&!ok;row++)ok=C.applyFurniture(s,{op:'place',type:'bed',deck:r.id,col,row,rot}).ok;}
    const a=Platforms.all(s)[0].link.a;for(const id of ['jirka','vera']){c.visitor={id,stage:'waiting',x:a[0]+1,y:0,z:a[2]+1,level:0,heading:0,moving:false};const q=Com.admit(s,id);if(!q.ok)throw Error(id+': '+q.reason);}
    for(const m of c.members){const hv=Platforms.get(s,h);m.level=hv.n;m.y=hv.y;m.x=(hv.rect[0]+hv.rect[2])/2+.6;m.z=(hv.rect[1]+hv.rect[3])/2+.6;}
    const hv=Platforms.get(s,h),ac=hv.access[0].cell;s.level=hv.n;s.y=hv.y;s.x=hv.rect[0]+(ac[0]+.5)*.5;s.z=hv.rect[1]+(ac[1]+.5)*.5;
    d.job=null;d.queue=[];d.clock=C.dayLength(s.day,false)*.865;return c.members.map(m=>m.id);};
   window.fire=()=>{const c=Com.ensure(s),f=c.fire||{};return {sit:[s.d2.marta,...c.members].filter(m=>m.fireSit).map(m=>m.id||'marta'),sat:f.sat||{},mood:Object.fromEntries(c.members.map(m=>[m.id,Com.moodOf(s,m.id)])),fuel:s.d2.fuel,klady:s.inv.klady,night:s.stage2,player:!!s.fireSit,fat:s.d2.fatigue};};
   window.nearFire=()=>{const it=WorldGame.items(s).find(i=>i.fix==='fire'),v=Platforms.get(s,it.pl),[x,z]=WorldGame.centre(v,it);for(const R of [1.6,1.9,2.2])for(let k=0;k<16;k++){const a=k/16*6.283,px=x+Math.cos(a)*R,pz=z+Math.sin(a)*R;if(WorldWalk.free(v,px,pz)){s.level=v.n;s.y=v.y;s.x=px;s.z=pz;return true;}}return false;};
   window.Platforms=Platforms;window.WorldWalk=WorldWalk;window.WorldGame=WorldGame;window.Platforms=Platforms;window.FJ=window.ForestJunk;window.toNight=()=>{s.d2.clock=C.dayLength(s.day,false)-.5;};
   window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','4');await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);await p.evaluate(()=>{setup();ST().d2.clock=60;});
  await wait(()=>FJ.list(ST()).length===2,20000);
  const sp=await p.evaluate(()=>{const s=ST(),x=FJ.list(s)[0];s.inv.srot=0;s.inv.konzervy=0;s.level=0;s.y=0;s.x=x.x+.5;s.z=x.z;return x;});
  await p.waitForTimeout(500);await shot('srot-les');
  await p.getByRole('button',{name:'Sebrat pohozený šrot',exact:true}).click({timeout:15000});await p.waitForTimeout(400);
  assert.equal(await p.evaluate(()=>ST().inv.srot),sp.n,'šrot v batohu');assert.equal(await p.evaluate(()=>FJ.list(ST()).length),1);
  // první ohniště: uklidit do skladu a postavit na jiné plošině
  const r1=await p.evaluate(()=>{const s=ST(),it=WorldGame.items(s).find(i=>i.type==='fire');const r=Campaign.applyFurniture(s,{op:'remove',id:it.id});return {ok:r.ok,reason:r.reason,stock:s.world.stock.fire|0,left:WorldGame.items(s).filter(i=>i.type==='fire').length};});
  assert.ok(r1.ok,'ohniště jde uklidit: '+r1.reason);assert.equal(r1.stock,1);assert.equal(r1.left,0);
  await p.waitForTimeout(1500);assert.equal(await p.evaluate(()=>WorldGame.items(ST()).filter(i=>i.type==='fire').length),0,'uklizené ohniště se samo nevrátí');
  const r2=await p.evaluate(()=>{const s=ST(),v=Platforms.all(s).find(x=>x.name==='Lesní');for(let rot=0;rot<2;rot++)for(let col=0;col<v.cols;col++)for(let row=0;row<v.rows;row++){const r=Campaign.applyFurniture(s,{op:'place',type:'fire',deck:v.id,col,row,rot});if(r.ok)return {ok:true,pl:v.id,fix:WorldGame.fixture(s,'fire')?.pl};}return {ok:false};});
  assert.ok(r2.ok&&r2.fix===r2.pl,'ohniště stojí na Lesní plošině a hra ho bere jako ohniště');
  // druhé ohniště ze šrotu: objednávka u Marty
  const r3=await p.evaluate(()=>{const s=ST(),h=Platforms.all(s)[0];s.inv.srot=3;for(let col=0;col<h.cols;col++)for(let row=0;row<h.rows;row++){const r=Campaign.applyFurniture(s,{op:'order',type:'fire',deck:h.id,col,row,rot:0});if(r.ok){s.d2.job=null;s.d2.queue=s.d2.queue.filter(k=>!/^roof/.test(k));return {ok:true,q:s.d2.queue.slice()};}}return {ok:false};});
  assert.ok(r3.ok&&r3.q.includes('make:fire'),'objednávka ohniště je u Marty ve frontě: '+JSON.stringify(r3.q));
  for(let i=0;i<0;i++){console.log(JSON.stringify(await p.evaluate(()=>({t:ST().d2.clock|0,srot:ST().inv.srot,stock:ST().world.stock.fire,fires:WorldGame.items(ST()).filter(i=>i.type==='fire').length,orders:ST().world.orders.map(o=>o.type+':'+(o.made?'made':'')+(o.haul||'')),job:ST().d2.job?.key,q:ST().d2.queue}))));await p.waitForTimeout(3000);}await wait(()=>WorldGame.items(ST()).filter(i=>i.type==='fire').length===2,60000);assert.equal(await p.evaluate(()=>ST().inv.srot|0),0,'šrot spotřebován');
  await shot('dve-ohniste');
  assert.deepEqual(errors,[]);console.log('PASS šrot v lese: sebrán; první ohniště uklizeno a postaveno jinde; Marta vyrobila druhé ze šrotu');
 }catch(e){console.error('CHYBA',e.message);await shot('srot-error');console.error(await p.evaluate(()=>JSON.stringify({stock:ST().world.stock,srot:ST().inv.srot,fires:WorldGame.items(ST()).filter(i=>i.type==='fire').length,orders:ST().world.orders,job:ST().d2.job,q:ST().d2.queue})).catch(x=>x.message));process.exitCode=1;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
