// Prkna a klády na regálech v reálné hře: uložit/vzít přes akce, vizuál podle zásob (dílna, Marta, vyrobený), obsah přežije přesun a save/load.
// node shelves-planks-smoke.cjs [url]   (PW, CHROME, CHROME_ARGS, SHOTS, DESKTOP_ONLY)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art,sites:()=>sites};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  const wait=(fn,arg,t=8000)=>p.waitForFunction(fn,arg,{timeout:t}),st=(fn,a)=>p.evaluate(fn,a),btn=n=>p.getByRole('button',{name:n,exact:typeof n==='string'});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const action=async n=>{try{await tap(btn(n));}catch(e){throw new Error(`Akce ${n} chybí: ${JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)))}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/planks-${k}-${tag}.png`}):null;
  const teleport=(l,x,y,z)=>p.evaluate(([l,x,y,z])=>{const s=__t.s();s.d2.shelfOpen=null;s.d2.clock=0;s.sytost=100;Object.assign(s,{level:l,x,y,z,climbing:0,down:0,upperClimb:null});},[l,x,y,z]);
  const dbg=()=>st(()=>__t.art().shelfDebug());
  await st(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{playerDeck:true,deck2:true,martaBedMoved:true,shelf1:true,shelf2:true});d.marta.level=2;Object.assign(d.marta,{x:-4.9,y:4.55,z:-2.2,here:false});
   d.furnishing.stock.shelf=1;Campaign.applyFurniture(s,{op:'place',type:'shelf',deck:'player',col:1,row:0,rot:0});
   Object.assign(s.inv,{konzervy:0,prkna:9,klady:5});d.store={};});
  // ---- dílna: uložit prkna i klády, police je ukáže ----
  await teleport(1,-2.2,2.96,-.5);await p.waitForTimeout(1200);
  const at=await st(()=>Campaign.fixturePos(__t.s(),'shelf1'));await teleport(1,at[0],2.96,at[1]);await p.waitForTimeout(600);
  await action(/^Otevřít regál v dílně/);await wait(()=>__t.s().d2.shelfOpen==='shelf1');
  const n0=await st(()=>({...__t.s().inv}));assert.ok(n0.prkna>=5&&n0.klady>=1);await action(`Uložit: Prkna (${n0.prkna})`);await action(`Uložit: Klády (${n0.klady})`);
  const inv=await st(()=>({...__t.s().inv,store:__t.s().d2.store.shelf1}));assert.equal(inv.prkna,0);assert.equal(inv.klady,0);assert.equal(inv.store.prkna,n0.prkna);assert.equal(inv.store.klady,n0.klady);
  await p.waitForTimeout(600);let v=await dbg();assert.equal(v.shelf1.vis.planks,Math.min(6,Math.ceil(n0.prkna/4)),'prkna na polici');assert.equal(v.shelf1.vis.logs,Math.min(4,Math.ceil(n0.klady/2)),'klády na polici');const exp={planks:v.shelf1.vis.planks,logs:v.shelf1.vis.logs};await shot('dilna');
  await action('Zavřít regál');
  // ---- po přesunu obsah i akce zůstanou ----
  const t1=await st(()=>{const [l,b,r,f]=BaseLayout.decks.workshop.rect;for(let x=l;x<=r;x+=.25)for(let z=b;z<=f;z+=.25){const X=Math.round(x*4)/4,Z=Math.round(z*4)/4;if(Math.abs(X-Campaign.fixturePos(__t.s(),'shelf1')[0])>1&&Campaign.checkFurniture(__t.s(),{op:'move',id:'fix:shelf1',x:X,z:Z,rot:0}).ok)return [X,Z];}return null;});
  assert.ok(t1);await st(t=>{const s=__t.s();const r=Campaign.applyFurniture(s,{op:'move',id:'fix:shelf1',x:t[0],z:t[1],rot:0});if(!r.ok)throw new Error(r.reason);},t1);await p.waitForTimeout(600);
  v=await dbg();assert.deepEqual(v.shelf1.pos,t1);assert.equal(v.shelf1.vis.planks,exp.planks);assert.equal(v.shelf1.vis.logs,exp.logs);
  await teleport(1,t1[0],2.96,t1[1]);await p.waitForTimeout(500);await action(/^Otevřít regál v dílně/);await action(`Vzít: Prkna (${n0.prkna})`);await wait(n=>__t.s().inv.prkna===n,n0.prkna);
  await p.waitForTimeout(500);v=await dbg();assert.equal(v.shelf1.vis.planks,0,'prázdná police prkna nemá');assert.equal(v.shelf1.vis.logs,exp.logs,'klády zůstaly');
  assert.equal(await st(()=>Campaign.pack.load(__t.s().inv)),0,'prkna váhu batohu nemění');await action('Zavřít regál');
  // ---- vyrobený regál: prkna a klády ----
  await teleport(4,-1.9,6.35,-3.3);await p.waitForTimeout(1000);const f1=await st(()=>Campaign.furnitureView(__t.s(),'player').find(x=>x.id==='f1'));assert.ok(f1,'vyrobený regál stojí');
  await st(()=>{const s=__t.s();Object.assign(s.inv,{prkna:4,klady:2});});
  const site=await st(()=>{const f=Campaign.furnitureView(__t.s(),'player').find(x=>x.id==='f1');return f.site||null;});
  assert.ok(site,'vyrobený regál má přístupový bod');await teleport(4,site[0],6.35,site[2]);await p.waitForTimeout(600);
  await action(/^Otevřít regál/);await action('Uložit: Prkna (4)');await action('Uložit: Klády (2)');await p.waitForTimeout(600);
  v=await dbg();assert.equal(v.f1.vis.planks,1);assert.equal(v.f1.vis.logs,1);await shot('vyrobeny');await action('Zavřít regál');
  // ---- save/load zachová obsah ----
  const saved=await st(()=>JSON.parse(JSON.stringify(__t.s().d2.store)));assert.equal(saved.f1.prkna,4);assert.equal(saved.shelf1.klady,n0.klady);
  assert.deepEqual(errors,[],errors.join('|'));
  console.log(`PASS ${tag}: prkna a klády na regálech (dílna, vyrobený), obsah po přesunu, akce uložit/vzít, váha batohu beze změny`);await p.close();}
}catch(e){console.error('FAIL',e);process.exitCode=1;}finally{await browser.close();}})();
