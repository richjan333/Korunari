// Regály v reálné hře: původní regály (dílna, Marta) i vyrobený regál jdou přesouvat v designéru, obsah na policích odpovídá
// skutečným zásobám a po přesunu zůstává obsah i akce (otevřít, vzít). Chromium, myš + emulovaný dotyk.
// node shelves-smoke.cjs [url]   (PW, CHROME, CHROME_ARGS, SHOTS, DESKTOP_ONLY)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
const near=(a,b,e=1e-6)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<e);
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art,sites:()=>sites};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  const wait=(fn,arg,timeout=8000)=>p.waitForFunction(fn,arg,{timeout}),st=(fn,a)=>p.evaluate(fn,a),btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const action=async name=>{try{await tap(btn(name));}catch(e){throw new Error(`Akce ${name} chybí: ${JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)))}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/shelves-${k}-${tag}.png`}):null;
  const teleport=(level,x,y,z)=>p.evaluate(([l,x,y,z])=>{const s=__t.s();s.d2.shelfOpen=null;s.d2.clock=0;s.sytost=100;Object.assign(s,{level:l,x,y,z,climbing:0,down:0,upperClimb:null});},[level,x,y,z]);
  const dbg=()=>st(()=>__t.art().shelfDebug());
  // ---- zásoby v regálech a vyrobený regál na hráčově plošině ----
  await st(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{playerDeck:true,deck2:true,martaBedMoved:true,shelf1:true,shelf2:true});d.marta.level=2;Object.assign(d.marta,{x:-4.9,y:4.55,z:-2.2});
   d.furnishing.stock.shelf=1;Campaign.applyFurniture(s,{op:'place',type:'shelf',deck:'player',col:1,row:0,rot:0});
   s.inv.konzervy=0;d.store={shelf1:{konzervy:4,brambory:7,osivo:3,hrebiky:12},shelf2:{konzervy:2},f1:{brambory:2,hrebiky:1}};});
  await p.waitForTimeout(800);
  let d0=await dbg();
  assert.deepEqual(d0.shelf1.vis,{cans:4,crates:3,seeds:2,nails:2,planks:0,logs:0},'dílenský regál ukazuje své zásoby');
  assert.deepEqual(d0.shelf2.vis,{cans:2,crates:0,seeds:0,nails:0,planks:0,logs:0},'regál u Marty ukazuje své zásoby');
  assert.deepEqual(d0.f1.vis,{cans:0,crates:1,seeds:0,nails:1,planks:0,logs:0},'vyrobený regál ukazuje své zásoby');
  const proj=(y,x,z)=>p.evaluate(([y,x,z])=>korunariProject([x,y,z]),[y,x,z]);
  const clickAt=async(y,x,z)=>{const [px,py]=await proj(y,x,z);if(mobile)await p.touchscreen.tap(px,py);else await p.mouse.click(px,py);await p.waitForTimeout(250);};
  const info=()=>p.locator('#designer .designer-info').innerText(),msg=()=>p.locator('#designer .designer-msg').innerText();
  const openDesigner=async()=>{await action('Navrhnout plošinu');await wait(()=>korunariDesigner().open&&document.body.classList.contains('designer-open'));await p.waitForTimeout(1700);};
  const closeDesigner=async()=>{await tap(p.locator('#designer [data-a=done]'));await wait(()=>!korunariDesigner().open);await p.waitForTimeout(1200);};
  const firstValid=(id,rot,deck)=>st(([id,rot,deck])=>{const [l,b,r,f]=BaseLayout.decks[deck].rect;for(let x=l;x<=r;x+=.25)for(let z=b;z<=f;z+=.25){const X=Math.round(x*4)/4,Z=Math.round(z*4)/4;if(Campaign.checkFurniture(__t.s(),{op:'move',id:'fix:'+id,x:X,z:Z,rot}).ok)return [X,Z];}return null;},[id,rot,deck]);
  // ---- původní regál dílny: vybrat, otočit, přesunout ----
  await teleport(1,-2.2,2.96,-.5);await p.waitForTimeout(1200);await openDesigner();
  await clickAt(2.96,-.65,-2.62);assert.match(await info(),/Regál/);assert.ok(await p.locator('#designer [data-a=rotate]').isEnabled(),'regál jde otočit');
  const t1=await firstValid('shelf1',1,'workshop');assert.ok(t1,'dílna má místo pro otočený regál');
  await tap(p.locator('#designer [data-a=rotate]'));await clickAt(2.96,...t1);assert.match(await msg(),/Tady to jde/,await msg());await tap(p.locator('#designer [data-a=place]'));
  await wait(([x,z])=>{const f=__t.s().d2.fixtures.shelf1;return f&&f.rot===1&&Math.abs(f.at[0]-x)<1e-6&&Math.abs(f.at[1]-z)<1e-6;},t1,5000);await shot('dilna');
  await closeDesigner();await p.waitForTimeout(500);
  d0=await dbg();assert.ok(near(d0.shelf1.pos,t1)&&d0.shelf1.rot===1,'regál ve scéně stojí na novém místě a je otočený '+JSON.stringify(d0.shelf1));assert.deepEqual(d0.shelf1.vis,{cans:4,crates:3,seeds:2,nails:2,planks:0,logs:0},'obsah po přesunu zůstal');
  await teleport(1,t1[0],2.96,t1[1]);await p.waitForTimeout(500);await action(/^Otevřít regál v dílně/);await wait(()=>__t.s().d2.shelfOpen==='shelf1');
  await action('Vzít: Konzervy (4)');await wait(()=>__t.s().inv.konzervy>=1,null,4000);
  const left=await st(()=>__t.s().d2.store.shelf1.konzervy);const taken=await st(()=>__t.s().inv.konzervy);assert.equal(left+taken,4,'konzervy se přesunuly do batohu a zůstatek v regálu sedí');
  await p.waitForTimeout(500);assert.equal((await dbg()).shelf1.vis.cans,left,'police ukazuje zbývající konzervy');await action('Zavřít regál');
  // ---- původní regál u Marty ----
  await st(()=>{const s=__t.s();s.inv.konzervy=0;});await teleport(2,-4.6,4.55,-2.6);await p.waitForTimeout(800);await openDesigner();
  await clickAt(4.55,-4.4,-2.75);assert.match(await info(),/Regál u Marty/);
  const t2=await firstValid('shelf2',1,'marta');assert.ok(t2,'Martina plošina má místo pro otočený regál');
  await tap(p.locator('#designer [data-a=rotate]'));await clickAt(4.55,...t2);assert.match(await msg(),/Tady to jde/,await msg());await tap(p.locator('#designer [data-a=place]'));
  await wait(([x,z])=>{const f=__t.s().d2.fixtures.shelf2;return f&&f.rot===1&&Math.abs(f.at[0]-x)<1e-6&&Math.abs(f.at[1]-z)<1e-6;},t2,5000);await shot('marta');
  await closeDesigner();await p.waitForTimeout(500);
  d0=await dbg();assert.ok(near(d0.shelf2.pos,t2)&&d0.shelf2.rot===1,'Martin regál stojí na novém místě '+JSON.stringify(d0.shelf2));assert.deepEqual(d0.shelf2.vis,{cans:2,crates:0,seeds:0,nails:0,planks:0,logs:0});
  await teleport(2,t2[0],4.55,t2[1]);await p.waitForTimeout(500);await action(/^Otevřít regál u Marty/);await wait(()=>__t.s().d2.shelfOpen==='shelf2');await action('Vzít: Konzervy (2)');await wait(()=>__t.s().inv.konzervy===2);
  await p.waitForTimeout(500);assert.equal((await dbg()).shelf2.vis.cans,0,'prázdný regál nemá na polici nic');await action('Zavřít regál');
  // ---- vyrobený regál: přesun v designéru, obsah i akce zůstanou ----
  await teleport(4,-1.9,6.35,-3.3);await p.waitForTimeout(1200);await openDesigner();
  const L=await st(()=>Campaign.furnitureView(__t.s(),'player').find(v=>v.id==='f1'));
  const cellPt=(c,r)=>st(([c,r])=>{const [l,b]=BaseLayout.decks.player.rect,k=BaseLayout.cellSize;return [l+(c+.5)*k,b+(r+.5)*k];},[c,r]);
  await clickAt(6.35,L.x,L.z);assert.match(await info(),/Položeno: Regál/);
  const to=await st(()=>{const s=__t.s(),f=s.d2.furnishing.items[0];for(let c=0;c<5;c++)for(let r=0;r<5;r++)if((c!==f.col||r!==f.row)&&Campaign.checkFurniture(s,{op:'move',id:f.id,col:c,row:r,rot:0}).ok)return [c,r];return null;});assert.ok(to);
  await clickAt(6.35,...await cellPt(...to));await tap(p.locator('#designer [data-a=place]'));await wait(([c,r])=>{const f=__t.s().d2.furnishing.items[0];return f.col===c&&f.row===r;},to,5000);await shot('vyrobeny');
  await closeDesigner();await p.waitForTimeout(500);
  d0=await dbg();assert.deepEqual(d0.f1.vis,{cans:0,crates:1,seeds:0,nails:1,planks:0,logs:0},'vyrobený regál drží obsah');
  const nf=await st(()=>Campaign.furnitureView(__t.s(),'player').find(v=>v.id==='f1'));assert.ok(near(d0.f1.pos,[nf.x,nf.z]),'model stojí tam, kam se přesunul');
  await teleport(4,nf.site[0],6.35,nf.site[2]);await p.waitForTimeout(500);await action(/^Otevřít regál/);await wait(()=>__t.s().d2.shelfOpen==='f1');await action('Zavřít regál');
  assert.deepEqual(errors,[],errors.join(' | '));
  console.log(`PASS ${tag}: obsah regálů odpovídá zásobám, přesun dílenského / Martina / vyrobeného regálu, otevření a výběr po přesunu`);await p.close();
 }}finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exit(1);});
