// Desktop: dílna se střechou a nad ní menší plošina – plachta dílny zůstane jen nad částí, nad kterou patro není; designér to řekne.
// node world-roof-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/roof-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.stack);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.roofSetup=()=>{
    Object.assign(s.inv,{prkna:60,klady:20,hrebiky:20,plachty:3});const h=Platforms.all(s)[0].id;s.d2.cover=true;s.d2.tarp=true;
    if(!Platforms.get(s,h).roof){const r0=Platforms.buildRoof(s,h);if(!r0.ok)throw Error('střecha: '+r0.reason);}
    const before=Platforms.get(s,h).roofParts.length;
    const u=Platforms.found(s,{name:'Nahoře',tree:'main',y:5,mode:'corner',side:1,w:2.5,d:2.5,link:{from:h,kind:'ladder'},built:true,free:true});if(!u.ok)throw Error(u.reason);
    const v=Platforms.get(s,h),up=Platforms.get(s,u.id);s.level=v.n;s.y=v.y;const a=v.access[0].cell;s.x=v.rect[0]+(a[0]+.5)*.5;s.z=v.rect[1]+(a[1]+.5)*.5;
    return {before,parts:v.roofParts,overhead:v.overhead,up:up.rect,id:h};};
   window.roofMeshes=id=>(art.worldDebug().parts.find(q=>q.id===id)||{}).roofBoxes||[];
   window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','3');url.searchParams.set('rychle','1');await p.goto(url.href);
  await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  const r=await p.evaluate(()=>roofSetup());assert.equal(r.before,1);assert.equal(r.overhead,'part');assert.ok(r.parts.length>=1&&r.parts.length<=2,JSON.stringify(r.parts));
  await p.waitForTimeout(800);await shot('dilna');
  const ms=await p.evaluate(id=>roofMeshes(id),r.id);
  assert.ok(ms.length>0,'plachta se kreslí');{assert.equal(ms.length,r.parts.length,'tolik plachet, kolik kusů: '+JSON.stringify(ms));
   const [ul,ub,ur,uf]=r.up;for(const [l,b,rr,f] of ms)assert.ok(!(l<ur-.15&&rr>ul+.15&&b<uf-.15&&f>ub+.15),'plachta nezasahuje pod patro: '+JSON.stringify({m:[l,b,rr,f],up:r.up}));}
  await p.getByRole('button',{name:'Navrhnout plošinu',exact:true}).click({timeout:6000});await p.waitForTimeout(800);
  assert.match(await p.locator('.designer-roof-state').innerText(),/kryje část, nad kterou není patro/);await shot('designer');
  assert.deepEqual(errors,[]);console.log('PASS střecha jen mimo patro nad plošinou ('+r.parts.length+' kusy plachty, '+ms.length+' modely)');
 }catch(e){console.error('CHYBA',e.message);await shot('error');process.exitCode=1;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
