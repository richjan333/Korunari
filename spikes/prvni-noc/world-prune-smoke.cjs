// Desktop: po postavení plošiny se uřežou větve v jejím prostoru (deska + výška postavy a pohled kamery na ni); hráč dostane s šancí kládu.
// node world-prune-smoke.cjs <url hry>
const assert=require('node:assert/strict'),{chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
 const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/prune-${k}.png`}):null;
 p.on('pageerror',e=>{errors.push(e.message);if(errors.length<3)console.error(e.stack);});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url());});
 try{
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=',`window.pd=()=>art.pruneDebug();window.pleft=id=>art.pruneLeft(id);
   window.planNew=()=>{s.inv.prkna=60;s.inv.klady=20;s.inv.hrebiky=20;const h=Platforms.all(s)[0].id;
    const r=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:h,kind:'bridge'}});if(!r.ok)throw Error(r.reason);
    window.NEW=r.id;const v=Platforms.get(s,r.id);s.level=1;s.y=Platforms.all(s)[0].y;return v.rect;};
   window.buildNew=()=>{const k=s.inv.klady,c=Platforms.get(s,NEW).cost.klady|0,R=Math.random;Math.random=()=>0;const r=Platforms.build(s,NEW);Math.random=R;return {ok:r.ok,bonus:r.bonus,diff:s.inv.klady-(k-c)};};
   window.secondDay=`)});});
  const url=new URL(process.argv[2]);url.searchParams.set('den','3');url.searchParams.set('rychle','1');await p.goto(url.href);
  await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  const rect=await p.evaluate(()=>planNew());await p.waitForTimeout(500);const before=await p.evaluate(()=>pd());
  await shot('pred');
  const b=await p.evaluate(()=>buildNew());assert.ok(b.ok);assert.deepEqual(b.bonus,{klady:1});assert.equal(b.diff,1,'kláda z větví v batohu');
  await p.waitForTimeout(600);const after=await p.evaluate(()=>pd());await shot('po');
  assert.notEqual(after.sig,before.sig,'ořez se přepočítal');assert.ok(after.tris+after.boughs>before.tris+before.boughs,'uřezalo se víc větví: '+JSON.stringify({before,after}));
  // uvnitř plošiny (deska až 2,6 m nad ní) nezůstane žádný vrchol jehličí
  const left=await p.evaluate(()=>pleft(NEW));assert.equal(left,0,'žádná větev uvnitř plošiny');
  assert.deepEqual(errors,[]);console.log('PASS ořez větví při stavbě plošiny ('+JSON.stringify(after)+'), kláda z větví');
 }catch(e){console.error('CHYBA',e.message);await shot('error');process.exitCode=1;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
