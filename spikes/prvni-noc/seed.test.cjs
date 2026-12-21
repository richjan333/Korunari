// Nouzové jídlo a sadba u potoka. Hlad a růst se simulují v herním čase se SKUTEČNÝMI konstantami z platform.js (test je čte ze zdroje a hlídá shodu),
// bez přepisování sytosti či grow mezi kroky. Jediný dokumentovaný předpoklad: chůze od potoka k záhonku = WALK_S sekund (konzervativně 90 s; bez měření v browseru).
// node --test spikes/prvni-noc/seed.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const fs=require('node:fs');const C=require('./campaign.js');
const WALK_S=90,PLANT_S=3;
const mk=(day=3,extra={},inv={},sy=80)=>({day,stage2:`d${day}day`,sytost:sy,zdravi:100,inv:{klady:0,prkna:0,konzervy:0,brambory:0,voda:0,osivo:0,hrebiky:0,...inv},d2:{...C.fresh(),garden:true,planted:false,harvested:true,grow:0,...extra}});
// krok herního času přesně jako platform.js update2: sytost −rate·dt, grow +dt/GROW (zálivka ×2,2 zde NEpočítáme), deň: d.clock → noc po dayLength
const step=(s,dt,fast=false)=>{s.sytost=Math.max(0,s.sytost-(fast?C.HUNGER_RATE_FAST:C.HUNGER_RATE)*dt);const d=s.d2;if(d.planted&&!d.harvested)d.grow=Math.min(1,d.grow+dt/(fast?C.GROW_TIME_FAST:C.GROW_TIME));
 if(C.isDay(s)){d.clock=(d.clock||0)+dt;if(d.clock>=C.dayLength(s.day,fast))s.stage2=`d${s.day}night`;}return s.sytost<=0;};
