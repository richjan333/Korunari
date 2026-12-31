// Desktop: večer u ohně – před setměním se Marta, Jirka a Věra sejdou u ohniště, sednou si na zem, povídají si (témata u ohně),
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
   window.Platforms=Platforms;window.WorldWalk=WorldWalk;window.toNight=()=>{s.d2.clock=C.dayLength(s.day,false)-.5;};
   window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','4');await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);await p.evaluate(()=>setup());const k0=(await p.evaluate(()=>fire())).klady;
  await wait(()=>fire().sit.length>=3,60000);let f=await p.evaluate(()=>fire());assert.ok(f.fuel>0,'oheň hoří');assert.equal(f.klady,k0-1,'přiložena jedna kláda');
  await p.evaluate(()=>nearFire());await p.waitForTimeout(400);
  const bubble=p.locator('.npc-bubble');await bubble.waitFor({timeout:30000});const txt=await bubble.innerText();console.log('bublina:',txt);
  await shot('vecer');
  await wait(()=>Object.values(fire().sat).filter(t=>t>=6).length>=2,30000);f=await p.evaluate(()=>fire());assert.ok(Object.values(f.mood).every(m=>m>50),'lepší nálada: '+JSON.stringify(f.mood));
  await p.getByRole('button',{name:'Posedět u ohně',exact:true}).click({timeout:6000});await p.waitForTimeout(800);assert.ok((await p.evaluate(()=>fire())).player,'hráč sedí');await shot('hrac');
  await p.evaluate(()=>toNight());await wait(()=>fire().sit.length===0&&!fire().player,60000);
  await wait(()=>ST().d2.marta.pose==='sleep',30000);await p.waitForTimeout(600);
  const mz=await p.evaluate(()=>{const m=ST().d2.marta,h=Platforms.all(ST())[0];return {free:WorldWalk.free(h,m.x,m.z),here:m.here,lv:m.level,n:h.n,x:m.x,z:m.z};});
  assert.ok(mz.here&&mz.free&&mz.lv===mz.n,'Marta spí na volném místě dílny, ne v kmeni: '+JSON.stringify(mz));await shot('noc');
  assert.deepEqual(errors,[]);console.log('PASS večer u ohně: '+f.sit.join(', ')+' sedí u ohně, povídají si, lepší nálada, hráč přisedne; v noci jdou spát');
 }catch(e){console.error('CHYBA',e.message);await shot('error');console.error(await p.evaluate(()=>JSON.stringify(window.fire?.())).catch(x=>x.message));process.exitCode=1;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
