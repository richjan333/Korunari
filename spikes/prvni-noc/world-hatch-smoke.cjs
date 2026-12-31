// Desktop: průlez – horní plošina částečně nad dílnou; v horní palubě je otvor nad žebříkem (žádné prkno přes něj), vzpěry ani tyče
// střechy nevedou prostorem jiné plošiny ani přes žebřík; po žebříku jde vylézt. Platí pro každou instanci (kontrola všech plošin).
// node world-hatch-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/hatch-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.stack);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.hatchSetup=()=>{
    Object.assign(s.inv,{prkna:80,klady:30,hrebiky:30,plachty:4});const h=Platforms.all(s)[0].id;s.d2.cover=true;s.d2.tarp=true;if(!Platforms.get(s,h).roof)Platforms.buildRoof(s,h);
    const u=Platforms.found(s,{name:'Nahoře',tree:'main',y:5,mode:'corner',side:1,w:2.5,d:2.5,link:{from:h,kind:'ladder'},built:true,free:true});if(!u.ok)throw Error(u.reason);
    Platforms.buildRoof(s,u.id);const l=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:h,kind:'bridge'},built:true,free:true});if(!l.ok)throw Error(l.reason);
    const v=Platforms.get(s,h);s.level=v.n;s.y=v.y;const a=v.access[0].cell;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;window.UP=u.id;return {hatch:!!Platforms.get(s,u.id).link.hatch};};
   window.parts=()=>art.worldDebug().parts.map(q=>({id:q.id,hatches:q.hatches,holeBoards:q.holeBoards,intruders:q.intruders}));
   window.toLadder=()=>{const t=WorldWalk.transits(s,s.level).find(t=>t.kind==='ladder'&&t.up);s.x=t.start[0]+.1;s.z=t.start[2];};window.lv=()=>({level:s.level,wlink:!!s.wlink});
   window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','3');url.searchParams.set('rychle','1');await p.goto(url.href);
  await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  assert.equal((await p.evaluate(()=>hatchSetup())).hatch,true,'žebřík vede průlezem');await p.waitForTimeout(900);
  const ps=await p.evaluate(()=>parts());console.log(JSON.stringify(ps));
  const up=ps.find(q=>q.hatches>0);assert.ok(up,'některá plošina má průlez');assert.equal(up.holeBoards,0,'přes průlez nevede prkno');
  for(const q of ps)assert.equal(q.intruders,0,'vzpěry a tyče střechy plošiny '+q.id+' nevedou cizím prostorem ani přes žebřík');
  await shot('dilna');
  await p.evaluate(()=>toLadder());await p.getByRole('button',{name:/^Vylézt: Nahoře$/}).click({timeout:6000});
  await p.waitForFunction(()=>{const x=lv();return x.level===2&&!x.wlink;},null,{timeout:20000});await shot('nahore');
  assert.deepEqual(errors,[]);console.log('PASS průlez s otvorem a rámem, vzpěry a tyče střechy bez kolizí na všech plošinách');
 }catch(e){console.error('CHYBA',e.message);await shot('error');process.exitCode=1;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
