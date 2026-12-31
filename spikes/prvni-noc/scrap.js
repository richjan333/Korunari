'use strict';
// Šrot u cesty ke kůlně (opakovatelný dobrovolný zdroj hřebíků, součástek a plachet) + večerní světlušky. Čistá pravidla bez scény.
// Ekonomika: kůlna a dodávka dávají zásoby jednou; tady je denní, omezená a za cenu cesty (hlad + čas + krysy na zemi). Nic nevzniká z ničeho:
// tabulka lootFor je jediný zdroj, každé místo se dá probrat 1× za herní den, stav je v s.d2.scrap (ukládá se se hrou, reload nic nezdvojí).
(() => {
 const isNode=typeof module!=='undefined',CM=()=>isNode?require('./campaign.js'):window.Campaign;
 const UNLOCK_DAY=5,TARP_DAY=3,HUNGER_COST=6,MIN_SYTOST=20,GLOW_HEAL=40,GLOW_POS=[-2.9,3.2,-.8],NOTE='Šrot se obnovuje jednou za den; cesta stojí hlad a po zemi tě mohou najít krysy.';
 // Místa jsou na koridoru výpravy ke kůlně (v okolí 2,3 m žádný strom), čím dál, tím lepší nález.
 const SITES=[{id:'near',name:'Rezavý plot u cesty',pos:[-7.5,0,13],text:'Za plotem se válí rezavé bedny a zbytky plachet. Ze spár trčí ohnuté hřebíky.'},
  {id:'mid',name:'Vrak vozíku v kapradí',pos:[-12.5,0,23.5],text:'Ve zbytcích vozíku zůstaly šrouby, matice a pár použitelných hřebíků.'},
  {id:'far',name:'Zřícený přístřešek',pos:[-19.5,0,33],text:'Pod spadlou střechou je nářadí, hřebíky a zbytky plátna.'}];
 const LOOT={near:d=>({hrebiky:2+(d%2===0?1:0),plachty:1,srot:1}),mid:d=>({hrebiky:3+(d%3===1?1:0),soucastky:d%4===0?1:0,srot:1}),far:d=>({hrebiky:3+(d%2===1?1:0),soucastky:d%5===2?1:0,plachty:d%6===0?1:0,srot:2})};
 // Šrot je těžký: vezme se jen tolik kusů, kolik se po ostatním nálezu vejde do batohu; zbytek nikdy nezablokuje hřebíky ani plachtu.
 const fitScrap=(inv,loot)=>{const {srot=0,...rest}=loot;if(!srot)return loot;const C=CM(),i={...inv};for(const [k,n] of Object.entries(rest))i[k]=fin(i[k])+n;const n=Math.max(0,Math.min(srot,Math.floor((C.pack.cap-C.pack.load(i)+1e-9)/C.pack.w.srot)));return n?{...rest,srot:n}:rest;};
 const lootFor=(id,day)=>{const f=LOOT[id];if(!f||!Number.isInteger(day))return {};const o=f(day),r={};for(const k of Object.keys(o))if(o[k]>0)r[k]=o[k];return r;};
 const fin=v=>Number.isFinite(v)&&v>0?v:0,ph=s=>/(day|night|rest)$/.exec(s.stage2||'')?.[1];
 const done=(s,id)=>{const sc=s.d2?.scrap;return !!(sc&&sc.day===s.day&&sc.found&&sc.found[id]===true);};
 const unlocked=s=>!!(s&&s.d2&&Number.isInteger(s.day)&&s.day>=TARP_DAY);
 const available=(s,id)=>unlocked(s)&&(id==='near'||(s.day>=UNLOCK_DAY&&s.d2.shed));
 function check(s,id){const site=SITES.find(x=>x.id===id);if(!site)return {ok:false,reason:'Takové místo neznám.'};
  if(!s||!s.d2)return {ok:false,reason:'Hra ještě neběží.'};
  if(!(s.day>=TARP_DAY))return {ok:false,reason:'Šrot u cesty bude dostupný až od 3. dne.'};
  if(!available(s,id))return {ok:false,reason:'Další šrot je dostupný po nalezení lesní kůlny od 5. dne.'};
  if(ph(s)!=='day')return {ok:false,reason:'Šrot se probírá jen ve dne; v noci je venku nebezpečno.'};
  if(s.d2dead)return {ok:false,reason:'Teď ne.'};
  if(done(s,id))return {ok:false,reason:`${site.name}: dnes už prohledáno. Zítra tu zase něco bude.`};
  if(!(s.sytost-HUNGER_COST>=MIN_SYTOST))return {ok:false,reason:`Máš příliš velký hlad (probírání stojí ${HUNGER_COST} % sytosti). Nejdřív se najez.`};
  const C=CM(),inv={...(s.inv||{})},L=lootFor(id,s.day);for(const k of Object.keys(inv))inv[k]=fin(inv[k]);inv.hrebiky=(inv.hrebiky||0)+(L.hrebiky||0);
  if(C.pack.load(inv)>C.pack.cap+1e-9)return {ok:false,reason:'Batoh je plný – ulož hřebíky nebo jídlo do regálu a vrať se.'};
  return {ok:true,loot:fitScrap({...inv,hrebiky:inv.hrebiky-(L.hrebiky||0)},L),left:L.srot||0,site};}
 function apply(s,id){const c=check(s,id);if(!c.ok)return c;s.inv=s.inv||{};for(const k of Object.keys(s.inv))s.inv[k]=fin(s.inv[k])||(typeof s.inv[k]==='number'&&k!=='hrebiky'?s.inv[k]:0);
  for(const [k,n] of Object.entries(c.loot))s.inv[k]=fin(s.inv[k])+n;s.sytost-=HUNGER_COST;
  const sc=s.d2.scrap;if(!sc||sc.day!==s.day)s.d2.scrap={day:s.day,found:{}};s.d2.scrap.found[id]=true;
  const parts=[];for(const [k,n] of Object.entries(c.loot))parts.push(`${n} ${({hrebiky:n===1?'hřebík':n<5?'hřebíky':'hřebíků',soucastky:n===1?'součástka':n<5?'součástky':'součástek',plachty:n===1?'plachta':n<5?'plachty':'plachet',srot:NAMES.srot(n)})[k]}`);
  return {ok:true,loot:c.loot,site:c.site,text:`${c.site.text} Našel jsi: ${parts.join(', ')}.${(c.loot.srot||0)<c.left?' Zbytek šrotu už neuneseš.':''}`};}
 const status=s=>unlocked(s)?SITES.filter(x=>available(s,x.id)).map(x=>({id:x.id,name:x.name,pos:x.pos,done:done(s,x.id)})):[];
 // ---------- východní les: čtyři dobrovolná místa daleko od základny ----------
 // Každé se obnovuje jednou za `every` dní; odměna je malá, cesta tam a zpět je 60 až 100 m. Stav je s.d2.les={id: den posledního nálezu}.
 const FOREST=[{id:'boruvky',name:'Borůvková mýtina',verb:'Natrhat borůvky',where:'východně od základny',pos:[29,0,11],every:2,eat:10,hunger:0,loot:{},text:'Keříky jsou plné. Jíš rovnou z hrsti a máš modré prsty.'},
  {id:'posed',name:'Spadlý posed',verb:'Rozebrat spadlý posed',where:'za borůvkovou mýtinou',pos:[37.6,0,22.4],every:3,hunger:6,loot:{klady:2,hrebiky:2},text:'Nohy posedu jsou ještě zdravé. Dvě klády neseš, hřebíky jdou vytáhnout.'},
  {id:'koryto',name:'Vyschlé koryto se šrotem',verb:'Prohledat vyschlé koryto',where:'jihovýchodně, kde se pěšina vrací k potoku',pos:[27.4,0,34],every:3,hunger:6,loot:{hrebiky:3,soucastky:1,srot:2},text:'Voda sem kdysi nanesla korbu, pneumatiky a sud. Něco z toho se dá odšroubovat.'},
  {id:'autobus',name:'Opuštěný autobus',verb:'Prohledat autobus',where:'na staré silnici severovýchodně',pos:[36.8,0,-1.5],every:4,hunger:8,loot:{soucastky:1,konzervy:1},text:'Stejná linka, jakou jezdil Libor. Pod sedadlem zůstala konzerva a palubní deska má ještě šrouby.'}];
 const lesLast=(s,id)=>{const v=s.d2?.les?.[id];return Number.isInteger(v)&&v>=0&&v<=s.day?v:null;};
 const lesWait=(s,x)=>{const l=lesLast(s,x.id);return l===null?0:Math.max(0,l+x.every-s.day);}; // kolik dní zbývá do obnovy
 function forestCheck(s,id){const x=FOREST.find(x=>x.id===id);if(!x)return {ok:false,reason:'Takové místo neznám.'};
  if(!s||!s.d2)return {ok:false,reason:'Hra ještě neběží.'};
  if(!unlocked(s))return {ok:false,reason:'Do východního lesa se vyplatí jít až od 3. dne.'};
  if(ph(s)!=='day')return {ok:false,reason:'Do východního lesa jen ve dne; v noci je venku nebezpečno.'};
  if(s.d2dead)return {ok:false,reason:'Teď ne.'};
  const w=lesWait(s,x);if(w)return {ok:false,reason:`${x.name}: teď tu nic není. Vrať se ${w===1?'zítra':`za ${w} dny`}.`};
  if(x.eat&&!(s.sytost<=100-x.eat))return {ok:false,reason:'Teď nemáš hlad. Borůvky počkají.'};
  if(x.hunger&&!(s.sytost-x.hunger>=MIN_SYTOST))return {ok:false,reason:`Máš příliš velký hlad (práce tu stojí ${x.hunger} % sytosti). Nejdřív se najez.`};
  const C=CM(),inv={};for(const k of Object.keys(s.inv||{}))inv[k]=fin(s.inv[k]);for(const [k,n] of Object.entries(x.loot))if(k!=='srot')inv[k]=(inv[k]||0)+n;
  if(Object.keys(x.loot).length&&C.pack.load(inv)>C.pack.cap+1e-9)return {ok:false,reason:'Batoh je plný – ulož hřebíky nebo jídlo do regálu a vrať se.'};
  return {ok:true,site:x,loot:fitScrap(s.inv||{},x.loot)};}
 const NAMES={srot:n=>n===1?'kus šrotu':n<5?'kusy šrotu':'kusů šrotu',klady:n=>n===1?'kláda':n<5?'klády':'klád',hrebiky:n=>n===1?'hřebík':n<5?'hřebíky':'hřebíků',soucastky:n=>n===1?'součástka':n<5?'součástky':'součástek',konzervy:n=>n===1?'konzerva':n<5?'konzervy':'konzerv'};
 const reward=x=>x.eat?`+${x.eat} % sytosti`:Object.entries(x.loot).map(([k,n])=>`${n} ${NAMES[k](n)}`).join(', ');
 function forestApply(s,id){const c=forestCheck(s,id);if(!c.ok)return c;const x=c.site;s.inv=s.inv||{};
  for(const [k,n] of Object.entries(c.loot))s.inv[k]=fin(s.inv[k])+n;s.sytost=Math.min(100,s.sytost+(x.eat||0)-x.hunger);
  const l=s.d2.les;if(!l||typeof l!=='object'||Array.isArray(l))s.d2.les={};s.d2.les[id]=s.day;
  return {ok:true,site:x,loot:c.loot,text:x.eat?`${x.text} (+${x.eat} % sytosti)`:`${x.text} Neseš: ${reward({loot:c.loot})}.${(c.loot.srot||0)<(x.loot.srot||0)?' Zbytek šrotu už neuneseš.':''}`};}
 const forest=s=>unlocked(s)?FOREST.map(x=>({id:x.id,name:x.name,verb:x.verb,where:x.where,pos:x.pos,every:x.every,reward:reward(x),wait:lesWait(s,x)})):[];
 // Nejbližší dnes neprobrané místo, kde je něco z chybějících věcí (pro rady a značku); null = dnes už nikde.
 const find=(s,need)=>{const x=SITES.find(x=>check(s,x.id).ok&&need.some(k=>lootFor(x.id,s.day)[k]>0));return x?{key:'scrap:'+x.id,name:x.name}:null;};
 // Světlušky: od 5. dne každou třetí noc na okraji dílny; pozorování léčí a nic nestojí. Zbytek je jen atmosféra.
 const glowDay=day=>Number.isInteger(day)&&day>=UNLOCK_DAY&&(day-UNLOCK_DAY)%3===0;
 const glow=s=>{const g=s?.d2?.glow,ok=!!(s&&s.d2&&glowDay(s.day)&&ph(s)==='night'&&!s.d2dead&&!(g&&g.day===s.day));return {available:ok,seen:g&&Number.isInteger(g.seen)?g.seen:0,pos:GLOW_POS};};
 function watch(s){if(!glow(s).available)return {ok:false,reason:'Dnes večer tu žádné světlušky nejsou.'};const g=s.d2.glow;s.d2.glow={day:s.day,seen:Math.min(9999,(g&&Number.isInteger(g.seen)?g.seen:0)+1)};
  s.zdravi=Math.min(100,fin(s.zdravi)+GLOW_HEAL);return {ok:true,text:'Z mechu se zvedají světélka. Chvíli jen sedíš a díváš se. Dýchá se líp.'};}
 function migrate(s){const d=s?.d2;if(!d||typeof d!=='object')return;
  const sc=d.scrap;if(sc!==undefined){let keep=null;if(sc&&typeof sc==='object'&&!Array.isArray(sc)&&Number.isInteger(sc.day)&&sc.day>=0&&sc.day===s.day&&sc.found&&typeof sc.found==='object'&&!Array.isArray(sc.found)){const f={};for(const x of SITES)if(sc.found[x.id]===true)f[x.id]=true;keep={day:sc.day,found:f};}if(keep)d.scrap=keep;else delete d.scrap;}
  const l=d.les;if(l!==undefined){const keep={};if(l&&typeof l==='object'&&!Array.isArray(l))for(const x of FOREST)if(Number.isInteger(l[x.id])&&l[x.id]>=0&&l[x.id]<=s.day)keep[x.id]=l[x.id];if(Object.keys(keep).length)d.les=keep;else delete d.les;}
  const g=d.glow;if(g!==undefined){if(g&&typeof g==='object'&&Number.isInteger(g.day)&&g.day>=0&&Number.isInteger(g.seen)&&g.seen>=0)d.glow={day:g.day,seen:Math.min(9999,g.seen)};else delete d.glow;}}
 const api={FOREST,forest,forestCheck,forestApply,SITES,UNLOCK_DAY,HUNGER_COST,MIN_SYTOST,GLOW_HEAL,GLOW_POS,NOTE,lootFor,check,apply,find,status,glow,glowDay,watch,migrate,unlocked};
 if(isNode)module.exports=api;else window.Scrap=api;
})();
