// Desktop, nový svět (výchozí): osadnice s palandou na lesní plošině se ve dne prochází po své plošině a jí z regálu, v noci spí v palandě;
// zombie v noci čekají pod nejbližším žebříkem ze země; lampa na lesní plošině zapojená kabelem k dynamu svítí. node world-community-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/wcom-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.message);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const wait=(fn,timeout=16000,arg)=>p.waitForFunction(fn,arg,{timeout});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.ST=()=>s;window.CC=()=>C;window.Com=Com;window.WDBG=()=>art.worldDebug();window.night=()=>{s.stage2='d'+s.day+'night';};window.secondDay=`)});});
  const url=new URL(process.argv[2]);for(const [k,v] of [['den','4'],['rychle','1']])url.searchParams.set(k,v);await p.goto(url.href);
  await wait(()=>document.body.dataset.ready==='1',60000);await wait(()=>!!ST().world);
  await p.evaluate(()=>{const s=ST(),C=CC(),d=s.d2;s.inv.prkna=60;s.inv.klady=20;s.inv.hrebiky=20;s.inv.kabel=40;Object.assign(d,{beds:true,wheel:true,dynamo:true,firePit:true,saw:true,stones:true,shelf1:true});d.marta.here=true;
   const c=Com.ensure(s);c.nextArrival=1e9;C.syncFixtures(s);const h=Platforms.all(s)[0].id;
   const r=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:4,d:4,link:{from:h,kind:'bridge'},built:true,free:true});if(!r.ok)throw Error(r.reason);window.LES=r.id;
   const put=type=>{s.world.stock[type]=(s.world.stock[type]|0)+1;const v=Platforms.get(s,r.id);for(let rot=0;rot<4;rot++)for(let col=0;col<v.cols;col++)for(let row=0;row<v.rows;row++)if(C.applyFurniture(s,{op:'place',type,deck:r.id,col,row,rot}).ok)return;throw Error('nejde '+type);};
   put('bed');put('lamp');
   const box=(d.store||(d.store={})).shelf1||(d.store.shelf1={});box.pecene=3;box.prkna=4;box.klady=2;
   const a=Platforms.all(s)[0].link.a;c.visitor={id:'vera',stage:'waiting',x:a[0]+1,y:0,z:a[2]+1,level:0,heading:0,moving:false};const q=Com.admit(s,'vera');if(!q.ok)throw Error(q.reason);
   d.clock=30;});
  // ve dne: dojde na jídlo a pak na svou plošinu
  await wait(()=>Com.ensure(ST()).foodServed?.vera===ST().day,90000);
  await wait(()=>{const m=Com.ensure(ST()).members[0];return m.level===Platforms.get(ST(),LES).n&&!m.wlink;},90000);await shot('day');
  // lampa: kabel od dynama
  const lit=await p.evaluate(()=>{const s=ST(),t=Wires.terminals(s),lamp=t.find(x=>x.id.startsWith('lamp:'));if(!lamp)return 'lampa nemá svorku';const r=Wires.apply(s,{op:'connect',a:'wheel',b:lamp.id});if(!r.ok)return r.reason;return Wires.state(s).lamps[lamp.id].level;});
  assert.ok(typeof lit==='number'&&lit>0,'lampa svítí: '+lit);
  const load=await p.evaluate(()=>WDBG().parts[0].loads.find(l=>l.key==='shelf1'));assert.ok(load&&load.vis.planks>0&&load.vis.logs>0,'prkna a klády jsou vidět na regálu: '+JSON.stringify(load));
  // noc: osadnice v palandě, zombie u nejbližšího žebříku ze země
  await p.evaluate(()=>{const s=ST(),v=Platforms.all(s)[0],a=v.access[0].cell;s.level=v.n;s.y=v.y;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;night();});
  await wait(()=>{const m=Com.ensure(ST()).members[0];return m.inBed&&m.pose==='sleep';},90000);
  await wait(()=>{const s=ST(),a=Platforms.all(s)[0].link.a;return s.d2.zombies.length&&s.d2.zombies.every(z=>Math.hypot(z.x-a[0],z.z-a[2])<2.2);},90000);await shot('night');
  assert.deepEqual(errors,[]);console.log('PASS nový svět: osadnice jí z regálu, prochází se po své plošině, v noci spí v palandě; zombie čekají u žebříku; lampa na kabelu svítí');
 }catch(e){console.error('CHYBA',e.message);await shot('error');console.error(await p.evaluate(()=>{const s=window.ST?.();const m=s&&Com.ensure(s).members[0];return s&&{m:m&&[m.level,m.x,m.z,m.pose,m.inBed,m.wlink],served:Com.ensure(s).foodServed,z:s.d2.zombies.map(z=>[z.x,z.z]),foot:Platforms.all(s)[0].link.a};}).catch(x=>x.message),errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