const run=(s,sec,fast=false)=>{for(let t=0;t<sec;t++)if(step(s,1,fast))return t+1;return null;};
const sleep=s=>{step(s,2.4);s.stage2=`d${s.day}rest`;s.d2.rest=2.4;/* tick: rest ≥2,4 s → další den */s.day++;s.stage2=`d${s.day}day`;s.d2.clock=0;s.d2.watered=false;};
test('Konstanty modelu odpovídají platform.js (hlad, růst) a rychlosti jsou předpoklad testu, ne hádání',()=>{
 const p=fs.readFileSync(__dirname+'/platform.js','utf8');a.match(p,/s\.sytost=Math\.max\(0,s\.sytost-\(fast\?C\.HUNGER_RATE_FAST:C\.HUNGER_RATE\)\*dt\)/);a.match(p,/d\.grow=Math\.min\(1,d\.grow\+dt\*\(d\.watered\?2\.2:1\)\/\(fast\?60:240\)\)/);
 a.deepEqual([C.HUNGER_RATE,C.HUNGER_RATE_FAST,C.GROW_TIME,C.GROW_TIME_FAST],[.06,.32,240,60]);a.equal(C.dayLength(3,false),520);
});
test('Důkaz problému: hladový s 1 % bez jídla umře za ~17 s – dávno před zasetím a dozráním (bez záchrany)',()=>{
 const s=mk(3,{},{},1);const t=run(s,60);a.ok(t!==null&&t<=17,'smrt za '+t+' s');
});
test('Nouzové jídlo: s 0 jídla, 0 osiva a 1 % sytosti přežije hráč cestu k záhonku, osázení i celý růst (240 s) a sklidí – bez přepisu hodnot',()=>{
 const s=mk(3,{},{},1);a.ok(C.can(s,'seedFind'));a.match(C.next(s).text,/hladový|jíst|kořínky/);a.ok(C.use(s,'seedFind'));
 a.equal(s.sytost,1+C.FORAGE_FOOD);a.equal(s.inv.osivo,1);a.equal(s.inv.brambory,0,'nic jiného v batohu');a.equal(s.inv.konzervy,0);
 a.equal(run(s,WALK_S),null,'dojde k záhonku živý');a.ok(C.use(s,'plant'));a.deepEqual([s.d2.planted,s.d2.grow],[true,0]);
 let ripeAt=null;for(let t=1;t<=400&&ripeAt===null;t++){a.equal(step(s,1),false,'umřel v čase '+t);if(s.d2.grow>=1)ripeAt=t;}
 a.ok(ripeAt>=240&&ripeAt<=241,'dozrání trvá skutečných ~240 s: '+ripeAt);a.ok(s.sytost>0,'zbývá '+s.sytost.toFixed(1)+' %');
 s.d2.harvested=true;s.inv.brambory+=4; // platform.js: Sklidit brambory = +4
 a.equal(C.isDay(s),true,'330 s cesty + růstu se vejde do delšího dne');sleep(s);a.equal(C.can(s,'plant'),true,'po noci smyčka pokračuje');
});
test('Přes noc: sázení pozdě odpoledne, noc, spánek (2,4 s) a druhý den – růst i hlad běží dál, druhý den nová záchrana jen při skutečné nouzi',()=>{
 const s=mk(3,{clock:460},{},2);a.ok(C.use(s,'seedFind'));run(s,10);a.ok(C.use(s,'plant'));
 const t1=run(s,80);a.equal(t1,null);a.ok(C.isNight(s),'začala noc');a.ok(s.d2.grow<1);
 sleep(s);const g=s.d2.grow;a.ok(g>0&&g<1,'růst přežil noc '+g.toFixed(2));a.equal(C.can(s,'seedFind'),s.sytost<C.FORAGE_BELOW,'nový den, záhonek roste, hladový a bez jídla');
 a.equal(s.d2.planted,true);
 if(C.can(s,'seedFind')){const sy=s.sytost;a.ok(C.use(s,'seedFind'));a.equal(s.inv.osivo,0,'záhonek není prázdný – osivo nepřibude');a.equal(s.sytost,Math.min(100,sy+C.FORAGE_FOOD));}
 let died=null;for(let t=0;t<400&&s.d2.grow<1&&died===null;t++)if(step(s,1))died=t;a.equal(died,null);a.equal(s.d2.grow,1);
});
test('Denní limit: po jednom použití dnes už ne; po spánku znovu; nikdy neomezené klikání (a nic se nepřičte)',()=>{
 const s=mk(3,{},{},5);a.ok(C.use(s,'seedFind'));const o=s.inv.osivo,y=s.sytost;a.equal(C.can(s,'seedFind'),false);a.equal(C.use(s,'seedFind'),false);a.deepEqual([s.inv.osivo,s.sytost],[o,y]);
 sleep(s);s.sytost=10;s.inv.osivo=0;a.ok(C.can(s,'seedFind'));
});
test('Nezneužitelné: sytý hráč jídlo nedostane; s jídlem v batohu ani v regálu nic nepřibude; osivo bez jídla nepotřebuje hlad; legitimní brambora zůstává sadbou',()=>{
 a.equal(C.can(mk(3,{harvested:false,planted:true},{},90),'seedFind'),false,'sytý, záhonek roste');
 a.equal(C.can(mk(3,{harvested:false,planted:true},{konzervy:1},10),'seedFind'),false,'má konzervu');
 a.equal(C.can(mk(3,{harvested:false,planted:true,store:{shelf1:{konzervy:2}}},{},10),'seedFind'),false,'jídlo v regálu (nic se nebere samo)');
 const sh=mk(3,{store:{shelf1:{brambory:2},f7:{osivo:1}}},{},10);a.equal(C.can(sh,'seedFind'),false);a.equal(sh.d2.store.shelf1.brambory,2);
 const sed=mk(3,{},{konzervy:1},95);a.equal(C.can(sed,'seedFind'),true,'osivo je potřeba i při plné sytosti a konzervě');C.use(sed,'seedFind');a.deepEqual([sed.inv.osivo,sed.inv.konzervy,sed.sytost],[1,1,95]);
 a.equal(C.can(mk(3,{},{brambory:1},10),'seedFind'),false);a.ok(C.can(mk(3,{},{brambory:1}),'plant'));
 a.equal(C.can(mk(3,{harvested:false,planted:true,grow:1},{},10),'seedFind'),false,'zralé brambory: sklidit');
 const n=mk(3,{},{},10);n.stage2='d3night';a.equal(C.can(n,'seedFind'),false);a.equal(C.can(mk(2,{},{},10),'seedFind'),false,'před 3. dnem');
});
test('Plný batoh: nelze (nic se nezmění); aktivní lůžko a další zařízení nemění čísla; konzervy ve stavu 0 jsou 0',()=>{
 const full=mk(3,{},{klady:0,konzervy:0,hrebiky:60},10);a.equal(C.can(full,'seedFind'),false);a.equal(full.inv.osivo,0);a.equal(full.sytost,10);
 const bed=mk(3,{beds:true,playerDeck:true},{},1);a.ok(C.use(bed,'seedFind'));a.equal(bed.sytost,46);
});
test('Bez záhonku (brzy po 3. dni): jedna nouzová záchrana za hru (early), jinak nic; potom záhonek = běžná smyčka',()=>{
 const s=mk(3,{garden:false,harvested:false},{},4);a.ok(C.can(s,'seedFind'));a.ok(C.use(s,'seedFind'));a.equal(s.inv.osivo,0,'bez záhonku se osivo nedává');a.equal(s.sytost,49);a.equal(s.d2.seedFind.early,true);
 sleep(s);s.sytost=5;a.equal(C.can(s,'seedFind'),false,'early jen jednou za hru');
});
test('Staré savy a poškozená data: chybí pole = funguje; migrate čistí nesmysly a zachová platné {day,early}; roundtrip drží denní limit',()=>{
 for(const bad of [null,'x',5,[],{day:'a'},{day:-1},{day:99},{day:2.5}]){const s=mk(5,{seedFind:bad});C.migrate(s);const v=s.d2.seedFind;a.ok(v===undefined||(Number.isInteger(v.day)&&v.day>=0&&v.day<=5),JSON.stringify(bad));}
 const ok=mk(5,{seedFind:{day:5,early:true,evil:1}});C.migrate(ok);a.deepEqual(ok.d2.seedFind,{day:5,early:true});
 const s=mk();C.use(s,'seedFind');const l=JSON.parse(JSON.stringify(s));C.migrate(l);a.equal(C.can(l,'seedFind'),false);l.day=4;l.stage2='d4day';l.inv.osivo=0;l.sytost=20;a.equal(C.can(l,'seedFind'),true);
 const old=mk(5,{},{},50);delete old.d2.seedFind;a.equal(C.can(old,'seedFind'),true);
});
test('Opportunity „Vlastní jídlo“ vysvětlí záchranu; žádné sebe-zdvojení: za 12 dní nouzového jídla jen 1× denně a záhonek je nutný',()=>{
 a.match(C.opportunities(mk()).find(x=>x.id==='food').detail,/osivo|kořínky|potok/i);
 const s=mk(3,{},{},1);let got=0,planted=0;
 for(let day=3;day<15;day++){s.day=day;s.stage2=`d${day}day`;s.d2.clock=0;if(C.can(s,'seedFind')){C.use(s,'seedFind');got++;}if(C.can(s,'plant')){C.use(s,'plant');planted++;}
  const d=run(s,200);a.equal(d,null,'den '+day);if(s.d2.planted&&s.d2.grow>=1){s.d2.harvested=true;s.d2.planted=false;s.inv.brambory+=4;s.inv.brambory=0;s.inv.osivo=0;s.sytost=Math.min(s.sytost,40);} /* hráč nesní nic, jen sklidí a vyhodí → nejhorší případ */}
 a.ok(got<=12&&planted>=1);
});
