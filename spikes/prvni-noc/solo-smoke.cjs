// „Samostatný hráč“: hraje od úvodu bez zkratek (?den, hooky, page.route) a řídí se jen tím, co vidí hráč:
// značkou cíle (secondDay().target = poloha značky), tlačítky akcí a kartou sytosti. Zjišťuje, jestli hra
// někde neuvízne (žádný pokrok déle než STALL s) a jestli se dá dojít až do DAYS. dne. Jen desktop (myš).
// Použití: node solo-smoke.cjs URL   (env DAYS=6, RYCHLE=1 pro zkrácené dny, STALL=120, SHOTS=složka)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PW||'playwright');
const DAYS=+(process.env.DAYS||6),STALL=+(process.env.STALL||120)*1000,LIMIT=+(process.env.LIMIT||40)*60000;
(async()=>{const b=await require('./smoke-launch.cjs')(chromium);
 const p=await b.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>errors.push(e.stack||e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.location().url||''))errors.push(m.text());});
 const u=new URL(process.argv[2]||'http://127.0.0.1:18130/spikes/prvni-noc/');u.searchParams.set('menu','0');if(process.env.RYCHLE)u.searchParams.set('rychle','1');
 await p.goto(u.href);await p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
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
  const bridges=BridgeWalk.bridges(s),ends=bridges.flatMap(b=>[[b.a,b.b],[b.b,b.a]]).filter(([e])=>e.level===s.level).map(([e,o])=>({at:e.pos,to:o.pos}));
  const on=s.bridgeWalk&&bridges.find(b=>b.id===s.bridgeWalk.id);
  return {...base,ends,span:on&&{a:on.a.pos,b:on.b.pos},x:s.x,z:s.z,level:s.level,day:s.day,stage2:s.stage2,target:s.target,bridgeWalk:s.bridgeWalk,sytost:s.sytost,zdravi:s.zdravi,dead:s.dead,inv:s.inv,
   d2:{firePit:s.d2.firePit,tarp:s.d2.tarp,cover:s.d2.cover,saw:s.d2.saw,beds:s.d2.beds,cans:s.d2.cans,deck2:s.d2.deck2,gardenDeck:s.d2.gardenDeck,garden:s.d2.garden,soil:s.d2.soil,shelf1:s.d2.shelf1,playerDeck:s.d2.playerDeck,
    barrel:s.d2.barrel,collector:s.d2.collector,shed:s.d2.shed,harvested:s.d2.harvested,grow:+(s.d2.grow||0).toFixed(1),stock:s.d2.stock,piles:s.d2.piles,marta:s.d2.marta.here,job:s.d2.job&&s.d2.job.key,bridgeWest:s.d2.bridgeWest,mb:s.d2.martaBuild&&{plan:!!s.d2.martaBuild.plan,built:!!s.d2.martaBuild.built},draft:s.d2.treeDeckDraft&&{plan:!!s.d2.treeDeckDraft.plan,pending:!!s.d2.treeDeckDraft.pending}}};});
 const clicks=[];
 const click=async label=>{await release();clicks.push(((Date.now()-t0)/1000|0)+' '+label);await p.getByRole('button',{name:label,exact:true}).first().click({timeout:3000}).catch(()=>{});};
 // Návrháře jsou volitelné panely a nepředstavují krok automatického průchodu úvodní kampaní.
 const skip=/^(?:Navrhnout\b.*|Dokončit přístup k Martině plošině|Založit plošinu na stromě|Upravit kabely a světla|Spravovat stávající trámy|Rozebrat\b.*|(?:Přenést|Přestěhovat|Vzít|Položit)\b.*postel.*|Zrušit\b.*|Promluvit s .*|Odpočinout si v posteli|Zadat Martě stavbu|Co umíš vyrobit\?|Sednout si na židli|Použít kotlík|Brambora čeká.*|.*: Potřebuješ .*)$/;
 const log=[],deaths=[];let lastKey='',lastProgress=Date.now(),lastPos=null,stuckSince=0,side=0,t0=Date.now(),shotDay=0,tdOpened=0,tdClicks=0,crossing=null;
 const progressKey=v=>JSON.stringify([v.stage,v.day,v.stage2,v.inv,v.d2&&{...v.d2,grow:Math.floor((v.d2.grow||0)*2)}]);
 try{
  while(true){
   const v=await look();
   if(Date.now()-t0>LIMIT)throw new Error('Časový limit, stav: '+JSON.stringify(v));
   const key=progressKey(v);if(key!==lastKey){lastKey=key;lastProgress=Date.now();log.push([((Date.now()-t0)/1000)|0,v.stage2||v.stage,v.hint.slice(0,90)]);}
   // volný den s hotovou základnou (nebo čekání na Martu) není uvíznutí – hra jen čeká na soumrak
   if(/Základna stojí|Na noc je hotovo|Marta (řeže|staví)/.test(v.hint))lastProgress=Date.now();
   if(Date.now()-lastProgress>STALL){if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/solo-zaseknuto.png`});throw new Error(`Bez pokroku ${STALL/1000} s: `+JSON.stringify(v));}
   if(v.day>=DAYS&&/day$/.test(v.stage2||''))break;
   if(v.day&&v.day!==shotDay&&process.env.SHOTS){shotDay=v.day;await p.screenshot({path:`${process.env.SHOTS}/solo-den${v.day}.png`});}
   // ---- den 1: značka útěku a prken ----
   if(v.d1){
    if(v.stage==='caught'){deaths.push('den1');await click('Zkusit znovu').catch(()=>{});await p.locator('#restart').click().catch(()=>{});await p.waitForTimeout(300);continue;}
    if(v.buttons.some(x=>/^Podržet E/.test(x))){await release();clicks.push('držet E');await p.keyboard.down('e');await p.waitForFunction(()=>firstNight().climbed||document.body.dataset.stage!=='escape',null,{timeout:5000}).catch(()=>{});await p.keyboard.up('e');continue;}
    if(v.buttons.length&&v.stage!=='search'&&v.stage!=='settling'){await click(v.buttons[0]);await p.waitForTimeout(250);continue;}
    // jen podle toho, co hráč vidí: značka cíle a rada v panelu (počkat za kmenem)
    const g=v.target,near=g?Math.hypot(g[0]-v.x,g[2]-v.z):0;
    if(g&&near>(/počkej|nehni/i.test(v.hint)?.5:.35))await steer(g[0]-v.x,g[2]-v.z);else await release();
    await p.waitForTimeout(120);continue;}
   // ---- den 2+: smrt, boj, jídlo, značka, akce ----
   if(v.dead){if(!deaths.length||deaths.at(-1)!==v.day+':'+v.hint)deaths.push(v.day+': '+v.objective);await release();await p.waitForTimeout(500);continue;}
   // Značka se při chůzi po lávce schová, ale hráč musí držet směr až na konec.
   if(v.bridgeWalk&&v.span){if(crossing?.id!==v.bridgeWalk.id)crossing={id:v.bridgeWalk.id,to:v.bridgeWalk.t<.5?v.span.b:v.span.a};
    await steer(crossing.to[0]-v.x,crossing.to[2]-v.z);await p.waitForTimeout(80);continue;}
   crossing=null;
   const b=v.buttons;
   // panel plošiny na stromě: jako hráč kliknout na další povolený krok (výchozí strom a patro), jinak zavřít
   const td=await p.evaluate(()=>{const el=document.getElementById('treedeck');if(!el||el.hidden||!el.getClientRects().length)return null;
    return ['link','build','plan','rope'].find(k=>{const x=el.querySelector(`[data-ta="${k}"]`);return x&&!x.disabled&&x.offsetParent;})||'';});
   if(td!==null){await release();if(td&&!v.d2.deck2&&tdClicks++<12)await p.locator(`#treedeck [data-ta="${td}"]`).first().click({timeout:3000}).catch(()=>{});
    else{await p.locator('#treedeck [data-ta="done"]').first().click({timeout:3000}).catch(()=>{});await p.waitForTimeout(300);
     if(await p.evaluate(()=>{const el=document.getElementById('treedeck');return !el.hidden&&el.getClientRects().length>0;}))log.push([((Date.now()-t0)/1000)|0,'panel','NEZAVŘEL SE po Hotovo']);continue;}
    if(td)log.push([((Date.now()-t0)/1000)|0,'panel',td]);await p.waitForTimeout(400);continue;}
   if(!v.d2.deck2&&/Mart/.test(v.hint)&&/^(?:Marta je tady|V editoru|V dílně)/.test(v.hint)){const open=b.find(x=>/^(Navrhnout Martinu plošinu|Dokončit přístup k Martině plošině)$/.test(x));
    if(open&&Date.now()-tdOpened>4000){tdOpened=Date.now();tdClicks=0;await click(open);await p.waitForTimeout(400);continue;}}
   // jiný volitelný editor (třeba kabely po stavbě vodního kola): zavřít jako hráč tlačítkem Hotovo
   if(!b.length){const done=p.getByRole('button',{name:'Hotovo',exact:true}).first();if(await done.isVisible()){await release();await done.click({timeout:3000}).catch(()=>{});log.push([((Date.now()-t0)/1000)|0,'panel','jiný editor zavřen']);await p.waitForTimeout(300);continue;}}
   if(b.includes('Udeřit klackem')){await click('Udeřit klackem');await p.waitForTimeout(150);continue;}
   const eat=b.find(x=>/^Sníst/.test(x));if(eat&&v.sytost<45){await click(eat);continue;}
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
   const t=v.target,dist=t?Math.hypot(t[0]-v.x,t[2]-v.z):0;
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
  console.log('Smrti:',deaths.length?deaths.join('; '):'žádné');
  console.log('Konec:',JSON.stringify({day:end.day,sytost:end.sytost|0,zdravi:end.zdravi|0,inv:end.inv,d2:end.d2}));
  assert.deepEqual(errors,[]);
  console.log(`PASS samostatný hráč došel do ${end.day}. dne za ${((Date.now()-t0)/60000).toFixed(1)} min, smrtí ${deaths.length}`);
 }catch(e){console.log('Průběh (s, fáze, rada):');for(const r of log)console.log(' ',r.join(' | '));console.log('Smrti:',deaths.join('; ')||'žádné');console.log('Poslední kliknutí:',clicks.slice(-14).join(' > '));console.log('Chyby stránky:',errors.join('\n')||'žádné');throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
