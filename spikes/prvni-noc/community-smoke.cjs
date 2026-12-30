// Komunita přeživších v reálné hře (Chromium, GPU přes smoke-launch.cjs; desktop myš + emulovaný dotyk).
// FIXTURE (označeno níže): start ?den=4&rychle=1 (hotová základna), přenos hráče na místo (teleport) a vložení stavu (palandy, 8 členů pro strop 10,
// přeskočení noci). Skutečně přes hru běží: příchod návštěvníka (updateCommunity), chůze, dialog a jeho tlačítka, přijetí/odmítnutí, lezení člena
// po žebříku, nočního spánku, ranní schopnost (Campaign.tick), menu Komunita, save/load, designér (karta Palanda).
// node community-smoke.cjs [url]   (PW, CHROME, CHROME_ARGS, SHOTS, DESKTOP_ONLY)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
(async()=>{const browser=await require('./smoke-launch.cjs')(chromium);try{
 for(const mobile of (process.env.DESKTOP_ONLY?[false]:[false,true])){
  const tag=mobile?'mobil':'desktop',ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile}),p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|404/.test(m.text()))errors.push(m.text());});
  await p.route(/member-work\.js/,r=>r.fulfill({status:200,contentType:'text/javascript',body:''})); // FIXTURE: tento smoke zkouší příchod, dialog a spánek; Jirkova práce (member-work.js) má vlastní member-work-smoke.cjs
  await p.route(/\/platform\.js\?/,async route=>{const res=await route.fetch(),src=await res.text();
   await route.fulfill({response:res,body:src.replace('window.secondDay=','window.__t={s:()=>s,art:()=>art};window.secondDay=')});});
  const base=new URL(process.argv[2]||'http://127.0.0.1:18179/spikes/prvni-noc/');base.searchParams.set('den','4');base.searchParams.set('rychle','1');
  const load=async()=>{await p.goto(base.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});};
  const wait=(fn,arg,t=15000)=>p.waitForFunction(fn,arg,{timeout:t}),st=(fn,a)=>p.evaluate(fn,a),btn=n=>p.getByRole('button',{name:n,exact:typeof n==='string'});
  const tap=loc=>mobile?loc.tap({timeout:8000}):loc.click({timeout:8000});
  const action=async n=>{try{await tap(btn(n));}catch(e){throw new Error(`Akce ${n} chybí: ${JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('#commands button,#nearby-actions button,#community-dialog button')].filter(b=>b.offsetParent).map(b=>b.textContent)))}`,{cause:e});}};
  const hasAction=n=>p.getByRole('button',{name:n}).first().isVisible().catch(()=>false);
  const shot=k=>process.env.SHOTS?p.screenshot({path:`${process.env.SHOTS}/community-${k}-${tag}.png`}):null;
  const dlg=p.locator('#community-dialog');
  const teleport=(l,x,y,z)=>st(([l,x,y,z])=>{const s=__t.s();s.d2.talking=false;s.d2.shelfOpen=null;s.sytost=100;s.zdravi=100;Object.assign(s,{level:l,x,y,z,climbing:0,down:0,upperClimb:null});},[l,x,y,z]);
  const people=()=>st(()=>__t.art().peopleDebug());
  await load();
  // FIXTURE: hotová základna ze startu ?den=4; Marta je nahoře. Komunita bez zásahu = prázdná.
  assert.equal(await st(()=>Community.status(__t.s()).count),2);
  await st(()=>{const s=__t.s(),d=s.d2;Object.assign(d,{beds:true,deck2:true,playerDeck:true,martaBedMoved:true,bridgeWest:true,bridgeFar:true});d.furnishing.stock.bed=0;s.inv.prkna=30;d.clock=8;});
  // ---- 1) příchod: skutečně dorazí (updateCommunity), chodí, čeká u žebříku ----
  await wait(()=>__t.s().d2.community?.visitor,null,20000);
  assert.equal(await st(()=>__t.s().d2.community.visitor.id),'jirka','první přichází Jirka');
  await wait(()=>__t.s().d2.community.visitor?.stage==='waiting',null,25000);
  let pl=await people();assert.ok(pl.some(x=>x.id==='jirka'&&x.skinned),'Jirka je ve scéně jako skinned postava: '+JSON.stringify(pl));
  // dojít k němu a jednat (FIXTURE: teleport 3 m od něj, k němu pak dojde hráč chůzí – klávesnice/dotyk by závisel na kameře; akce se musí objevit až zblízka)
  const V=await st(()=>({...__t.s().d2.community.visitor}));
  await teleport(0,V.x+3.2,0,V.z+.5);await p.waitForTimeout(500);assert.equal(await hasAction(/Promluvit s přišedším/),false,'zdálky se rozhovor nenabízí');
  await teleport(0,V.x+.9,0,V.z+.3);await p.waitForTimeout(500);await shot('prichozi');
  await action(/Promluvit s přišedším: Jirka/);await dlg.waitFor({state:'visible',timeout:5000});
  const txt=await dlg.innerText();assert.match(txt,/Jirka/);assert.match(txt,/34 let/);assert.match(txt,/Osobnost:/);assert.match(txt,/Nosí klády.*funguje/s);assert.match(txt,/Komunita 2 \/ 2 \(nejvýš 10\) · volná lůžka: 0/);assert.match(txt,/Teď přijmout nejde: .*lůžk/is);
  assert.ok(await btn('Povolit vstup').isDisabled(),'bez lůžka nejde povolit');assert.ok(await btn('Promiň, nemáme místo').isEnabled());await shot('dialog-bez-luzka');
  const box=await dlg.boundingBox(),vp=p.viewportSize();assert.ok(box.x>=0&&box.x+box.width<=vp.width&&box.y>=0&&box.y+box.height<=vp.height,'dialog se vejde na obrazovku '+JSON.stringify(box));
  // ---- 2) odmítnutí: nikdo se nenaverbuje, odejde, vrátí se ----
  await action('Promiň, nemáme místo');assert.match(await dlg.innerText(),/odchází do lesa/);
  let c=await st(()=>({...__t.s().d2.community}));assert.equal(c.visitor,null);assert.equal(c.members.length,0);assert.ok(c.declined.jirka>await st(()=>__t.s().day),'vrátí se později');
  await wait(()=>__t.art().peopleDebug().some(x=>x.key==='l:jirka'),null,3000);await action('Zavřít');assert.equal(await dlg.isVisible(),false);
  await wait(()=>!__t.art().peopleDebug().some(x=>x.key==='l:jirka'),null,30000);
  // FIXTURE: plyne čas – po 2 dnech se Jirka může vrátit (stav posunut, ne přeskočena logika příchodu)
  await st(()=>{const s=__t.s(),c=s.d2.community;c.declined.jirka=s.day;c.nextArrival=s.day;s.d2.clock=8;});
  await wait(()=>__t.s().d2.community.visitor?.id==='jirka',null,25000);await wait(()=>__t.s().d2.community.visitor?.stage==='waiting',null,25000);
  // ---- 3) lůžka: designér nabízí Palandu; FIXTURE: hotová palanda ve skladu → postavit na dílnu (nebo hráčovu plošinu) ----
  await st(()=>{__t.s().d2.furnishing.stock.bed=2;});
  await teleport(1,-2.2,2.96,-.5);await p.waitForTimeout(800);await action('Navrhnout plošinu');await wait(()=>korunariDesigner().open&&document.body.classList.contains('designer-open'));await p.waitForTimeout(1500);
  assert.match(await p.locator('#designer').innerText(),/Palanda/,'designér nabízí Palandu ze skladu');
  const spot=await st(()=>{for(const deck of ['workshop','player'])for(const rot of [0,1])for(let c=0;c<8;c++)for(let r=0;r<8;r++)if(Campaign.checkFurniture(__t.s(),{op:'place',type:'bed',deck,col:c,row:r,rot}).ok)return {deck,col:c,row:r,rot};return null;});
  assert.ok(spot,'palanda se někam vejde');await shot('designer-palanda');
  await tap(p.locator('#designer [data-a=done]'));await wait(()=>!korunariDesigner().open);await p.waitForTimeout(1200);
  const placed=await st(s=>Campaign.applyFurniture(__t.s(),{op:'place',type:'bed',...s}),spot);assert.ok(placed.ok,placed.reason);
  const stt=await st(()=>Community.status(__t.s()));assert.deepEqual([stt.count,stt.capacity,stt.free],[2,4,2],'palanda = 2 lůžka: '+JSON.stringify(stt));
  // ---- 4) přijetí: Jirka dostane lůžko, jde po žebříku k palandě a tam zůstane ----
  const V2=await st(()=>({...__t.s().d2.community.visitor}));await teleport(0,V2.x+.9,0,V2.z+.3);await p.waitForTimeout(500);
  await action(/Promluvit s přišedším: Jirka/);assert.match(await dlg.innerText(),/Jirka|Už jsem tu/);assert.ok(await btn('Povolit vstup').isEnabled(),'s volným lůžkem jde povolit');
  await action('Povolit vstup');assert.match(await dlg.innerText(),/jde nahoru na své lůžko/);assert.match(await dlg.innerText(),/Komunita 3 \/ 4/);await shot('prijat');await action('Zavřít');
  c=await st(()=>__t.s().d2.community);assert.equal(c.members.length,1);assert.equal(c.visitor,null);assert.equal(c.declined.jirka,undefined);
  const bedDeck=spot.deck,lvl=await st(d=>BaseLayout.decks[d].level,bedDeck),DY=await st(l=>BaseLayout.byLevel[l].y,lvl);
  await wait(l=>__t.s().d2.community.members[0].level===l&&!__t.s().d2.community.members[0].link,lvl,45000);await p.waitForTimeout(1500);
  // Volný pohyb: použijeme skutečně přijatého člena a sledujeme jeho pozici i činnost.
  const W=await st(()=>BaseLayout.decks.player);await teleport(2,(W.rect[0]+W.rect[2])/2,W.y,(W.rect[1]+W.rect[3])/2);await st(()=>{window.__idleClock=setInterval(()=>{const s=__t.s();s.d2.clock=8;s.stage2='d4day';s.sytost=100;s.zdravi=100;},100);});
  const idleStart=await st(()=>{const m=__t.s().d2.community.members[0];return {x:m.x,z:m.z};});
  try{await wait(p=>{const m=__t.s().d2.community.members[0];return m&&Math.hypot(m.x-p.x,m.z-p.z)>.25;},idleStart,20000);}catch(e){console.error('IDLE DEBUG',await st(()=>{const s=__t.s(),m=s.d2.community.members[0],slot=Community.bedSlots(s).find(b=>b.id===m?.bed),deck=slot&&BaseLayout.decks[slot.deck];return {m,slot,deck,boxes:deck&&Campaign.furnitureView(s,deck.id)};}));throw e;}
  await wait(()=>!!__t.s().d2.community.members[0]?.chore,null,20000);const idleMember=await st(()=>({...__t.s().d2.community.members[0]}));await teleport(lvl,idleMember.x+.9,DY,idleMember.z+.6);await p.waitForTimeout(500);await shot('volna-cinnost');await st(()=>clearInterval(window.__idleClock));
  // FIXTURE: hráč na té plošině (teleport); člen stojí u své palandy a nabízí rozhovor
  const M=await st(()=>({...__t.s().d2.community.members[0]}));await teleport(lvl,M.x+.6,DY,M.z+.3);await p.waitForTimeout(600);
  assert.ok((await people()).some(x=>x.id==='jirka'&&x.visible),'člen je ve scéně vidět');await shot('clen');
  await action(/Promluvit s Jirkou/);let t2=await dlg.innerText();assert.match(t2,/Nosí klády.*funguje/s);assert.match(t2,/Spí: (horní|dolní) lůžko/);await action('Zavřít');
  // palanda: dialog, přiřazení
  const bed=await st(()=>Campaign.furnitureView(__t.s(),BaseLayout.byLevel[__t.s().level].id).find(v=>v.type==='bed'));
  await teleport(lvl,bed.site[0],DY,bed.site[2]);await p.waitForTimeout(500);await action('Palanda: kdo tu spí');t2=await dlg.innerText();assert.match(t2,/Dolní lůžko: (Jirka|volné)/);assert.match(t2,/Horní lůžko: (Jirka|volné)/);
  const freeBefore=await st(()=>Community.freeBeds(__t.s()).length);assert.equal(freeBefore,1);await action('Zavřít');
  assert.match((await st(()=>Campaign.checkFurniture(__t.s(),{op:'remove',id:__t.s().d2.furnishing.items.find(i=>i.type==='bed').id}))).reason,/přiřazená/,'obsazenou palandu nejde uklidit');
  // ---- 5) menu Komunita: počet, kapacita, jak získat místo ----
  await tap(p.locator('#campaign-menu > summary'));const menuTxt=await p.locator('#community-panel').innerText();assert.match(menuTxt,/Komunita 3 \/ 4/i);assert.match(menuTxt,/Jirka/);assert.match(menuTxt,/volná lůžka: 1|Máte volné lůžko/);await shot('menu');await tap(p.locator('#campaign-menu > summary'));
  // ---- 6) noc: člen jde spát; ráno schopnost (kláda) ----
  await st(()=>{const s=__t.s();s.stage2='d4night';s.d2.clock=0;});await wait(()=>__t.art().peopleDebug().some(x=>x.id==='jirka'&&x.pose==='sleep'),null,25000);await shot('spi');
  const k0=await st(()=>__t.s().inv.klady);await st(()=>{const s=__t.s();s.stage2='d4rest';s.d2.rest=0;});await wait(()=>__t.s().day===5,null,15000);
  assert.equal(await st(()=>__t.s().inv.klady),k0,'Jirka ráno nepřičítá virtuální klády (skutečná práce: member-work-smoke.cjs)');assert.doesNotMatch((await st(()=>__t.s().d2.community.morningMsg)).join(' '),/Jirka/);
  // ---- 7) strop 10 a bez lůžka: FIXTURE 8 členů + 8 palandových míst ----
  await st(()=>{const s=__t.s(),c=s.d2.community,K=Community;c.members=K.CANDIDATES.slice(0,8).map((k,i)=>({id:k.id,bed:null,x:0,y:0,z:0,level:0,heading:0,pose:'idle'}));
   for(let i=1;i<=4;i++)s.d2.furnishing.items.push({id:'z'+i,type:'bed',deck:'far',col:0,row:0,rot:0});c.members.forEach((m,i)=>{m.bed='z'+(Math.floor(i/2)+1)+'#'+(i%2);m.level=1;m.x=-2;m.y=2.96;m.z=-1;});
   c.visitor=null;K.spawnVisitor(s,K.CANDIDATES[8].id,{x:7.5,y:0,z:7.5});c.visitor.stage='waiting';c.visitor.x=-1;c.visitor.z=3;s.stage2='d5day';s.d2.clock=8;});
  await teleport(0,-.2,0,3.2);await p.waitForTimeout(500);await action(/Promluvit s přišedším: Kája/);t2=await dlg.innerText();assert.match(t2,/Komunita 10 \/ 10/);assert.match(t2,/10 lidí/);assert.ok(await btn('Povolit vstup').isDisabled(),'nad 10 osob nejde');await shot('plno');await action('Ještě se rozmyslím');
  assert.equal(await st(()=>Community.status(__t.s()).count),10);
  assert.deepEqual(errors,[],errors.join('|'));
  console.log(`PASS ${tag}: příchod, dialog (bez lůžka zakázáno), odmítnutí a návrat, palanda v designéru, přijetí, člen na plošině, rozhovor, palanda, menu, noc+ranní schopnost, strop 10`);await ctx.close();}
}catch(e){console.error('FAIL',e);process.exitCode=1;}finally{await browser.close();}})();
