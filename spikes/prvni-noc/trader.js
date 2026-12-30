'use strict';
// Pocestný obchodník: odbyt přebytků. Čistá pravidla bez scény; stav v s.d2.trader = {day, used:{id:počet}} (denní limity).
// Přijde 6. den a pak každý třetí den, pevný rozvrh bez náhody; stojí přes den na zemi u žebříku, večer odejde.
// Ekonomika: dává se jen to, co lze sbírat a vyrábět (prkna, klády, brambory), a nic z toho obchodník nevydává,
// takže žádný řetěz výměn se nemůže vrátit na začátek. Hlídá to trader.test.cjs.
(() => {
 const isNode=typeof module!=='undefined',CM=()=>isNode?require('./campaign.js'):window.Campaign;
 const FIRST_DAY=6,EVERY=3;
 // Na zemi mezi žebříkem a lesem: mimo místo příchozích, hromady klád, kabely od kola i cestu ke kůlně. Nemá kolizi.
 const POS=[-.9,0,5.9];
 const LOOK={tint:0x8c4a2f,hair:0x6d6a63,scale:1.02};
 const NAMES={prkna:'Prkna',klady:'Klády',brambory:'Brambory',konzervy:'Konzervy',osivo:'Osivo',hrebiky:'Hřebíky',soucastky:'Součástky',plachty:'Plachta',kabel:'Kabel (m)'};
 const offer=(id,give,n,get,m,limit)=>Object.freeze({id,give,giveN:n,get,getN:m,limit});
 const OFFERS=Object.freeze([offer('nails','prkna',3,'hrebiky',4,3),offer('nailsLog','klady',4,'hrebiky',5,2),offer('cable','prkna',8,'kabel',6,2),
  offer('parts','klady',8,'soucastky',1,2),offer('partsPlank','prkna',14,'soucastky',1,2),offer('tarp','prkna',12,'plachty',1,1),
  offer('cans','brambory',4,'konzervy',2,2),offer('seed','brambory',2,'osivo',3,2)]);
 // Nabídka se při každé návštěvě střídá (tři sady po pěti).
 const SETS=[['nails','parts','tarp','cans','seed'],['nailsLog','cable','partsPlank','cans','tarp'],['nails','cable','parts','tarp','seed']];
 const byId=id=>OFFERS.find(o=>o.id===id)||null;
 const obj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const fin=v=>Number.isFinite(v)&&v>0?v:0;
 const visitDay=day=>Number.isInteger(day)&&day>=FIRST_DAY&&(day-FIRST_DAY)%EVERY===0;
 const nextDay=day=>!Number.isInteger(day)||day<=FIRST_DAY?FIRST_DAY:FIRST_DAY+Math.ceil((day-FIRST_DAY)/EVERY)*EVERY;
 const offersFor=day=>visitDay(day)?SETS[((day-FIRST_DAY)/EVERY)%SETS.length].map(byId):[];
 const present=s=>!!(s&&obj(s.d2)&&visitDay(s.day)&&/day$/.test(s.stage2||'')&&!s.d2dead);
 const fresh=()=>({day:null,used:{}});
 // Vrací vždy novou zkontrolovanou kopii; včerejší nebo poškozený záznam = čisté limity.
 function clean(raw,day){const b=fresh();if(!obj(raw)||!Number.isInteger(day)||raw.day!==day||!obj(raw.used))return b;
  b.day=day;for(const o of OFFERS){const n=raw.used[o.id];if(Number.isInteger(n)&&n>0)b.used[o.id]=Math.min(o.limit,n);}return b;}
 function ensure(s){if(!obj(s?.d2))return null;return s.d2.trader=clean(s.d2.trader,s.day);}
 function migrate(s){if(obj(s?.d2)&&s.d2.trader!==undefined)s.d2.trader=clean(s.d2.trader,s.day);return s;}
 const left=(s,o)=>o.limit-(clean(s?.d2?.trader,s?.day).used[o.id]||0);
 function check(s,id){const o=byId(id),no=reason=>({ok:false,reason});
  if(!o)return no('Takovou výměnu neznám.');
  if(!present(s))return no('Obchodník tu teď není.');
  if(!offersFor(s.day).includes(o))return no('Tohle dnes nenabízí.');
  if(left(s,o)<=0)return no('Dnes už vyprodáno.');
  const have=fin(s.inv?.[o.give]);if(have<o.giveN)return no(`Chybí ti: ${NAMES[o.give].toLowerCase()} ${have}/${o.giveN}.`);
  const {pack}=CM(),inv={...s.inv};for(const k of Object.keys(pack.w))inv[k]=fin(inv[k]);
  const before=pack.load(inv);inv[o.give]=have-o.giveN;inv[o.get]=fin(inv[o.get])+o.getN;const after=pack.load(inv);
  // Přetížený batoh smí obchodovat jen tak, že se neztíží.
  if(after>pack.cap+1e-9&&after>before+1e-9)return no('Batoh je plný – nejdřív něco ulož do regálu.');
  return {ok:true,reason:'',offer:o};}
 function apply(s,id){const c=check(s,id);if(!c.ok)return c;const o=c.offer,t=ensure(s);
  t.day=s.day;s.inv[o.give]=fin(s.inv[o.give])-o.giveN;s.inv[o.get]=fin(s.inv[o.get])+o.getN;t.used[o.id]=(t.used[o.id]||0)+1;
  return {ok:true,reason:'',offer:o};}
 function status(s){const day=s?.day;
  return {present:present(s),nextDay:nextDay(day),offers:present(s)?offersFor(day).map(o=>{const c=check(s,o.id);
   return {...o,have:fin(s.inv?.[o.give]),left:left(s,o),ok:c.ok,reason:c.reason};}):[]};}
 const morning=s=>s&&obj(s.d2)&&visitDay(s.day)?'Pod žebříkem se zastavil pocestný obchodník. Večer půjde dál.':null;
 const api={FIRST_DAY,EVERY,POS,LOOK,NAMES,OFFERS,SETS,byId,visitDay,nextDay,offersFor,present,fresh,ensure,migrate,check,apply,status,morning};
 if(isNode)module.exports=api;else window.Trader=api;
})();
