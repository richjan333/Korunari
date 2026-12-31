// „Samostatný hráč“: hraje od úvodu bez zkratek (?den, hooky, page.route) a řídí se jen tím, co vidí hráč:
// značkou cíle (secondDay().target = poloha značky), tlačítky akcí a kartou sytosti. Zjišťuje, jestli hra
// někde neuvízne (žádný pokrok déle než STALL s) a jestli se dá dojít až do DAYS. dne. Jen desktop (myš).
// Od signálního světla dál plní i finále (Marta, návrhář, kabely, příchozí, role) a na konci vypíše milníky; končí odpovědí na signál nebo po DAYS. dni.
// Použití: node solo-smoke.cjs URL   (env DAYS=6, RYCHLE=1 pro zkrácené dny, STALL=120, SHOTS=složka, LIMIT=minut,
//   SAVE=soubor pro navazující běhy přes Uložit/Načíst hru)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
const DAYS=+(process.env.DAYS||6),STALL=+(process.env.STALL||120)*1000,LIMIT=+(process.env.LIMIT||40)*60000;
(async()=>{const b=await require('./smoke-launch.cjs')(chromium);
 const p=await b.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>errors.push(e.stack||e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.location().url||''))errors.push(m.text());});
 const u=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');u.searchParams.set('menu','0');if(process.env.RYCHLE)u.searchParams.set('rychle','1');
 await p.route(/\/platform\.js\?/,async x=>{const res=await x.fetch(),src=await res.text();await x.fulfill({response:res,body:src.replace('window.secondDay=',require('./smoke-world.js')+'window.secondDay=')});}); // jen čtení stavu a položení postelí
 await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
 // SAVE=soubor: běh naváže na uloženou hru z minulého běhu (tlačítky Uložit hru / Načíst hru) a průběžně ji ukládá.
 const fs=require('node:fs'),SAVE=process.env.SAVE,KEY='korunari.prvniNoc.save',prior=SAVE&&fs.existsSync(SAVE)?JSON.parse(fs.readFileSync(SAVE,'utf8')):null;
 const press=async name=>{await p.getByRole('button',{name,exact:true}).first().click({timeout:3000}).catch(()=>{});};
 const closeSettings=async()=>{if(await p.locator('#settings').isVisible())await p.locator('#settingsClose').click({timeout:3000}).catch(()=>{});};
 if(prior){await p.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,prior.save]);await p.locator('#gear').click();await p.locator('#loadGame').click({timeout:8000});await p.waitForTimeout(500);const msg=await p.locator('#saveStatus').innerText();console.log('Načtení:',msg);assert.match(msg,/Hra načtena/);await closeSettings();}
 const O=[640,450];let held=false;
 async function steer(dx,dz){const n=Math.hypot(dx,dz);if(n<1e-6)return release();const mx=O[0]+Math.round(52*(.786*dx-.618*dz)/n),my=O[1]+Math.round(52*(.618*dx+.786*dz)/n);
  if(!held){await p.mouse.move(...O);await p.mouse.down();held=true;}await p.mouse.move(mx,my);}
 async function release(){if(held){await p.mouse.up();held=false;}}
 // stav, který vidí hráč (poloha, značka, tlačítka, karta)
 const look=()=>p.evaluate(()=>{const st=document.body.dataset.stage,d1=!/^d\d/.test(st||'');
  const buttons=[...document.querySelectorAll('#commands button')].filter(b=>!b.hidden&&!b.disabled&&b.offsetParent).map(b=>b.textContent.trim());
  const base={stage:st,buttons,hint:document.getElementById('hint').textContent,objective:document.getElementById('objective').textContent};
  if(d1){const f=firstNight();return {...base,d1:true,x:f.x,z:f.z,points:f.points,target:f.target};}
  const s=secondDay();
  // lávky, které hráč vidí: konce v jeho patře a směr na druhou stranu
  const w=__s(),links=w.world?WorldWalk.transits(w,s.level):[],ends=links.filter(t=>t.kind==='bridge').map(t=>({at:t.start,to:t.end})),on=w.wbridge&&w.wbridge.t;s.bridgeWalk=on?{id:'lavka',t:0}:null;
  return {...base,home:(()=>{const pl=w.world&&WorldWalk.plan(w,{level:w.level,x:w.x,z:w.z},(q=>({level:q.level,x:q.x,z:q.z}))(tw.home())),t=pl&&pl.find(q=>q.transit);return t&&[t.transit.start[0],t.transit.start[2]];})(),cots:w.world?['martaCot','playerCot'].filter(k=>w.world.stock[k]>0):[],ends,span:on&&{a:on.start,b:on.end},x:s.x,z:s.z,level:s.level,day:s.day,stage2:s.stage2,target:s.target,bridgeWalk:s.bridgeWalk,sytost:s.sytost,zdravi:s.zdravi,dead:s.dead,inv:s.inv,
   clock:Math.round(s.d2.clock||0),d2:{wheel:s.d2.wheel,furnishing:w.world?{items:WorldGame.items(w),stock:w.world.stock,orders:w.world.orders}:s.d2.furnishing,wires:s.d2.wires,queue:s.d2.queue,jobKey:s.d2.job?.key||null,beacon:s.d2.beacon,community:s.d2.community&&{members:s.d2.community.members.map(m=>m.id),free:Community.freeBeds(secondDay()).length},energy:s.d2.energy,firePit:s.d2.firePit,tarp:s.d2.tarp,cover:s.d2.cover,saw:s.d2.saw,beds:s.d2.beds,cans:s.d2.cans,deck2:s.d2.deck2,gardenDeck:s.d2.gardenDeck,garden:s.d2.garden,soil:s.d2.soil,shelf1:s.d2.shelf1,playerDeck:s.d2.playerDeck,
    barrel:s.d2.barrel,collector:s.d2.collector,shed:s.d2.shed,harvested:s.d2.harvested,grow:+(s.d2.grow||0).toFixed(1),stock:s.d2.stock,piles:s.d2.piles,marta:s.d2.marta.here,job:s.d2.job&&s.d2.job.key,bridgeWest:s.d2.bridgeWest,mb:s.d2.martaBuild&&{plan:!!s.d2.martaBuild.plan,built:!!s.d2.martaBuild.built},draft:s.d2.treeDeckDraft&&{plan:!!s.d2.treeDeckDraft.plan,pending:!!s.d2.treeDeckDraft.pending}}};});
 const clicks=[];let foundTry=0,cotTry=0,gardenTry=0;
 const click=async label=>{await release();clicks.push(((Date.now()-t0)/1000|0)+' '+label);await p.getByRole('button',{name:label,exact:true}).first().click({timeout:3000}).catch(()=>{});};
 // Návrháře jsou volitelné panely a nepředstavují krok automatického průchodu úvodní kampaní.
 const skip=/^(?:Navrhnout\b.*|Založit plošinu.*|Vstát|Posadit se|Přestat se rozhlížet|Rozhlédnout se.*|Přisednout.*|Dokončit přístup k Martině plošině|Založit plošinu na stromě|Upravit kabely a světla|Spravovat stávající trámy|Rozebrat\b.*|(?:Přenést|Přestěhovat|Vzít|Položit)\b.*postel.*|Zrušit\b.*|Promluvit s .*|Odpočinout si v posteli|Zadat Martě stavbu|Obchodovat|Cesta ke skladu na kraji města|Co umíš vyrobit\?|Sednout si na židli|Použít kotlík|Brambora čeká.*|.*: Potřebuješ .*)$/;
 const log=[],deaths=[];let wasDead=false,lastKey='',lastProgress=Date.now(),lastPos=null,stuckSince=0,side=0,t0=Date.now(),shotDay=0,tdOpened=0,tdClicks=0,crossing=null;
 const progressKey=v=>JSON.stringify([v.stage,v.day,v.stage2,v.inv,v.d2&&{...v.d2,energy:0,community:v.d2.community?.members,grow:Math.floor((v.d2.grow||0)*2)}]);
 // ---- finále: milníky, návrhář, kabely, příchozí, role – jen skutečnými tlačítky ----
 const miles={};let roleSig='',designTry=0,goTo=null,lastWire=0,beat=0;const before=prior?.s||0;Object.assign(miles,prior?.miles||{});
 async function persist(){if(!SAVE)return;await release();await p.locator('#gear').click({timeout:3000}).catch(()=>{});await p.locator('#saveGame').click({timeout:3000}).catch(()=>{});await p.waitForTimeout(200);const save=await p.evaluate(k=>localStorage.getItem(k),KEY);await closeSettings();if(save)fs.writeFileSync(SAVE,JSON.stringify({save,miles,s:sec()}));}
 const sec=()=>(before||0)+(((Date.now()-t0)/1000)|0);
 const note=(k,v)=>{if(!miles[k]){miles[k]={den:v.day,hodiny:v.clock,faze:(v.stage2||'').replace(/^d\d+/,''),s:sec()};console.log('MILNÍK',k,JSON.stringify(miles[k]));}};
 const say=(...a)=>{log.push([sec(),'finále',a.join(' ')]);console.log('·',sec(),...a);};
 function milestones(v){const d=v.d2,b=d.beacon||{},it=d.furnishing?.items||[],w=d.wires||[],wired=type=>it.some(i=>i.type===type&&w.some(x=>x.a===type+':'+i.id||x.b===type+':'+i.id));
  if(d.shed)note('kůlna',v);if(d.wheel)note('kolo',v);if(b.stage>=1)note('náčrt',v);if(b.stage>=2)note('stožár',v);if(wired('lamp'))note('lampa zapojená',v);if(wired('battery'))note('baterie zapojená',v);
  if(b.stage>=3)note('reflektor',v);if(b.calm>=1||b.stage>=4)note('klidné ráno 1',v);if(b.stage>=4)note('klidné ráno 2',v);if(b.attempt)note('signál rozsvícen',v);if(b.doneDay!=null)note('odpověď (hotovo)',v);}
 const visible=sel=>p.locator(sel).first().isVisible().catch(()=>false);
 // návrhář: vybrat kartu a zkoušet buňky, dokud panel nepovolí potvrzení (jako hráč klikáním po plošině)
 async function design(kind,type){await click('Navrhnout plošinu');await p.waitForTimeout(900);
  if(!await visible('#designer'))return false;const card=p.locator(kind==='order'?`#designer .designer-card[data-order="${type}"]`:`#designer .designer-card[data-type="${type}"]`).first();
  let ok=false;if(await card.isVisible()&&await card.isEnabled()){await card.click({timeout:3000});await p.waitForTimeout(800);
   const pts=await p.evaluate(()=>{const L=Platforms.all(__s()).find(q=>q.id===korunariDesigner().deck)||Platforms.all(__s())[0],[l,b,r,f]=L.rect,k=BaseLayout.cellSize,out=[];for(let row=Math.floor((f-b)/k)-1;row>=0;row--)for(let col=0;col<Math.floor((r-l)/k+1e-8);col++){const [x,y]=korunariProject([l+(col+.5)*k,L.y,b+(row+.5)*k]);if(!document.elementFromPoint(x,y)?.closest('#designer'))out.push([x,y]);}return out;});
   for(let rot=0;rot<2&&!ok;rot++){for(const [x,y] of pts){await p.mouse.click(x,y);await p.waitForTimeout(60);if(await p.locator('#designer [data-a=place]').isEnabled()){ok=true;break;}
      if(await card.getAttribute('aria-selected')!=='true')await card.click({timeout:2000}); /* klepnutí na položený kus ho vybralo */}
    if(!ok&&await p.locator('#designer [data-a=rotate]').isEnabled())await p.locator('#designer [data-a=rotate]').click();}
   if(ok){await p.locator('#designer [data-a=place]').click({timeout:3000});await p.waitForTimeout(300);}}
  say(kind==='order'?'objednávka':'umístění',type,ok?'OK':'NEJDE: '+(await p.locator('#designer').innerText()).replace(/\s+/g,' ').slice(0,600));
  if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/finale-${kind}-${type}.png`});
  await p.locator('#designer [data-a=done]').click({timeout:3000});await p.waitForTimeout(700);return ok;}
 const terminals=()=>p.evaluate(()=>Wires.terminals(secondDay()).map(t=>({id:t.id,pos:t.pos})));
 async function connect(a,b){for(const id of [a,b]){const t=(await terminals()).find(x=>x.id===id),xy=await p.evaluate(q=>{const [x,y]=korunariProject(q),r=document.querySelector('canvas').getBoundingClientRect();return [x+r.left,y+r.top];},t.pos);await p.mouse.click(...xy);await p.waitForTimeout(400);}
  const btn=p.locator('#wires [data-wa=connect]'),ok=await btn.isEnabled();if(ok){await btn.click({timeout:3000});await p.waitForTimeout(400);}
  say('kabel',a,'↔',b,ok?'OK':'NEJDE: '+await p.locator('#wires .wires-info').innerText());
  const clear=p.locator('#wires [data-wa=clear]');if(await clear.isEnabled())await clear.click({timeout:2000});}
 // Vrací true, když v tomhle kroku něco udělal. Řídí se kartou cíle: co rada jmenuje, to zařídí.
 async function finale(v){goTo=null;const d=v.d2,f=d.furnishing||{items:[],stock:{},orders:[]},h=v.objective+' '+v.hint,b=d.beacon||{},com=d.community;
  if(await visible('#community-dialog')){await release();const admit=p.locator('#community-dialog').getByRole('button',{name:'Povolit vstup'});
   if(await admit.isVisible()&&await admit.isEnabled()){await admit.click({timeout:3000});say('přijat příchozí');}
   else await p.locator('#community-dialog button').filter({hasText:/^(Zavřít|Ještě se rozmyslím)$/}).first().click({timeout:3000}).catch(()=>{});
   await p.waitForTimeout(400);return true;}
  const visit=v.buttons.find(x=>/^Promluvit s přišedším/.test(x));if(visit&&com?.free>0){await click(visit);await p.waitForTimeout(400);return true;}
  // role: po přijetí lidí rozdělit v panelu Osada kuchyni, zahradu a hlídku
  if(com?.members.length&&com.members.join()!==roleSig){roleSig=com.members.join();await release();await p.locator('#campaign-menu > summary').click({timeout:3000});await p.waitForTimeout(500);
   const want=['kuchyne','zahrada','hlidka'];let i=0;for(const id of com.members){const sel=p.locator('#role-'+id);if(want[i]&&await sel.isVisible().catch(()=>false)){await sel.selectOption(want[i]);say('role',id,want[i]);i++;}}
   await p.locator('#campaign-menu > summary').click({timeout:3000});return true;}
  const has=t=>f.items.some(i=>i.type===t),inStock=t=>(f.stock?.[t]||0)>0,pending=t=>(f.orders||[]).some(o=>o.type===t)||d.queue.includes('make:'+t)||d.jobKey==='make:'+t;
  let task=null;
  if(/Palanda je hotová/.test(h)&&inStock('bed'))task=['place','bed'];
  else if(/zadej palandu/.test(h)&&!pending('bed')&&!inStock('bed'))task=['order','bed'];
  else if(b.stage===2){for(const t of ['lamp','battery']){if(has(t))continue;if(inStock(t)){task=['place',t];break;}if(!pending(t)&&(t==='lamp'?/lamp/i:/bateri/i).test(h)){task=['order',t];break;}}}
  const unwired=t=>f.items.find(i=>i.type===t&&!(d.wires||[]).some(w=>w.a===t+':'+i.id||w.b===t+':'+i.id));
  const lamp=unwired('lamp'),bat=unwired('battery'),wire=!task&&d.wheel&&b.stage>=2&&(lamp||bat)&&/kab|zapoj/i.test(h)&&Date.now()-lastWire>15000;
  if(!task&&!wire)return false;
  if(v.level!==1){goTo={level:1};return false;}
  if(task){if(!v.buttons.includes('Navrhnout plošinu')||Date.now()-designTry<8000)return false;designTry=Date.now();await design(...task);return true;}
  if(v.buttons.includes('Upravit kabely a světla')){lastWire=Date.now();await click('Upravit kabely a světla');await p.waitForTimeout(2600);
   if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/finale-kabely.png`});
   if(lamp)await connect('wheel','lamp:'+lamp.id);
   if(bat){const l=(await terminals()).find(t=>t.id.startsWith('lamp:'));await connect('battery:'+bat.id,l?l.id:'wheel');}
   await p.locator('#wires [data-wa=done]').click({timeout:3000});await p.waitForTimeout(1500);return true;}
  const t=(await terminals()).find(x=>x.id===(lamp?'lamp:'+lamp.id:'battery:'+bat.id));goTo={level:1,pos:[t.pos[0],t.pos[2]]};return false;}
 // návrat na hlavní plošinu (hráč ví, kde bydlí): po žebřících zpět
 function homeward(v){return v.home&&{pos:v.home,button:v.buttons.find(x=>/^(?:Vylézt|Slézt)/.test(x))};}
 const table=()=>{console.log('Milníky (milník | den | herní hodiny | fáze | s):');for(const k of ['kůlna','kolo','náčrt','stožár','lampa zapojená','baterie zapojená','reflektor','klidné ráno 1','klidné ráno 2','signál rozsvícen','odpověď (hotovo)']){const m=miles[k];console.log(' ',[k,...(m?[m.den,m.hodiny,m.faze,m.s]:['—'])].join(' | '));}};
 try{
  while(true){
   const v=await look();
   if(Date.now()-t0>LIMIT)throw new Error('Časový limit, stav: '+JSON.stringify(v));
   const key=progressKey(v);if(key!==lastKey){lastKey=key;lastProgress=Date.now();log.push([((Date.now()-t0)/1000)|0,v.stage2||v.stage,v.hint.slice(0,90)]);}
   // volný den s hotovou základnou (nebo čekání na Martu) není uvíznutí – hra jen čeká na soumrak
   if(/Základna stojí|Na noc je hotovo|Marta (řeže|staví)|Baterie má|Signál svítí/.test(v.hint))lastProgress=Date.now();
   if(Date.now()-lastProgress>STALL){if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/solo-zaseknuto.png`});throw new Error(`Bez pokroku ${STALL/1000} s: `+JSON.stringify(v));}
   if(v.day>DAYS&&/day$/.test(v.stage2||''))break;
   if(v.day&&v.day!==shotDay&&process.env.SHOTS){shotDay=v.day;await p.screenshot({path:`${process.env.SHOTS}/solo-den${v.day}.png`});}
   // ---- den 1: značka útěku a prken ----
   if(v.d1){
    if(v.stage==='caught'){deaths.push('den1');await click('Zkusit znovu').catch(()=>{});await p.locator('#restart').click().catch(()=>{});await p.waitForTimeout(300);continue;}
    if(v.buttons.some(x=>/^Podržet E/.test(x))){await release();clicks.push('držet E');await p.keyboard.down('e');await p.waitForFunction(()=>firstNight().climbed||document.body.dataset.stage!=='escape',null,{timeout:5000}).catch(()=>{});await p.keyboard.up('e');continue;}
    if(v.buttons.some(x=>!skip.test(x))&&v.stage!=='search'&&v.stage!=='settling'){await click(v.buttons.includes('Jít spát')?'Jít spát':v.buttons.find(x=>!skip.test(x)));await p.waitForTimeout(250);continue;}
    // jen podle toho, co hráč vidí: značka cíle a rada v panelu (počkat za kmenem)
    const g=v.target,near=g?Math.hypot(g[0]-v.x,g[2]-v.z):0;
    if(g&&near>(/počkej|nehni/i.test(v.hint)?.5:.35))await steer(g[0]-v.x,g[2]-v.z);else await release();
    await p.waitForTimeout(120);continue;}
   // ---- den 2+: smrt, boj, jídlo, značka, akce ----
   if(v.dead){if(!wasDead){wasDead=true;deaths.push(v.day+': '+v.objective);}await release();await p.waitForTimeout(500);continue;}
   wasDead=false;
   // Značka se při chůzi po lávce schová, ale hráč musí držet směr až na konec.
   if(v.bridgeWalk&&v.span){if(crossing?.id!==v.bridgeWalk.id)crossing={id:v.bridgeWalk.id,to:v.span.b};
    await steer(crossing.to[0]-v.x,crossing.to[2]-v.z);await p.waitForTimeout(80);continue;}
   crossing=null;
   // Marta se u žebříku ptá, jestli smí nahoru
   {const ask=v.buttons.find(x=>x==='Promluvit s Martou u žebříku'),up=p.getByRole('button',{name:'Pojď nahoru',exact:true});if(await up.isVisible().catch(()=>false)){if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/solo-marta-se-pta.png`});say('Marta se ptá, zvu ji nahoru, den',v.day);await up.click();continue;}if(ask){await click(ask);await p.waitForTimeout(300);continue;}}
   // postele ze skladu: rozmístění v návrháři má vlastní test, robot je položí stejnými pravidly
   if(/Založ další plošinu|v seznamu ji postav/.test(v.hint)&&v.buttons.includes('Založit plošinu')&&Date.now()-foundTry>8000){foundTry=Date.now();await click('Založit plošinu');await p.waitForTimeout(700);if(/v seznamu/.test(v.hint)){const bt=p.locator('#treedeck [data-wa=build]:not([disabled])').first();say('staví návrh',await bt.isEnabled({timeout:1500}).catch(()=>false));await bt.click({timeout:2000}).catch(()=>{});await p.waitForTimeout(500);if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/solo-zaklada.png`});await p.locator('#treedeck [data-wa=close]').click({timeout:1500}).catch(()=>{});continue;}for(const a of ['w-','d-'])await p.locator(`#treedeck [data-wa="${a}"]`).click({timeout:1500}).catch(()=>{});for(let q=0;q<6&&!(await p.locator('#treedeck [data-wa=found]').isEnabled().catch(()=>false));q++){await p.locator(`#treedeck [data-wa="${q%2?'d-':'w-'}"]`).click({timeout:2000}).catch(()=>{});await p.waitForTimeout(150);}const can=await p.locator('#treedeck [data-wa=found]').isEnabled().catch(()=>false);say('zakládá plošinu',can,(await p.locator('#treedeck').innerText()).replace(/\s+/g,' ').slice(0,260));if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/solo-zaklada.png`});if(can)await p.locator('#treedeck [data-wa=found]').click();await p.waitForTimeout(500);await p.locator('#treedeck [data-wa=close]').click({timeout:1500}).catch(()=>{});continue;}
   if(/vyber místo pro záhonek/.test(v.hint)&&Date.now()-gardenTry>15000){gardenTry=Date.now();say('záhonek',await p.evaluate(()=>{const w=__s();for(const pl of Platforms.all(w))if(pl.state==='built')for(let rot=0;rot<2;rot++)for(let c=0;c<pl.cols;c++)for(let q=0;q<pl.rows;q++)if(Campaign.applyFurniture(w,{op:'order',type:'planter',deck:pl.id,col:c,row:q,rot}).ok)return 'objednán na '+pl.name;return 'nemá místo';}));continue;}
   if(v.cots.length&&v.d2.beds&&Date.now()-cotTry>20000){cotTry=Date.now();say('postele',await p.evaluate(ks=>{const w=__s();return ks.map(k=>{for(const pl of Platforms.all(w))if(pl.state==='built')for(let rot=0;rot<2;rot++)for(let c=0;c<pl.cols;c++)for(let q=0;q<pl.rows;q++)if(Campaign.applyFurniture(w,{op:'place',type:k,deck:pl.id,col:c,row:q,rot}).ok)return k+' ok';return k+' nemá místo';}).join();},v.cots));continue;}
   const b=v.buttons;
   if(Date.now()-beat>20000){beat=Date.now();const d=v.d2,x=d.beacon||{};console.log('…',sec(),'den',v.day,v.stage2,v.clock,'L'+v.level,(v.x||0).toFixed(1)+','+(v.z||0).toFixed(1),'syt',v.sytost|0,'sig',x.stage,x.calm,JSON.stringify(v.inv),'stock',JSON.stringify(d.furnishing?.stock),'q',d.queue.join(),d.jobKey||'','|',v.hint.slice(0,170),'|',b.join(' / ').slice(0,200));await persist();}
   milestones(v);if(v.d2.beacon?.doneDay!=null)break;
   // panel plošiny na stromě: jako hráč kliknout na další povolený krok (výchozí strom a patro), jinak zavřít
   const td=await p.evaluate(()=>{const el=document.getElementById('treedeck');if(!el||el.hidden||!el.getClientRects().length)return null;
    return ['link','build','plan','rope'].find(k=>{const x=el.querySelector(`[data-ta="${k}"]`);return x&&!x.disabled&&x.offsetParent;})||'';});
   if(td!==null){await release();if(td&&!v.d2.deck2&&tdClicks++<12)await p.locator(`#treedeck [data-ta="${td}"]`).first().click({timeout:3000}).catch(()=>{});
    else{await p.locator('#treedeck [data-ta="done"],#treedeck [data-wa="close"]').first().click({timeout:3000}).catch(()=>{});await p.waitForTimeout(300);
     if(await p.evaluate(()=>{const el=document.getElementById('treedeck');return !el.hidden&&el.getClientRects().length>0;}))log.push([((Date.now()-t0)/1000)|0,'panel','NEZAVŘEL SE po Hotovo']);continue;}
    if(td)log.push([((Date.now()-t0)/1000)|0,'panel',td]);await p.waitForTimeout(400);continue;}
   if(!v.d2.deck2&&/Mart/.test(v.hint)&&/^(?:Marta je tady|V editoru|V dílně)/.test(v.hint)){const open=b.find(x=>/^(Navrhnout Martinu plošinu|Dokončit přístup k Martině plošině)$/.test(x));
    if(open&&Date.now()-tdOpened>4000){tdOpened=Date.now();tdClicks=0;await click(open);await p.waitForTimeout(400);continue;}}
   // jiný volitelný editor (třeba kabely po stavbě vodního kola): zavřít jako hráč tlačítkem Hotovo
   if(!b.length){const done=p.getByRole('button',{name:'Hotovo',exact:true}).first();if(await done.isVisible()){await release();await done.click({timeout:3000}).catch(()=>{});log.push([((Date.now()-t0)/1000)|0,'panel','jiný editor zavřen']);await p.waitForTimeout(300);continue;}}
   if(b.includes('Udeřit klackem')){await click('Udeřit klackem');await p.waitForTimeout(150);continue;}
   if(!(v.sytost<45)&&await finale(v))continue;
   if(b.includes('Zavřít regál')&&v.sytost<45&&(v.inv.brambory>0||v.inv.konzervy>0||v.inv.pecene>0)){await click('Zavřít regál');continue;} // jídlo je v batohu, otevřený regál by skryl „Sníst“
   const eat=b.find(x=>/^Sníst/.test(x));if(eat&&v.sytost<(v.d2.beacon?.stage===3?85:45)){ /* rada: ráno měj aspoň 50 % sytosti */await click(eat);continue;}
   if(v.sytost<45||/sadbu/.test(v.hint)){const take=b.find(x=>/sadbu/.test(v.hint)?/^Vzít: (Brambory|Osivo)/.test(x):/^Vzít: (Konzervy|Brambory)/.test(x));if(take){await click(take);continue;}
    if(/sadbu/.test(v.hint)){const open=b.find(x=>/^Otevřít regál/.test(x));if(open){await click(open);continue;}}}
   // večeře pro osadu: upéct u ohně, vyzvednout a uložit do regálu
   if(/nejedla|odešla hladová/.test(v.hint)){
    const meal=/Ulož uvařené/.test(v.hint)?b.find(x=>/^Uložit: (Pečené|Kořínky|Připravené)/.test(x)):/Vezmi z regálu/.test(v.hint)?b.find(x=>/^Vzít: Brambory/.test(x)):b.find(x=>x==='Vzít pečenou bramboru z ohně')||b.find(x=>x==='Opéct bramboru na ohni');
    if(meal){await click(meal);await p.waitForTimeout(250);continue;}
    if(/regálu? *\.|z regálu/.test(v.hint)){const open=b.find(x=>/^Otevřít regál/.test(x));if(open){await click(open);continue;}}
    if(/se opéká/.test(v.hint)){await release();await p.waitForTimeout(400);continue;}}
   const store=/Ulož/.test(v.hint)&&!/uvařené/.test(v.hint);
   if(store){const put=b.find(x=>/^Uložit: Brambory/.test(x))||b.find(x=>/^Otevřít regál/.test(x));if(put){await click(put);await p.waitForTimeout(200);continue;}}
   if(b.some(x=>/^Uložit:/.test(x))&&!(v.sytost<45)){await click('Zavřít regál');continue;}
   let t=v.target;
   // finále chce jinam než značka (nebo značka chybí): jen ve dne
   if(goTo&&/day$/.test(v.stage2)&&!(v.sytost<45)){const home=goTo.level!==v.level&&homeward(v);
    if(home){if(home.button&&Math.hypot(home.pos[0]-v.x,home.pos[1]-v.z)<1){await click(home.button);await p.waitForTimeout(600);continue;}t=[home.pos[0],v.level,home.pos[1]];}
    else if(goTo.pos&&goTo.level===v.level)t=[goTo.pos[0],v.level,goTo.pos[1]];}
   const dist=t?Math.hypot(t[0]-v.x,t[2]-v.z):0;
   // u cíle, kam se nedá dojít až na střed (ohniště, kozlík), stačí, že se objeví akce, která není přesun
   const work=b.find(x=>!skip.test(x)&&!/^(Sníst|Otevřít|Vylézt|Slézt|Přejít|Zavřít|Vzít|Uložit)/.test(x));
   if(work&&t&&dist<1.3){await click(work);await p.waitForTimeout(300);continue;}
   // značka u nástupu na lávku: jít dál ve směru lávky
   const end=t&&dist<=.42&&v.ends.find(e=>Math.hypot(e.at[0]-t[0],e.at[2]-t[2])<.05);
   if(end){if(dist>.12)await steer(t[0]-v.x,t[2]-v.z);else await steer(end.to[0]-v.x,end.to[2]-v.z);await p.waitForTimeout(80);continue;}
   if(t&&dist>.42){
    // jednoduché obcházení kmenů: když se nehýbe, chvíli úkrok do strany
    // zaseknutí = vzdálenost k cíli se 1,2 s nezlepšila (klouzání po kmeni nebo kozlíku); pak 1 s úkrok, strany se střídají
    const tk=t.join(),now=Date.now();if(!lastPos||lastPos.k!==tk||dist<lastPos.best-.05)lastPos={k:tk,best:dist,at:now};
    let dx=t[0]-v.x,dz=t[2]-v.z;
    if(!stuckSince&&now-lastPos.at>1200){stuckSince=now;side=side>0?-1:1;}
    if(stuckSince){[dx,dz]=[dx*.25-dz*side,dz*.25+dx*side];if(now-stuckSince>1000){stuckSince=0;lastPos.at=now;}}
    await steer(dx,dz);await p.waitForTimeout(100);continue;}
   await release();
   const act=b.find(x=>!skip.test(x)&&!/^Sníst|^Otevřít/.test(x))||(v.sytost<45&&b.find(x=>/^Otevřít/.test(x)));
   if(act){await click(act);await p.waitForTimeout(300);continue;}
   await p.waitForTimeout(300);
  }
  await release();
  const end=await look();
  console.log('Průběh (s, fáze, rada):');for(const r of log)console.log(' ',r.join(' | '));
  console.log('Smrti:',deaths.length?deaths.join('; '):'žádné');table();
  console.log('Konec:',JSON.stringify({day:end.day,sytost:end.sytost|0,zdravi:end.zdravi|0,inv:end.inv,d2:end.d2}));
  assert.deepEqual(errors,[]);
  console.log(`PASS samostatný hráč došel do ${end.day}. dne za ${((Date.now()-t0)/60000).toFixed(1)} min, smrtí ${deaths.length}`);
 }catch(e){console.log('Průběh (s, fáze, rada):');for(const r of log)console.log(' ',r.join(' | '));console.log('Smrti:',deaths.join('; ')||'žádné');console.log('Poslední kliknutí:',clicks.slice(-14).join(' > '));console.log('Chyby stránky:',errors.join('\n')||'žádné');table();throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
