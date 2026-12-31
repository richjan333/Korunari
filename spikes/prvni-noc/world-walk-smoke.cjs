// Desktop: pohyb v novém světě – hráč leze po žebříku ze země, chodí po dílně (okraj, kmen), přejde lávku,
// chůzí přejde lávku (bez tlačítka), vyleze průlezem nahoru (dílna pod ním zůstává vidět, patro nad ním se zprůhlední), Marta dojde k zakázce přes žebřík.
// node world-walk-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/walk-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.stack);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 const st=()=>p.evaluate(()=>walkState());
 const act=async re=>{const b=p.getByRole('button',{name:re}).first();await b.waitFor({timeout:6000});await b.click();};
 const level=async(n,ms=20000)=>p.waitForFunction(n=>walkState().level===n&&!walkState().wlink,n,{timeout:ms});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.walkSetup=()=>{
    const w=s.world,P=Platforms,S={world:w,inv:{prkna:200,klady:20,hrebiky:20,plachty:3},flags:{stones:true}};
    P.found(S,{tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:'pl1',kind:'bridge'},built:true,name:'Lesní'});
    P.found(S,{tree:'main',y:5,mode:'corner',side:1,w:3,d:3,link:{from:'pl1',kind:'ladder'},built:true,name:'Nad dílnou'});
    const L=P.get(S,'pl1').link;s.level=0;s.y=0;s.x=L.a[0]+.3;s.z=L.a[2]+.2;s.d2.job=null;s.d2.queue=[];
   };window.walkState=()=>({level:s.level,x:s.x,y:s.y,z:s.z,wlink:!!s.wlink,marta:{level:s.d2.marta.level,x:s.d2.marta.x,y:s.d2.marta.y,z:s.d2.marta.z,wlink:!!s.d2.marta.wlink},job:s.d2.job&&s.d2.job.key});
   window.joyToward=(lv,kind)=>{const t=WorldWalk.transits(s,lv).find(t=>t.kind===kind);if(!t){jx=jz=0;return false;}const m=art.cameraMovement||((x,z)=>[.786*x+.618*z,-.618*x+.786*z]),[ax,az]=m(1,0),[bx,bz]=m(0,1),wx=t.end[0]-t.start[0],wz=t.end[2]-t.start[2],det=ax*bz-bx*az,x=(wx*bz-bx*wz)/det,y=(ax*wz-wx*az)/det,n=Math.hypot(x,y)||1;jx=x/n;jz=y/n;return true;};window.joyStop=()=>{jx=jz=0;};window.onBridge=()=>!!s.wbridge;
   window.goNear=(lv,kind)=>{const t=WorldWalk.transits(s,lv).find(t=>t.kind===kind&&(kind!=='ladder'||t.up));[s.x,,s.z]=t.start;s.x+=.1;};
   window.martaGround=()=>{const m=s.d2.marta;Object.assign(m,{level:0,x:3,y:0,z:2,link:null,wlink:null,wplan:null});s.inv.prkna=Math.max(s.inv.prkna||0,20);s.stage2='d'+s.day+'day';s.d2.clock=0;s.d2.deck2=true;s.d2.martaBedMoved=true;s.d2.job=null;s.d2.queue=[];return C.assign(s,'make:chair')||JSON.stringify({stage:s.stage2,day:s.day,deck2:s.d2.deck2,here:s.d2.marta.here});};
   window.dbg=()=>art.worldDebug();window.mdbg=()=>{const m=s.d2.marta;return {lv:m.level,x:+m.x.toFixed(2),y:+m.y.toFixed(2),z:+m.z.toFixed(2),wl:!!m.wlink,chore:m.chore,meal:!!m.meal,lnd:m.ladderLanding,key:m.wplanKey,plan:m.wplan&&m.wplan.length,pose:m.pose,q:s.d2.queue,job:s.d2.job&&s.d2.job.key,proj:C.martaProject(s),here:m.here,act:C.active?.(s)};};window.plat=id=>{const v=Platforms.get(s,id);return {rect:v.rect,y:v.y,trunk:[v.supports[0].x,v.supports[0].z,v.supports[0].r]};};
   window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','3');url.searchParams.set('rychle','1');url.searchParams.set('svet','novy');await p.goto(url.href);
  await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});await p.evaluate(()=>walkSetup());await p.waitForTimeout(300);
  // 1) žebřík ze země na dílnu
  await act(/^Vylézt: Dílna$/);await level(1);let a=await st();const dil=await p.evaluate(()=>plat('pl1'));
  assert.ok(Math.abs(a.y-dil.y)<1e-6,'stojí na palubě dílny');await shot('dilna');
  // 2) chůze: okraj ani kmen nepustí
  await p.keyboard.down('KeyW');await p.waitForTimeout(2500);await p.keyboard.up('KeyW');a=await st();
  assert.ok(a.x>=dil.rect[0]+.07&&a.x<=dil.rect[2]-.07&&a.z>=dil.rect[1]+.07&&a.z<=dil.rect[3]-.07,'zůstává na palubě');
  assert.ok(Math.hypot(a.x-dil.trunk[0],a.z-dil.trunk[1])>dil.trunk[2]+.1,'neprojde kmenem');assert.equal(a.level,1);
  // 3) lávka na lesní plošinu a zpět
  await p.evaluate(()=>goNear(1,'bridge'));await p.waitForTimeout(300);
  assert.equal(await p.getByRole('button',{name:/^Přejít lávku/}).count(),0,'lávka nemá tlačítko, jde se po ní');
  assert.ok(await p.evaluate(()=>joyToward(1,'bridge')));let seen=false;for(let i=0;i<60&&(await st()).level!==2;i++){seen=seen||await p.evaluate(()=>onBridge());await p.waitForTimeout(100);}
  await p.evaluate(()=>joyStop());assert.ok(seen,'hráč šel po lávce');await level(2);await shot('lesni');
  assert.ok(await p.evaluate(()=>joyToward(2,'bridge')));await level(1);await p.evaluate(()=>joyStop());
  // 4) průlez nahoru; dílna pod hráčem se nezprůhlední, horní patro se zprůhlední, když je hráč pod ním
  let d=await p.evaluate(()=>dbg());assert.ok(d.faded.includes('pl3'),'patro nad hráčem je průhledné: '+JSON.stringify(d.faded));
  await p.evaluate(()=>goNear(1,'ladder'));await act(/^Vylézt: Nad dílnou$/);await level(3);
  d=await p.evaluate(()=>dbg());assert.deepEqual(d.faded,[]);await shot('nahore');
  await act(/^Slézt: Dílna$/);await level(1);
  // 5) Marta jde ze země k zakázce u kozlíku (v dílně) přes žebřík
  assert.equal(await p.evaluate(()=>martaGround()),true,'zakázka přidělena');
  if(process.env.MDBG)for(let i=0;i<24;i++){console.log(JSON.stringify(await p.evaluate(()=>mdbg())));await p.waitForTimeout(500);}
  let viaLadder=false;for(let i=0;i<80&&!viaLadder;i++){viaLadder=(await st()).marta.wlink;await p.waitForTimeout(250);}
  assert.ok(viaLadder,'Marta leze po žebříku nového světa');
  await p.waitForFunction(()=>{const m=walkState().marta;return m.level===1&&!m.wlink;},null,{timeout:40000}).catch(async e=>{throw Error('Marta nevylezla: '+JSON.stringify(await st()));});
  a=await st();assert.ok(Math.abs(a.marta.y-dil.y)<.05,'Marta stojí na palubě');
  assert.deepEqual(errors,[]);
  console.log('PASS pohyb v novém světě: žebřík, chůze po palubě, lávka, průlez, zprůhlednění patra nad hráčem, Marta po žebříku');
 }catch(e){await shot('error');console.error(await st().catch(()=>null),errors.slice(0,4));throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
