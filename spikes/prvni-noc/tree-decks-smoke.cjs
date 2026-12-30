// Skutečná hra (Chromium, myš + emulovaný dotyk): plošina na stromě nad mou plošinou – panel (strom, patro, kudy prochází kmen,
// rozměr), náhled ve scéně, stavba, výstup průlezem, chůze po plošině kolem kmene, sestup, rozebrání.
// node tree-decks-smoke.cjs [url]   (PW, CHROME jako u ostatních smoků; SHOTS = existující složka na snímky; DESKTOP_ONLY=1)
// FIXTURE: start ?den=5, stav s.d2 doplněn o Martinu a mou plošinu (deck2, playerDeck) a materiál; hráč přenesen na mou plošinu.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const url=new URL(process.argv[2]||'http://127.0.0.1:18743/spikes/prvni-noc/');url.searchParams.set('den','5');url.searchParams.set('rychle','1');
  await p.goto(url.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
  const read=()=>p.evaluate(()=>secondDay()),td=()=>p.evaluate(()=>korunariTreeDeck()),wait=(fn,arg,timeout=15000)=>p.waitForFunction(fn,arg,{timeout});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const action=async name=>{try{await tap(btn(name));}catch(e){const s=await p.evaluate(()=>({lvl:secondDay().level,buttons:[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden).map(b=>b.textContent)}));throw new Error(`Akce ${name} chybí: ${JSON.stringify(s)}`,{cause:e});}};
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/tree-decks-${k}-${tag}.png`}):null;
  const c=await p.context().newCDPSession(p),ox=mobile?195:640,oy=mobile?442:450;
  async function walk(gx,gz,r=.2){for(let leg=0;leg<4;leg++){const {x,z}=await read(),dx=gx-x,dz=gz-z,n=Math.hypot(dx,dz);if(n<r)return;
   const mvx=dx/n,mvz=dz/n;
   const mx=ox+Math.round(52*(.786*mvx-.618*mvz)),my=oy+Math.round(52*(.618*mvx+.786*mvz));
   if(mobile){await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:ox,y:oy}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:mx,y:my}]});}else{await p.mouse.move(ox,oy);await p.mouse.down();await p.mouse.move(mx,my);}
   try{await wait(([x,z,r])=>Math.hypot(x-secondDay().x,z-secondDay().z)<r,[gx,gz,r],4000);return;}catch{}finally{if(mobile)await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await p.mouse.up();}}
   throw new Error(`Nedošel jsem na ${gx},${gz}: ${JSON.stringify(await read().then(s=>[s.x,s.z,s.level]))}`);}
  // ---- FIXTURE ----
  await p.evaluate(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{deck2:true,playerDeck:true,beds:true,freePlatforms:false});d.clock=0;s.sytost=100;d.job=null;d.talking=false;d.marta.here=false;
   Object.assign(s.inv,{prkna:30,klady:10,hrebiky:10});Object.assign(s,{level:4,x:-1.8,y:6.35,z:-3.3,climbing:0,down:0,upperClimb:null});});
  await action('Založit plošinu na stromě');
  await wait(()=>korunariTreeDeck().open&&!document.getElementById('treedeck').hidden);
  let t=await td();assert.equal(t.q.tree,'main','nejbližší strom je hlavní smrk');assert.equal(t.q.y,8.6,'patro nad mou plošinou');
  assert.equal(await p.locator('#treedeck [data-ta="build"]').count(),0);
  await tap(p.locator('#treedeck [data-ta="rope"]'));
  await wait(()=>__t.art().treeDeckDebug().parts===3);
  // režimy: roh → náhled se změní; zpět uprostřed; rozměr 3 × 3
  await tap(p.locator('#treedeck button[data-mode="corner"]'));await wait(()=>korunariTreeDeck().q.mode==='corner');
  assert.equal(await p.locator('#treedeck button[data-mode="corner"]').getAttribute('aria-pressed'),'true');
  await tap(p.locator('#treedeck button[data-mode="center"]'));
  for(const k of ['w','d'])while((await td()).q[k]<3)await tap(p.locator(`#treedeck button[data-ta="${k}+"]`));
  t=await td();assert.deepEqual([t.q.mode,t.q.w,t.q.d],['center',3,3]);assert.ok(t.preview.ok,t.preview.reason);assert.equal(t.preview.hatch,true);
  assert.match(await p.locator('#treedeck .floors-info').textContent(),/uprostřed, 3 × 3 m ve výšce 8,60 m.*průlezem z plošiny „Moje plošina“/);
  const pvParts=await p.evaluate(()=>__t.art().treeDeckDebug().preview);assert.ok(pvParts>10,'náhled ve scéně: '+pvParts);
  await shot('panel');
  const inv0=(await read()).inv;
  await tap(p.locator('#treedeck [data-ta="plan"]'));assert.equal((await read()).d2.treeDecks,undefined);assert.deepEqual((await read()).inv,inv0);
  await p.keyboard.press('Escape');await action('Založit plošinu na stromě');
  assert.match(await p.locator('#treedeck').innerText(),/3 \/ 3/);
  await tap(p.locator('#treedeck button[data-ta="build"]'));await wait(()=>korunariTreeDeck().decks.length===1);
  t=await td();const deck=t.decks[0];assert.equal(deck.level,13);assert.match(await p.locator('#treedeck .floors-msg').textContent(),/Plošina stojí/);
  const inv1=(await read()).inv;assert.equal(inv0.prkna-inv1.prkna,deck.cost.prkna);assert.equal(inv0.klady-inv1.klady,deck.cost.klady);
  await tap(p.locator('#treedeck button[data-ta="done"]'));await wait(()=>!korunariTreeDeck().open);
  assert.ok((await p.evaluate(()=>__t.art().treeDeckDebug())).parts>20,'plošina je ve scéně');
  // ---- výstup průlezem, chůze kolem kmene, sestup ----
  const [foot,top]=deck.ladder;await walk(foot[0],foot[2]);
  await action('Vylézt průlezem na plošinu na stromě');await wait(()=>secondDay().level===13&&!korunariTreeDeck().open,null,20000);
  let r=await read();assert.ok(Math.abs(r.y-8.6)<.05,'stojí nahoře '+r.y);
  const [l,b,rr,f]=deck.rect,tree={x:-2.73,z:-2.57};
  // projít na protější roh plošiny (cesta kolem kmene) a zůstat na palubě
  const goal=[top[0]<tree.x?rr-.3:l+.3,top[2]<tree.z?f-.3:b+.3];await walk(goal[0],goal[1],.35);
  r=await read();assert.equal(r.level,13);assert.ok(r.x>=l&&r.x<=rr&&r.z>=b&&r.z<=f,'na palubě');assert.ok(Math.abs(r.y-8.6)<.05);
  assert.ok(Math.hypot(r.x-tree.x,r.z-tree.z)>.6,'mimo kmen');await shot('nahore');
  await walk(top[0],top[2]);await action('Slézt z plošiny na stromě');await wait(()=>secondDay().level===4,null,20000);
  // ---- rozebrání přes panel ----
  await action('Založit plošinu na stromě');await wait(()=>korunariTreeDeck().open);
  await tap(p.locator('#treedeck button[data-ta="rm"]'));await wait(()=>korunariTreeDeck().decks.length===0);
  const inv2=(await read()).inv;assert.equal(inv2.prkna-inv1.prkna,Math.floor(deck.cost.prkna/2));assert.equal(inv2.klady-inv1.klady,deck.cost.klady);
  await p.keyboard.press('Escape');await wait(()=>!korunariTreeDeck().open);
  assert.deepEqual(errors,[],'chyby v konzoli');console.log(`PASS ${tag}: panel (strom, patro, roh/střed, rozměr), náhled, stavba, průlez, chůze kolem kmene, sestup, rozebrání`);
  await p.close();}
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
