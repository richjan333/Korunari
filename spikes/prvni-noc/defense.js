'use strict';
// Obrana osady: zábrany na zemi u žebříku proti nočním nájezdům. Čistá pravidla bez scény; stav v s.d2.defense.
// Hráč i lidé jsou nahoře vždy v bezpečí; nájezd může vzít jen část zásob a pokazit náladu. Žádná náhoda: noc i síla plynou ze dne.
(() => {
 const isNode=typeof module!=='undefined';
 const CM=()=>isNode?require('./campaign.js'):window.Campaign,COM=()=>isNode?require('./community.js'):window.Community,MIS=()=>isNode?require('./missions.js'):window.Missions,ROL=()=>isNode?require('./roles.js'):window.Roles; // líně kvůli kruhové závislosti
 const UNLOCK_DAY=5,FIRST_RAID=7,NOTICE=2,EVERY=3,MAX_STRENGTH=6,MOOD_LOSS=8;
 // points = body nové zábrany; opotřebení ubírá po bodu, repair je cena jednoho bodu. Místa jsou na zemi vedle nástupu k žebříku.
 const PARTS={
  stakes:{name:'Zaostřené kůly',points:3,cost:{klady:3},repair:{klady:1},pos:[-2.41,0,.62]},
  alarm:{name:'Plechovkový poplach',points:2,cost:{prkna:1,hrebiky:2},repair:{hrebiky:1},pos:[1.39,0,.32]},
  barrier:{name:'Zábrana u žebříku',points:3,cost:{prkna:4,hrebiky:3},repair:{prkna:1},pos:[-.73,0,.97]}};
 const IDS=Object.keys(PARTS),MAX=IDS.reduce((n,id)=>n+PARTS[id].points,0);
 const FOODS=['brambory','korinky','pecene','maso','konzervy'];
 const FORMS={prkna:['prkno','prkna','prken'],klady:['kláda','klády','klád'],hrebiky:['hřebík','hřebíky','hřebíků'],jidlo:['porce jídla','porce jídla','porcí jídla']};
 const amount=(k,n)=>`${n} ${FORMS[k][n===1?0:n<5?1:2]}`,costText=c=>Object.entries(c).map(([k,n])=>amount(k,n)).join(', ');
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null;
 const count=v=>Number.isSafeInteger(v)&&v>0?v:0;
 const dayOf=s=>Number.isInteger(s?.day)&&s.day>0?s.day:1;
 // Starý save bez obrany dostane vždy aspoň dva dny na přípravu.
 const firstFor=day=>Math.max(FIRST_RAID,day+NOTICE);
 const fresh=(day=1)=>({version:1,first:firstFor(day),parts:{},resolved:0,last:null});
 function clean(raw,day){const r=obj(raw),d=fresh(day);if(!r)return d;
  if(Number.isInteger(r.first)&&r.first>=FIRST_RAID&&r.first<=d.first)d.first=r.first;
  for(const id of IDS){const v=obj(r.parts)?.[id];if(Number.isInteger(v)&&v>=0)d.parts[id]=Math.min(v,PARTS[id].points);}
  if(Number.isInteger(r.resolved)&&r.resolved>0)d.resolved=Math.min(r.resolved,day);
  const l=obj(r.last);if(l&&Number.isInteger(l.day)&&l.day>0&&l.day<=day)d.last={day:l.day,ok:l.ok===true,strength:count(l.strength),points:count(l.points)};
  return d;}
 const read=s=>clean(s?.d2?.defense,dayOf(s));
 function ensure(s){if(!obj(s?.d2))return null;const d=read(s);return obj(s.d2.defense)?Object.assign(s.d2.defense,d):s.d2.defense=d;}
 function migrate(s){if(obj(s?.d2))s.d2.defense=read(s);return s;}
 const open=s=>!!(obj(s?.d2)&&s.day>=UNLOCK_DAY);
 const pointsOf=d=>IDS.reduce((n,id)=>n+(d.parts[id]||0),0),guard=s=>(ROL()?.guard(s)||0)+(MIS()?.guard(s)||0),points=s=>pointsOf(read(s))+guard(s); // hlídka (roles.js) se neopotřebuje
 // Pevný rozvrh: první nájezd, pak každá třetí noc; síla 2, 2, 3, 3, … nejvýš 6 (plná obrana má 8).
 const raidOn=(d,day)=>day>=d.first&&(day-d.first)%EVERY===0;
 const strengthOn=(d,day)=>raidOn(d,day)?Math.min(MAX_STRENGTH,2+Math.floor((day-d.first)/EVERY/2)):0;
 function upcoming(s){if(!open(s))return null;const d=read(s);let day=Math.max(d.first,s.day);while(!raidOn(d,day)||day<=d.resolved)day++;
  return {day,inDays:day-s.day,strength:strengthOn(d,day)};}
 function check(s,id){const p=Object.hasOwn(PARTS,id)?PARTS[id]:null,no=(reason,cost={})=>({ok:false,reason,cost});
  if(!p)return no('Takovou zábranu neznám.');
  if(!open(s))return no(`Obranu má smysl stavět od ${UNLOCK_DAY}. dne.`);
  if(s.d2dead)return no('Teď ne.');
  if(!/day$/.test(s.stage2||''))return no('Zábrany se staví jen ve dne.');
  const now=read(s).parts[id],built=now!==undefined;
  if(built&&now>=p.points)return no(`${p.name}: v pořádku.`);
  // Oprava spraví tolik bodů, na kolik je materiál, nejvýš do plna.
  const unit=built?p.repair:p.cost,can=Math.min(...Object.entries(unit).map(([k,n])=>Math.floor(count(s.inv?.[k])/n))),times=built?Math.max(1,Math.min(can,p.points-now)):1;
  const cost=Object.fromEntries(Object.entries(unit).map(([k,n])=>[k,n*times]));
  if(can<1)return no(`Chybí: ${Object.entries(cost).filter(([k,n])=>count(s.inv?.[k])<n).map(([k,n])=>`${{prkna:'prkna',klady:'klády',hrebiky:'hřebíky'}[k]} ${count(s.inv?.[k])}/${n}`).join(', ')}.`,cost);
  return {ok:true,reason:'',cost,op:built?'repair':'build',gain:built?times:p.points};}
 function apply(s,id){const r=check(s,id);if(!r.ok)return r;const d=ensure(s);
  for(const [k,n] of Object.entries(r.cost))s.inv[k]-=n;
  d.parts[id]=(d.parts[id]||0)+r.gain;const u=upcoming(s);
  return {...r,text:`${PARTS[id].name}: ${r.op==='build'?'hotovo':'opraveno'}. Obrana ${points(s)} / ${u.strength}.`};}
 const label=(s,id)=>{const r=check(s,id),p=PARTS[id];return `${read(s).parts[id]===undefined?'Postavit':'Opravit'}: ${p.name} (${costText(r.cost)})`;};
 // Ubere bod vždy nejzachovalejší zábraně, aby se jedna nerozpadla jako první.
 function wear(d,n){for(;n>0;n--){const id=IDS.filter(k=>d.parts[k]>0).sort((a,b)=>d.parts[b]-d.parts[a])[0];if(!id)return;d.parts[id]--;}}
 // Ztráta podle chybějících bodů, z každé hromady nejvýš polovina.
 function rob(s,miss){const inv=obj(s.inv)||{},lost={};
  for(const [k,max] of [['prkna',4],['klady',3]]){const n=Math.min(miss,max,Math.floor(count(inv[k])/2));if(n>0){inv[k]-=n;lost[k]=n;}}
  const store=obj(s.d2.store)||{},boxes=CM().shelves(s).map(q=>obj(store[q.id])).filter(Boolean),sum=()=>boxes.reduce((n,b)=>n+FOODS.reduce((m,k)=>m+count(b[k]),0),0);
  let food=Math.min(miss,2,Math.floor(sum()/2));if(food>0)lost.jidlo=food;
  for(const k of FOODS)for(const b of boxes){const n=Math.min(food,count(b[k]));if(n>0){b[k]-=n;food-=n;}}
  return lost;}
 function sadden(s){const c=obj(s.d2.community);if(!c)return;const K=COM();c.foodMood=obj(c.foodMood)||{};
  for(const id of [...(s.d2.marta?.here?['marta']:[]),...(c.members||[]).map(m=>m.id)])c.foodMood[id]=Math.max(0,K.moodOf(s,id)-MOOD_LOSS);}
 const warnText=(u,have)=>`${u.inDays===0?'Dnes v noci':u.inDays===1?'Zítra v noci':`Za ${u.inDays} dny v noci`} čekej nájezd (síla ${u.strength}). Obrana ${have} / ${u.strength}${have<u.strength?': přidej nebo oprav zábrany u žebříku.':' stačí.'}`;
 // Volat jednou po s.day++. Noc patří předchozímu dni; resolved se ukládá se hrou, takže ji načtení nezopakuje.
 function morning(s){if(!obj(s?.d2))return null;const d=ensure(s),night=dayOf(s)-1,out=[];let ok=true;
  if(d.resolved>=night)return null;d.resolved=night;
  const strength=strengthOn(d,night),have=pointsOf(d)+guard(s);
  if(strength){ok=have>=strength;d.last={day:s.day,ok,strength,points:have};
   if(ok){wear(d,strength>4?2:1);out.push(`Noční nájezd zábrany zastavily (${have} / ${strength}). Osada spala klidně. Zábrany se trochu opotřebily, oprav je.`);}
   else {const lost=rob(s,strength-have);sadden(s);wear(d,1);
    const what=costText(lost).replace('kláda','kládu').replace('1 porce','1 porci');
    out.push(`V noci přišel nájezd a obrana nestačila (${have} / ${strength}). ${what?`Zmizelo: ${what}.`:'Nic cenného nenašli.'} Nahoře jsou všichni v pořádku. Pomůže stavba a oprava zábran u žebříku.`);}}
  const u=upcoming(s);if(u&&u.inDays<=1)out.push(warnText(u,points(s)));
  return out.length?{ok,raid:!!strength,text:out.join(' ')}:null;}
 // Večerní připomínka jen v den nájezdu.
 function dusk(s){const u=upcoming(s);return u&&u.inDays===0?warnText(u,points(s)):'';}
 function status(s){const d=read(s),u=upcoming(s);if(!u)return null;const watch=guard(s),have=pointsOf(d)+watch;
  return {points:have,guard:watch,need:u.strength,max:MAX,ok:have>=u.strength,next:u,last:d.last,
   parts:IDS.map(id=>({id,name:PARTS[id].name,pos:PARTS[id].pos,built:d.parts[id]!==undefined,points:d.parts[id]||0,max:PARTS[id].points}))};}
 const hud=s=>{const t=status(s);return t?`${t.points} / ${t.need}`:null;};
 // Rada: oprava má přednost před stavbou, hotové možnosti před těmi, na které chybí materiál.
 function next(s,within=1){const t=status(s);if(!t||t.ok||t.next.inDays>within)return null;
  const when=t.next.inDays===0?'Dnes v noci':'Zítra v noci',head=`${when} přijde nájezd a obrana je jen ${t.points} / ${t.need}.`;
  const todo=t.parts.filter(p=>p.points<p.max).sort((a,b)=>b.built-a.built).map(p=>({p,c:check(s,p.id)})),ready=todo.find(x=>x.c.ok);
  if(ready)return {key:'defense:'+ready.p.id,text:`${head} U žebříku ${ready.p.built?'oprav':'postav'}: ${ready.p.name.toLowerCase()}.`};
  // Bez materiálu radí kůly: klády jsou u padlých kmenů každý den.
  const x=todo.find(x=>x.p.id==='stakes')||todo[0];
  return {key:x?.p.id==='stakes'?'wood':null,text:x?`${head} ${x.p.name}: ${x.c.reason}`:head};}
 const api={wear:(s,n)=>wear(ensure(s),n),PARTS,MAX,UNLOCK_DAY,FIRST_RAID,EVERY,MAX_STRENGTH,MOOD_LOSS,fresh,ensure,migrate,points,upcoming,strengthOn:(s,day)=>strengthOn(read(s),day),check,apply,label,morning,dusk,status,hud,next};
 if(isNode)module.exports=api;else window.Defense=api;
})();
