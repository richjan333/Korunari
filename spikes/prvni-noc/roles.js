'use strict';
// Role obyvatel: hráč dá každému členovi jednu práci a osada pak část denní rutiny zvládne sama. Čistá pravidla bez scény.
// Stav je s.d2.roles = {by:{id:role}, day, last:{id:{role,n,note}}}. Účinek proběhne jednou za ráno (day se ukládá, načtení ho nezopakuje).
// Všechno jde ze skutečných zásob: jídlo a sadba jen ze společných regálů, nikdy z batohu hráče. Marta svou práci nemění.
(() => {
 const isNode=typeof module!=='undefined';
 const CM=()=>isNode?require('./campaign.js'):window.Campaign,COM=()=>isNode?require('./community.js'):window.Community,VC=()=>isNode?require('./vera-cook.js'):window.VeraCook; // líně kvůli kruhové závislosti
 const ROLES=Object.freeze({drevo:'Dřevo',kuchyne:'Kuchyně',zahrada:'Zahrada',hlidka:'Hlídka',volno:'Volno'}),IDS=Object.keys(ROLES);
 const SKILLED={jirka:'drevo',bohous:'drevo',vera:'kuchyne',ruzena:'zahrada',ota:'hlidka',lenka:'hlidka'};
 const CHILD='kaja',CHILD_ROLES=['kuchyne','zahrada','volno'];
 const LOW_MOOD=40,LOGS_PER_POWER=2,GUARD_MAX=2,HARVEST=4;
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null;
 const count=v=>Number.isSafeInteger(v)&&v>0?v:0;
 const known=id=>typeof id==='string'&&!!COM().byId(id);
 const members=s=>{const m=s?.d2?.community?.members;return Array.isArray(m)?m.filter(x=>x&&known(x.id)):[];};
 const rolesFor=id=>id===CHILD?CHILD_ROLES:IDS;
 const defaultRole=id=>id==='jirka'?'drevo':'volno';
 const allowed=(id,r)=>typeof r==='string'&&rolesFor(id).includes(r);
 const plural=(n,a,b,c)=>`${n} ${n===1?a:n>1&&n<5?b:c}`;

 function clean(raw,day){const r=obj(raw),d={by:{},day:null,last:{}};if(!r)return d;
  for(const [id,v] of Object.entries(obj(r.by)||{}))if(known(id)&&allowed(id,v))d.by[id]=v;
  // Nečitelný den = dnešek už proběhl; raději nic, než dvakrát.
  if(r.day!=null)d.day=Number.isInteger(r.day)&&r.day>0&&r.day<=day?r.day:day;
  for(const [id,v] of Object.entries(obj(r.last)||{}))if(known(id)&&obj(v)&&allowed(id,v.role))d.last[id]={role:v.role,n:Math.min(99,count(v.n)),note:typeof v.note==='string'?v.note.slice(0,80):''};
  return d;}
 const dayOf=s=>Number.isInteger(s?.day)&&s.day>0?s.day:1;
 function ensure(s){if(!obj(s?.d2))return null;const c=clean(s.d2.roles,dayOf(s));return obj(s.d2.roles)?Object.assign(s.d2.roles,c):s.d2.roles=c;}
 function migrate(s){if(obj(s?.d2)&&s.d2.roles!==undefined)s.d2.roles=clean(s.d2.roles,dayOf(s));return s;}
 const roleOf=(s,id)=>{const r=obj(s?.d2?.roles?.by)?.[id];return allowed(id,r)?r:defaultRole(id);};
 // Sběr nebo lov zadaný v rozhovoru (food-work.js) má přednost: jeden člověk dělá jednu práci.
 const foodJob=(s,id)=>s?.d2?.foodWork?.[id]?.job||null;
 // Nemocný (depot.js) odpočívá: role mu zůstane, jen ji nedělá.
 const DEP=()=>isNode?require('./depot.js'):window.Depot,ill=(s,id)=>!!DEP()?.sick(s,id);
 const active=(s,id)=>foodJob(s,id)||ill(s,id)?null:roleOf(s,id);
 const hungry=(s,id)=>count(s?.d2?.community?.foodHunger?.[id])>0;
 const weak=(s,id)=>hungry(s,id)||COM().moodOf(s,id)<LOW_MOOD;
 const skilled=(id,role)=>SKILLED[id]===role;
 // Výkon 1–3: běžně 2, se správnou dovedností o 1 víc, hladový nebo nespokojený o 1 míň.
 const power=(s,id,role=roleOf(s,id))=>2+(skilled(id,role)?1:0)-(weak(s,id)?1:0);
 const logCap=(s,id)=>power(s,id,'drevo')*LOGS_PER_POWER;
 // Hlídka: 1 bod, s dovedností 2, hladový nebo nespokojený o bod míň; celá osada nejvýš 2.
 const guard=s=>{const n=Math.min(GUARD_MAX,members(s).reduce((n,m)=>n+(active(s,m.id)==='hlidka'?power(s,m.id,'hlidka')-1:0),0));return n?n+(DEP()?.watch(s)||0):0;}; // bod navíc za mlčení o Otovi

 function assign(s,id,role){
  if(!members(s).some(m=>m.id===id))return {ok:false,reason:'Ten člověk v osadě není.'};
  if(!allowed(id,role))return {ok:false,reason:'Tuhle práci dělat nemůže.'};
  const w=s.d2.foodWork?.[id];if(w?.cargo)return {ok:false,reason:'Nejdřív musí donést jídlo do regálu.'};
  const d=ensure(s);if(w)w.job=null;
  if(d.by[id]!==role){d.by[id]=role;delete d.last[id];}
  return {ok:true,reason:''};}

 const EFFECT={
  drevo:(s,id)=>`Přes den nosí klády, nejvýš ${logCap(s,id)}.`,
  kuchyne:(s,id)=>`Ráno uvaří až ${plural(power(s,id,'kuchyne'),'porci','porce','porcí')} z brambor v regálech. Topí jednou kládou.`,
  zahrada:(s,id)=>`Ráno zvládne ${plural(power(s,id,'zahrada'),'úkon','úkony','úkonů')}: sklidit, osázet, zalít.`,
  hlidka:(s,id)=>{const n=power(s,id,'hlidka')-1;return n?`V noci hlídá u žebříku: obrana +${n}.`:'Na hlídce usíná: obrana +0.';},
  volno:(s,id)=>id==='vera'?'Sama upeče jednu bramboru denně.':'Bez úkolu.'};
 const describe=(s,id,role=roleOf(s,id))=>EFFECT[role](s,id)+(role!=='volno'&&weak(s,id)?` ${hungry(s,id)?'Má hlad':'Je bez nálady'}, pracuje hůř.`:'');
 const DONE={kuchyne:n=>plural(n,'porce','porce','porcí'),drevo:n=>plural(n,'kláda','klády','klád')};
 function lastText(s,id){const l=s?.d2?.roles?.last?.[id];if(!l||s.d2.roles.day!==s.day||l.role!==active(s,id))return '';
  const did=l.n&&DONE[l.role]?DONE[l.role](l.n):l.role==='zahrada'&&l.n?l.note:'';return did?`${l.role==='drevo'?'Včera':'Dnes'}: ${did}.`:l.note?`Dnes nic: ${l.note}.`:'';}
 const status=s=>members(s).map(m=>{const id=m.id,job=foodJob(s,id);return {id,name:COM().byId(id).name,role:roleOf(s,id),job,options:rolesFor(id).map(r=>({id:r,name:ROLES[r]+(skilled(id,r)?' (umí)':'')})),
  text:ill(s,id)?'Stůně a odpočívá. Pomůžou léky.':job?`Teď ${job==='hunt'?'loví':'sbírá jídlo'}. Výběrem práce to změníš.`:describe(s,id),last:job||ill(s,id)?'':lastText(s,id)};});

 // ---------- ráno ----------
 const boxes=s=>{const C=CM(),store=obj(s.d2.store);return store?C.shelves(s).filter(q=>C.reachable(s,q.deck)).map(q=>obj(store[q.id])).filter(Boolean):[];};
 const total=(s,keys)=>boxes(s).reduce((n,b)=>n+keys.reduce((t,k)=>t+count(b[k]),0),0);
 const takeShared=(s,k)=>{const b=boxes(s).find(x=>count(x[k])>0);if(!b)return false;b[k]--;return true;};
 const MEALS=['pecene','korinky','maso'];
 function lightFire(s){const d=s.d2;
  if(d.firePit?d.fuel>0:d.cauldronFuel>0)return true;
  if(!takeShared(s,'klady')){if(count(d.stock))d.stock--;else if(count(s.inv?.klady))s.inv.klady--;else return false;}
  if(d.firePit)d.fuel=1;else d.cauldronFuel=1;return true;}
 function cook(s,id){const d=s.d2,pot=(d.furnishing?.items||[]).some(i=>i.type==='cauldron'&&!i.hearth&&CM().reachable(s,i.deck)),want=members(s).length+(d.marta?.here?1:0)+1;
  let n=0,note='';
  if(!d.firePit&&!pot)return {n,note:'chybí ohniště'};
  for(let k=power(s,id,'kuchyne');k>0;k--){
   if(total(s,MEALS)>=want){note=n?'':'porcí je dost';break;}
   const b=boxes(s).find(x=>count(x.brambory)>0&&Number.isSafeInteger(count(x.pecene)+1));
   if(!b){note='v regálech nejsou syrové brambory';break;}
   if(!VC().keepsSeed(s)){note='poslední brambora zůstává na sadbu';break;}
   if(!n&&!lightFire(s)){note='chybí kláda na oheň';break;}
   b.brambory--;b.pecene=count(b.pecene)+1;n++;}
  return {n,note:n?'':note};}
 function tend(s,id){const d=s.d2,did=[];let note='';
  if(!d.garden)return {n:0,note:'chybí záhonek'};
  for(let k=power(s,id,'zahrada');k>0;k--){
   if(d.planted&&!d.harvested&&d.grow>=1){
    const C=CM(),pot=(d.furnishing?.items||[]).find(i=>i.type==='cauldron')?.deck,sh=C.shelves(s).filter(q=>C.reachable(s,q.deck)).sort((a,b)=>(b.deck===pot)-(a.deck===pot))[0];if(!sh){note='úrodu není kam uložit, chybí regál';break;}
    const store=obj(d.store)||(d.store={}),b=obj(store[sh.id])||(store[sh.id]={});b.brambory=count(b.brambory)+HARVEST;d.harvested=true;did.push(`sklizeno ${HARVEST}`);
   }else if(d.harvested){
    if(!takeShared(s,'osivo')&&!takeShared(s,'brambory')){note='v regálech chybí sadba';break;}
    Object.assign(d,{harvested:false,planted:true,grow:0,watered:false});did.push('osázeno');
   }else if(d.planted&&!d.watered){
    if(d.bucket&&d.collector&&count(d.tank))d.tank--;else if(!d.bucket){note='chybí vědro na vodu';break;} // jinak nabere z potoka jako hráč
    d.watered=true;did.push('zalito');
   }else break;}
  return {n:did.length,note:did.length?did.join(', '):note};}
 // Pořadí: zahrada před kuchyní, aby se ráno vařilo i z čerstvé úrody.
 const ORDER=['zahrada','kuchyne','drevo','hlidka'];
 // Volat jednou po s.day++ (po nočním nájezdu). Vrací jednu krátkou větu, nebo null.
 function morning(s){const C=CM();if(!obj(s?.d2)||!C.isDay(s))return null;const d=ensure(s);if(d.day===s.day)return null;d.day=s.day;
  const before=d.last,done={},stuck=[];d.last={};
  for(const role of ORDER)for(const m of members(s)){const id=m.id;if(active(s,id)!==role)continue;const name=COM().byId(id).name;
   let r={n:0,note:''};
   if(role==='zahrada')r=tend(s,id);else if(role==='kuchyne')r=cook(s,id);
   else if(role==='drevo')r.n=m.work?.day===s.day-1?count(m.work.today):0;
   else r.n=power(s,id,'hlidka')-1;
   d.last[id]={role,...r};
   if(r.n){const g=done[role]||(done[role]={n:0,names:[],notes:[]});g.n+=r.n;g.names.push(name);if(r.note)g.notes.push(r.note);}
   // Stejnou překážku hlásí ráno jen poprvé, dál ji ukazuje panel Osada.
   else if(r.note&&r.note!=='porcí je dost'&&before[id]?.note!==r.note)stuck.push({role,note:r.note});}
  const raid=d2raid(s),what={zahrada:g=>g.notes.join(', '),kuchyne:g=>plural(g.n,'porce','porce','porcí'),drevo:g=>plural(g.n,'kláda','klády','klád'),hlidka:()=>`obrana +${guard(s)}`};
  const parts=ORDER.filter(r=>done[r]&&(r!=='hlidka'||raid)).map(r=>`${ROLES[r].toLowerCase()} ${what[r](done[r])} (${done[r].names.join(', ')})`);
  const out=[];if(parts.length)out.push(`Práce osady: ${parts.join('; ')}.`);
  for(const x of stuck.filter((x,i)=>stuck.findIndex(y=>y.role===x.role&&y.note===x.note)===i).slice(0,2))out.push(`${ROLES[x.role]} stojí: ${x.note}.`);
  return out.length?{text:out.join(' ')}:null;}
 const d2raid=s=>s.d2.defense?.last?.day===s.day;
 // Uvařila ráno Věra v roli? Pak už přes den nepeče svou bramboru navíc.
 const cookedToday=(s,id)=>{const r=s?.d2?.roles,l=r?.last?.[id];return !!(l&&r.day===s.day&&l.role==='kuchyne'&&l.n>0);};
 const api={ROLES,SKILLED,LOW_MOOD,GUARD_MAX,HARVEST,rolesFor,clean,ensure,migrate,roleOf,active,power,logCap,guard,assign,describe,status,morning,cookedToday};
 if(isNode)module.exports=api;else window.Roles=api;
})();
