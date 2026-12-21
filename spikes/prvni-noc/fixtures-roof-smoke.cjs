// Skutečná hra (Chromium, myš + emulovaný dotyk): čitelný žebřík z Martiny plošiny na hráčovu, přesun ohniště/kozlíku/regálu
// v designéru dílny, plátěná střecha v designéru (Marta ano, pěstební ne), uložení a načtení hry.
// node fixtures-roof-smoke.cjs [url]   (PW, CHROME, CHROME_ARGS jako u ostatních smoků; SHOTS = existující složka na snímky; DESKTOP_ONLY=1)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
const BASE_POSTS={marta:3}; // rozšířená Martina plošina: rohy u žebříků zůstávají volné
const near=(a,b,e=1e-6)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<e);
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  // jediný testovací zásah: přístup ke stavu a scéně (teleport na plošinu, materiál); logika hry se nemění
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art,P:()=>P,sites:()=>sites};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');url.searchParams.set('den','4');url.searchParams.set('rychle','1');
  const boot=async()=>{await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});};
  await boot();
  const read=()=>p.evaluate(()=>secondDay()),wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout});
  const st=fn=>p.evaluate(fn),btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const action=async name=>{try{await tap(btn(name));}catch(e){const s=await p.evaluate(()=>({lvl:secondDay().level,buttons:[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)}));throw new Error(`Akce ${name} chybí: ${JSON.stringify(s)}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/fixtures-roof-${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;
  async function walk(gx,gz,r=.25){for(let leg=0;leg<3;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mx=ox+Math.round(52*(.786*dx-.618*dz)/n),my=oy+Math.round(52*(.618*dx+.786*dz)/n);
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],6000);return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  const teleport=(level,x,y,z)=>p.evaluate(([l,x,y,z])=>{const s=__t.s();s.d2.shelfOpen=null;s.d2.clock=0;s.sytost=100;Object.assign(s,{level:l,x,y,z,climbing:0,down:0,upperClimb:null});},[level,x,y,z]);
  // ---- základna po třetím dni + vlastní plošina; materiál na střechu ----
  await st(()=>{const s=__t.s();Object.assign(s.d2,{playerDeck:true,deck2:true,martaBedMoved:true});Object.assign(s.inv,{klady:6,prkna:8,plachty:1});s.d2.marta.level=2;Object.assign(s.d2.marta,{x:-4.9,y:4.55,z:-2.2});});

  // ===== 1) žebřík z Martiny plošiny je čitelný a přístupný =====
  await teleport(2,-4.6,4.55,-2.6);await p.waitForTimeout(2500);
  const ladderLuma=async()=>{const buf=await p.screenshot();
   return p.evaluate(async b64=>{const bm=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob()),cv=document.createElement('canvas');cv.width=bm.width;cv.height=bm.height;const g=cv.getContext('2d');g.drawImage(bm,0,0);
    const L=BaseLayout.decks.player.ladder,top=[L[1][0],L[1][1]+.95,L[1][2]];
    const v=[.4,.5,.6].map(t=>{const [px,py]=korunariProject([L[0][0]+(top[0]-L[0][0])*t,L[0][1]+(top[1]-L[0][1])*t,L[0][2]]),el=document.elementFromPoint(px,py);if(!el||el.tagName!=='CANVAS')return null; // bod kryje HUD/panel – neměřit
     const d=g.getImageData(Math.round(px)-4,Math.round(py)-4,9,9).data;let l=0;for(let i=0;i<d.length;i+=4)l+=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];return l/81;}).filter(x=>x!==null);
    window.__ladderCovered=3-v.length;return v.length?v.reduce((a,b)=>a+b)/v.length:0;},buf.toString('base64'));};
  const lumaOnMarta=await ladderLuma();await shot('zebrik-marta');
  console.log(tag,'body žebříku zakryté HUD:',await p.evaluate(()=>window.__ladderCovered),'z 3');assert.ok(lumaOnMarta>=80,`žebřík je na Martině plošině vidět skrz překážky (jas ${lumaOnMarta.toFixed(0)} ≥ 80)`);
  // reálný průchod: dojít k patě žebříku, vylézt, slézt zpět
  await walk(-3.58,-3.3,.3);await action('Vylézt na svou plošinu');await wait(()=>secondDay().level===4,null,15000);
  const up=await read();assert.ok(Math.abs(up.y-6.35)<.05&&up.x>-3.3,'po žebříku stojím na hráčově plošině');await shot('zebrik-nahore');
  await action('Slézt na Martinu plošinu');await wait(()=>secondDay().level===2,null,15000);

  // ===== 2) přesun ohniště, kozlíku a regálu v designéru dílny =====
  await st(()=>{const s=__t.s();s.d2.fuel=.1;});
  await teleport(1,-2.2,2.96,-.5);await p.waitForTimeout(1500);
  await action('Navrhnout plošinu');await wait(()=>korunariDesigner().open&&document.body.classList.contains('designer-open'));await p.waitForTimeout(1700);
  const proj=(x,z)=>p.evaluate(([x,z])=>korunariProject([x,2.96,z]),[x,z]);
  const clickAt=async(x,z)=>{const [px,py]=await proj(x,z);if(mobile)await p.touchscreen.tap(px,py);else await p.mouse.click(px,py);await p.waitForTimeout(250);};
  const info=()=>p.locator('#designer .designer-info').innerText(),msg=()=>p.locator('#designer .designer-msg').innerText();
  async function moveFixture(name,from,to,key,expectAt){
   await clickAt(...from);assert.match(await info(),new RegExp(name),`vybral jsem ${name}`);
   assert.equal(await p.locator('#designer [data-a=rotate]').isDisabled(),name!=='Regál','otáčet jde jen regály ('+name+')');assert.ok(await p.locator('#designer [data-a=remove]').isDisabled(),'pevné vybavení se neuklízí');
   await clickAt(...to);assert.match(await msg(),/Tady to jde/,`${name}: náhled povolí cíl (${await msg()})`);
   await tap(p.locator('#designer [data-a=place]'));await wait(([k,at])=>{const f=__t.s().d2.fixtures[k];return f&&Math.abs(f.at[0]-at[0])<1e-6&&Math.abs(f.at[1]-at[1])<1e-6;},[key,expectAt],5000);}
  await shot('designer-dilna');
  // špatný cíl: ohniště na žebřík do patra je odmítnuto s důvodem a nic se nepohne
  await clickAt(-1.5,-2.85);await clickAt(-1.42,-1.1);assert.match(await msg(),/pevné/);assert.ok(await p.locator('#designer [data-a=place]').isDisabled());
  await moveFixture('Ohniště',[-1.5,-2.85],[-2.25,-1.5],'fire',[-2.25,-1.5]);
  await moveFixture('Kozlík',[-.78,-1.95],[-1,-1.75],'saw',[-1,-1.75]);
  await moveFixture('Regál',[-.65,-2.62],[-2.5,-.75],'shelf1',[-2.5,-.75]);await shot('designer-presunuto');
  const moved=await st(()=>{const t=__t,P=t.P();return {fire:[P.fire[0],P.fire[2]],saw:[P.saw[0],P.saw[2]],sawWork:[P.sawWork[0],P.sawWork[2]],shelf:[t.sites().shelf1[0],t.sites().shelf1[2]],make:[Campaign.sites['make:chair'][0],Campaign.sites['make:chair'][2]],
   fireObs:t.art().obstacles.filter(o=>o.r===.36&&o.lv===1).map(o=>[o.x,o.z]),sawObs:t.art().obstacles.filter(o=>o.need==='saw').map(o=>[o.x,o.z])};});
  assert.ok(near(moved.fire,[-2.25,-1.5])&&near(moved.saw,[-1,-1.75])&&near(moved.sawWork,[-1.54,-1.75])&&near(moved.shelf,[-2.5,-.75])&&near(moved.make,[-1,-1.75]),'cíle akcí a pracovní místo Marty následují: '+JSON.stringify(moved));
  assert.ok(moved.fireObs.length===1&&near(moved.fireObs[0],[-2.25,-1.5]),'kolize ohniště se přesunula '+JSON.stringify(moved.fireObs));
  assert.ok(moved.sawObs.length===1&&near(moved.sawObs[0],[-1,-1.75]),'kolize kozlíku se přesunula');
  await tap(p.locator('#designer [data-a=done]'));await wait(()=>!korunariDesigner().open);await p.waitForTimeout(1400);await shot('dilna-po-presunu');
  // přístupové body: u nového ohniště se přikládá, u nového regálu se otevírá sklad, u kozlíku Marta pracuje na novém místě
  await st(()=>{__t.s().inv.klady=3;});await teleport(1,-2.25,2.96,-.85);await p.waitForTimeout(600);await action('Přiložit kládu');await wait(()=>secondDay().d2.fuel>=.99,null,8000);
  await teleport(1,-2.5,2.96,-.35);await p.waitForTimeout(600);await action('Otevřít regál v dílně');await wait(()=>__t.s().d2.shelfOpen==='shelf1',null,5000);await action('Zavřít regál');
  // hráč nemůže vejít do ohniště na novém místě ani do kozlíku (obě kolize platí tam, kde stojí teď)
  for(const [x,z,what] of [[-2.25,-1.5,'ohniště'],[-1,-1.75,'kozlík']]){await teleport(1,x+.9,2.96,z);await walk(x,z,.05).catch(()=>{});const at=await read();assert.ok(Math.hypot(at.x-x,at.z-z)>.4,`${what} je pevné: stojím ${Math.hypot(at.x-x,at.z-z).toFixed(2)} m od středu`);}
  // starý prostor je volný: na místě původního ohniště lze projít
  await teleport(1,-1.5,2.96,-2.4);await walk(-1.5,-2.85,.15);const old=await read();assert.ok(Math.hypot(old.x+1.5,old.z+2.85)<.3,'na původním místě ohniště už se dá stát');

  // ===== 3) střecha v designéru: Marta ano, pěstební ne =====
  await teleport(2,-4.6,4.55,-2.6);await p.waitForTimeout(800);await action('Navrhnout plošinu');await wait(()=>korunariDesigner().open&&document.body.classList.contains('designer-open'));await p.waitForTimeout(1700);
  const roofBtn=p.locator('#designer [data-a=roof]');assert.ok(await roofBtn.isVisible(),'tlačítko střechy');assert.match(await roofBtn.innerText(),/Postavit střechu \(2 klády \+ 2 prkna \+ 1 plachta\)/);
  assert.match(await p.locator('#designer .designer-roof-state').innerText(),/Bez střechy/);await shot('designer-strecha-nahled');
  const inv0=await st(()=>({k:__t.s().inv.klady,p:__t.s().inv.prkna,t:__t.s().inv.plachty}));await tap(roofBtn);
  await wait(()=>__t.s().d2.roofs.marta===true,null,5000);const inv1=await st(()=>({k:__t.s().inv.klady,p:__t.s().inv.prkna,t:__t.s().inv.plachty}));
  assert.deepEqual([inv0.k-inv1.k,inv0.p-inv1.p,inv0.t-inv1.t],[2,2,1],'střecha stála 2 klády, 2 prkna a plachtu');
  assert.ok(await roofBtn.isHidden(),'postavená střecha už se nestaví znovu');assert.match(await p.locator('#designer .designer-roof-state').innerText(),/stojí/);await p.waitForTimeout(900);await shot('designer-strecha-hotova');
  assert.equal(await st(()=>__t.art().obstacles.filter(o=>o.roof==='marta').length),BASE_POSTS.marta,'sloupky střechy jsou překážky');
  await tap(p.locator('#designer [data-a=done]'));await wait(()=>!korunariDesigner().open);await p.waitForTimeout(1400);await shot('strecha-marta');
  // pěstební plošina: střecha nejde, hráč se dozví proč
  await teleport(6,-.38,3.2,-8.45);await p.waitForTimeout(800);await action('Navrhnout plošinu');await wait(()=>korunariDesigner().open&&document.body.classList.contains('designer-open'));await p.waitForTimeout(1500);
  assert.ok(await p.locator('#designer [data-a=roof]').isHidden(),'na pěstební plošině není tlačítko střechy');assert.match(await p.locator('#designer .designer-roof-state').innerText(),/pěstební.*širým nebem/i);await shot('designer-pestebni');
  assert.deepEqual(await st(()=>Campaign.applyFurniture(__t.s(),{op:'roof',deck:'garden'}).ok),false);
  await tap(p.locator('#designer [data-a=done]'));await wait(()=>!korunariDesigner().open);

  // ===== 4) uložení a načtení: přesunuté vybavení i střecha přežijí =====
  await teleport(1,-2.2,2.96,-.5);await p.waitForTimeout(500);
  await st(()=>{document.getElementById('saveGame').click();});assert.match(await p.locator('#saveStatus').innerText(),/uložena/i);
  const before=await st(()=>({f:__t.s().d2.fixtures,r:__t.s().d2.roofs}));await boot();
  await st(()=>{document.getElementById('loadGame').click();});await p.waitForTimeout(800);
  const after=await st(()=>({f:__t.s().d2.fixtures,r:__t.s().d2.roofs,fire:[__t.P().fire[0],__t.P().fire[2]],shelf:[__t.sites().shelf1[0],__t.sites().shelf1[2]]}));
  assert.deepEqual(after.f,before.f);assert.deepEqual(after.r,before.r);assert.ok(near(after.fire,[-2.25,-1.5])&&near(after.shelf,[-2.5,-.75]),'po načtení stojí vybavení na přesunutých místech');
  assert.deepEqual(errors,[],'bez chyb v konzoli: '+errors.join(' | '));
  console.log(`PASS ${tag}: žebřík (jas ${lumaOnMarta.toFixed(0)}), přesun vybavení, střecha Marta/pěstební, save/load`);
  await p.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error('FAIL',e);process.exit(1);});
