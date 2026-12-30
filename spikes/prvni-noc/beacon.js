'use strict';
// Kapitola „Světlo pro ostatní“ (signální světlo, finále). Čistá pravidla bez scény; stav v s.d2.beacon.
// stage: 0 nic, 1 náčrt, 2 stožár, 3 reflektor, 4 po dvou klidných ránech (lze rozsvítit; doneDay = hotovo).
(() => {
 const isNode=typeof module!=='undefined';
 const W=()=>isNode?require('./wires.js'):window.Wires; // líně: campaign.js bude vyžadovat beacon.js a wires.js vyžaduje campaign.js
 const UNLOCK_DAY=6,CALM_MORNINGS=2,MIN_SYTOST=50,LIGHT_CHARGE=90;
 const labels={plan:'Vzít náčrt signálního světla',mast:'Postavit signální stožár (8 prken, 4 klády, 6 hřebíků)',reflector:'Osadit reflektor (2 součástky + plachta)',light:'Rozsvítit signální světlo'};
 const epilogue={title:'Viděli jsme vás',text:'Ráno stál pod žebříkem vzkaz: „Viděli jsme vás. Je nás pět. — L.“ Začalo to úkrytem ve větvích. Teď na vaše světlo někdo spoléhá.'};
 // Volitelné pokračování po epilogu: „Přístav v korunách“. Počítá se hráč, Marta i přijatí lidé.
 const HAVEN={people:6,lamps:3,calm:3};
 const havenEpilogue={title:'Přístav v korunách',text:'Šest lidí, světla mezi větvemi a tři rána, kdy nikdo nevstával hladový. Lesem se nese, že nad zemí stojí místo, kde se dá zůstat.'};
 const SUCCESS='Na východě třikrát bliklo světlo. Les odpověděl.';
 const FAIL='Světlo svítilo, ale osada šla spát hladová. Nakrm lidi, dobij baterii a zkus to znovu.';
 const OPS={plan:{stage:0,cost:{}},mast:{stage:1,cost:{prkna:8,klady:4,hrebiky:6}},reflector:{stage:2,cost:{soucastky:2,plachty:1}},light:{stage:4,cost:{}}};
 const NEED={prkna:['Prkna','prkna řeže Marta z klád u pily'],klady:['Klády','klády leží u padlých kmenů'],
  hrebiky:['Hřebíky','hřebíky jsou v lesní kůlně a na šrotu u rezavého plotu po cestě'],
  soucastky:['Součástky','součástky jsou v rozbité dodávce u potoka a na šrotu cestou ke kůlně'],
  plachty:['Plachta','plachta je u rezavého plotu po cestě a v lesní kůlně']};
 const scrapRef=()=>typeof module!=='undefined'?require('./scrap.js'):window.Scrap;
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null;
 const int=(v,min,max,d)=>Number.isInteger(v)?Math.max(min,Math.min(max,v)):d;
 const have=(s,k)=>{const n=s?.inv?.[k];return Number.isFinite(n)&&n>0?n:0;};
 const past=(v,day)=>Number.isInteger(v)&&v>=1&&(!Number.isInteger(day)||v<=day);
 const ids=v=>Array.isArray(v)?v.filter(x=>typeof x==='string'):[];
 const fresh=()=>({version:1,stage:0,calm:0,calmDay:null,attempt:null,tries:0,last:null,doneDay:null,seen:false,haven:{calm:0,calmDay:null,doneDay:null,seen:false}});
 // Vrací vždy novou, zkontrolovanou kopii; nic nezapisuje a nic nepřidává do zásob.
 function clean(raw,day){const r=obj(raw),b=fresh();if(!r)return b;
  b.stage=int(r.stage,0,4,0);b.calm=int(r.calm,0,CALM_MORNINGS,0);b.calmDay=past(r.calmDay,day)?r.calmDay:null;
  b.tries=int(r.tries,0,9999,0);b.seen=r.seen===true;b.doneDay=past(r.doneDay,day)?r.doneDay:null;
  if(b.doneDay!==null)b.stage=4;
  if(b.stage===4&&b.doneDay===null&&obj(r.attempt)&&past(r.attempt.day,day))b.attempt={day:r.attempt.day,away:ids(r.attempt.away)};
  const h=obj(r.haven);if(h&&b.doneDay!==null)b.haven={calm:int(h.calm,0,HAVEN.calm,0),calmDay:past(h.calmDay,day)?h.calmDay:null,doneDay:past(h.doneDay,day)?h.doneDay:null,seen:h.seen===true};
  const l=obj(r.last);if(l&&past(l.day,day))b.last={day:l.day,ok:l.ok===true,reason:typeof l.reason==='string'?l.reason.slice(0,200):''};
  return b;}
 const people=s=>1+(s?.d2?.marta?.here?1:0)+(s?.d2?.community?.members||[]).length;
 function litLamps(s){try{const st=W().state(s);return Object.values(st.lamps).filter(l=>l.level>0).length;}catch(_){return 0;}}
 function haven(s){const b=read(s);if(b.doneDay===null)return null;const n=people(s),l=litLamps(s);
  return {done:b.haven.doneDay!==null,rows:[{label:'Lidé v osadě',have:n,need:HAVEN.people,ok:n>=HAVEN.people},{label:'Svítící lampy',have:l,need:HAVEN.lamps,ok:l>=HAVEN.lamps},{label:'Klidná rána po sobě',have:b.haven.calm,need:HAVEN.calm,ok:b.haven.calm>=HAVEN.calm}]};}
 // Klidná rána přístavu se počítají, až když osada má dost lidí i světel; hlad řadu přeruší.
 function havenMorning(s,b){const h=b.haven;if(h.doneDay!==null||h.calmDay===s.day)return null;
  if(h.calmDay!==s.day-1)h.calm=0;h.calmDay=s.day;
  if(people(s)<HAVEN.people||litLamps(s)<HAVEN.lamps){h.calm=0;return null;}
  if(someoneHungry(s)||!(s.sytost>=MIN_SYTOST)){const had=h.calm>0;h.calm=0;return had?{ok:false,text:'Někdo vstával hladový. Klidná rána se počítají znovu.'}:null;}
  if(++h.calm<HAVEN.calm)return {ok:true,text:`Klidné ráno v přístavu: ${h.calm}/${HAVEN.calm}.`};
  h.doneDay=s.day;return {ok:true,text:'Třetí klidné ráno. Tohle už není úkryt, ale domov.'};}
 const read=s=>clean(s?.d2?.beacon,s?.day);
 function ensure(s){if(!obj(s?.d2))return null;const b=clean(s.d2.beacon,s.day);
  if(obj(s.d2.beacon))return Object.assign(s.d2.beacon,b);return s.d2.beacon=b;}
 function migrate(s){if(obj(s?.d2)&&s.d2.beacon!==undefined)s.d2.beacon=clean(s.d2.beacon,s.day);return s;}
 const open=s=>!!(obj(s?.d2)&&s.day>=UNLOCK_DAY&&s.d2.wheel&&s.d2.shed);
 const isDay=s=>/day$/.test(s?.stage2||'');
 // Skutečný stav sítě z Wires: zapojené lampy, které svítí, a zapojené baterie s nábojem.
 function power(s){const out={lamp:false,batteries:[],best:null};
  try{const st=W().state(s),wired=id=>st.wires.some(w=>w.a===id||w.b===id);
   for(const t of st.terminals){if(!wired(t.id))continue;
    if(t.type==='lamp'&&st.levels[t.id]?.level>0)out.lamp=true;
    if(t.type==='battery'){const item=t.id.slice(8),charge=+s.d2.energy?.charge?.[item]||0;out.batteries.push({item,charge});}}
  }catch(_){/* neúplný save: žádná síť */}
  out.best=out.batteries.reduce((a,b)=>!a||b.charge>a.charge?b:a,null);return out;}
 function check(s,op){const def=Object.hasOwn(OPS,op)?OPS[op]:null,cost=def?{...def.cost}:{},no=reason=>({ok:false,reason,cost});
  if(!def)return no('Takovou práci neznám.');
  if(!open(s))return no('Na signální světlo je brzy: potřebuješ 6. den, vodní kolo a prohledanou kůlnu.');
  if(s.d2dead)return no('Teď ne.');
  const b=read(s);
  if(b.doneDay!==null)return no('Signální světlo už svou odpověď dostalo.');
  if(b.stage!==def.stage)return no(b.stage>def.stage?'Tohle už je hotové.':'Nejdřív dokonči předchozí krok.');
  if(op==='reflector'){const p=power(s);if(!p.lamp)return no('Nejdřív zapoj lampu, ať svítí.');if(!p.batteries.length)return no('Připoj kabelem baterii.');}
  if(op==='light'){if(!isDay(s))return no('Signál se chystá přes den.');
   if(b.attempt)return no('Světlo už dnes svítí. Počkej do rána.');
   const p=power(s);if(!p.best)return no('Připoj kabelem baterii.');
   if(p.best.charge<LIGHT_CHARGE)return no(`Baterie má ${Math.floor(p.best.charge)} z ${LIGHT_CHARGE}. Nech ji nabít.`);
   if(!p.lamp)return no('Žádná zapojená lampa nesvítí.');}
  const miss=Object.entries(def.cost).filter(([k,n])=>have(s,k)<n).map(([k,n])=>`${NEED[k][0].toLowerCase()} ${have(s,k)}/${n}`);
  if(miss.length)return no(`Chybí: ${miss.join(', ')}.`);
  return {ok:true,reason:'',cost};}
 function apply(s,op){const r=check(s,op);if(!r.ok)return r;const b=ensure(s);
  for(const [k,n] of Object.entries(r.cost))s.inv[k]-=n;
  if(op==='light'){s.d2.energy.charge[power(s).best.item]-=LIGHT_CHARGE;b.attempt={day:s.day,away:ids(s.d2.community?.foodAbsent)};
   return {...r,text:'Světlo míří na východ. Teď osadu nakrm a vyspi se.'};}
  b.stage++;
  return {...r,text:{plan:'Náčrt máš. Stožár chce prkna, klády a hřebíky.',mast:'Stožár stojí. Chybí mu reflektor.',reflector:'Reflektor drží. Ještě dvě klidná rána, ať je komu svítit.'}[op]};}
 // Hlad v noci: morning() se volá až po s.day++, takže „včera“ je s.day-1. platform.js dá jídlo jen ve dne (Com.foodServe
 // při vydání misky zapíše community.foodServed[id]=den) a za soumraku Com.foodEndDay z toho počítá foodHunger. Kdo nemá
 // foodServed===s.day-1, šel spát hladový. Platí pro Martu (je-li tu) a všechny členy.
 function someoneHungry(s,away){const d=s.d2,c=d.community||{},people=[...(d.marta?.here?['marta']:[]),...(c.members||[]).map(m=>m.id)];
  if(people.some(id=>c.foodServed?.[id]!==s.day-1))return true;
  // Kdo od rozsvícení odešel kvůli hladu, už v members není, ale hladový byl.
  return !!away&&ids(c.foodAbsent).some(id=>!away.includes(id));}
 // Kdo nedostal porci v daný den – aby rada uměla říct jména, ne jen „nakrm všechny“.
 function unfed(s,day){const c=s.d2.community||{},K=isNode?require('./community.js'):window.Community;
  return [...(s.d2.marta?.here?['marta']:[]),...(c.members||[]).map(m=>m.id)].filter(id=>c.foodServed?.[id]!==day).map(id=>id==='marta'?'Marta':K?.byId(id)?.name||id);}
 // Volat jednou po s.day++ (a po Community.morning, aby se počítala i Věřina snídaně).
 function morning(s){if(!obj(s?.d2)||!obj(s.d2.beacon))return null;const b=ensure(s);
  if(b.doneDay!==null)return havenMorning(s,b);
  if(b.stage===3){if(b.calmDay===s.day)return null;
   if(b.calmDay!==s.day-1)b.calm=0;b.calmDay=s.day;
   if(someoneHungry(s)||!(s.sytost>=MIN_SYTOST)){b.calm=0;const why=[],names=unfed(s,s.day-1);if(names.length)why.push(`včera nedostali jídlo: ${names.join(', ')}`);if(!(s.sytost>=MIN_SYTOST))why.push(`tvoje sytost je ${Math.floor(+s.sytost||0)} %`);
     return {ok:false,text:`Ráno nebylo klidné${why.length?' ('+why.join('; ')+')':''}: nakrm všechny a sám se drž aspoň na ${MIN_SYTOST} % sytosti.`};}
   b.calm++;if(b.calm<CALM_MORNINGS)return {ok:true,text:'Klidné ráno. Ještě jedno takové a můžete svítit.'};
   b.stage=4;return {ok:true,text:'Druhé klidné ráno. Dobij baterii a rozsviť signál.'};}
  if(!b.attempt||b.attempt.day>=s.day)return null;
  const hungry=someoneHungry(s,b.attempt.away),ok=!hungry&&s.sytost>0;b.attempt=null;
  b.last={day:s.day,ok,reason:ok?'':hungry?'Někdo v osadě šel spát hladový.':'Došla ti sytost.'};
  if(ok){b.doneDay=s.day;const c=s.d2.community;if(c)c.nextArrival=Math.min(Number.isFinite(c.nextArrival)?c.nextArrival:s.day+1,s.day+1);return {ok,text:SUCCESS};}
  b.tries++;return {ok,text:FAIL};}
 const TITLES=['Náčrt v kůlně','Signální stožár','Reflektor','Klidná rána','Signál'];
 function status(s){const b=read(s),done=b.doneDay!==null,rows=[],row=(label,n,need)=>rows.push({label,have:n,need,ok:n>=need});
  if(!done){
   if(b.stage===0){row('Den',Math.max(0,+s?.day||0),UNLOCK_DAY);row('Vodní kolo',s?.d2?.wheel?1:0,1);row('Prohledaná kůlna',s?.d2?.shed?1:0,1);}
   if(b.stage===2){const p=power(s);row('Svítící zapojená lampa',p.lamp?1:0,1);row('Zapojená baterie',p.batteries.length?1:0,1);}
   if(b.stage===1||b.stage===2)for(const [k,n] of Object.entries(OPS[b.stage===1?'mast':'reflector'].cost))row(NEED[k][0],have(s,k),n);
   if(b.stage===3){row('Klidná rána po sobě',b.calm,CALM_MORNINGS);row('Tvoje sytost',Math.max(0,Math.floor(+s?.sytost||0)),MIN_SYTOST);}
   if(b.stage===4){const p=power(s);row('Náboj baterie',Math.floor(p.best?.charge||0),LIGHT_CHARGE);row('Svítící zapojená lampa',p.lamp?1:0,1);}
  }
  const op=Object.keys(OPS).find(k=>OPS[k].stage===b.stage);
  return {stage:b.stage,title:done?'Světlo pro ostatní':TITLES[b.stage],rows,ready:!!op&&!done&&check(s,op).ok,done,attempt:b.attempt};}
 // Lampa a baterie pro reflektor: co hráči ještě zbývá a kolik materiálu stojí kusy, které Marta teprve vyrobí.
 const PARTS={lamp:{name:'lampa',start:'svítící lampa',order:'zadej ji Martě přes „Co umíš vyrobit?“, polož v „Navrhnout plošinu“ a zapoj v „Upravit kabely a světla“',making:'lampu Marta vyrábí, pak ji polož v „Navrhnout plošinu“',stock:'lampa je hotová: polož ji v „Navrhnout plošinu“',placed:'lampa stojí, ale nesvítí: v „Upravit kabely a světla“ natáhni kabel od dynama u kola k lampě'},
  battery:{name:'baterie',start:'baterie',order:'vyrobí ji Marta, polož ji a zapoj kabelem v „Upravit kabely a světla“',making:'baterii Marta vyrábí, pak ji polož v „Navrhnout plošinu“',stock:'baterie je hotová: polož ji v „Navrhnout plošinu“',placed:'baterie stojí bez kabelu: v „Upravit kabely a světla“ ji spoj s lampou nebo dynamem'}};
 const UNIT={prkna:['prkno','prkna','prken'],hrebiky:['hřebík','hřebíky','hřebíků'],soucastky:['součástka','součástky','součástek']};
 const costText=c=>Object.entries(c).map(([k,n])=>`${n} ${UNIT[k]?.[n===1?0:n<5?1:2]||k}`).join(' + ');
 const campaignRef=()=>isNode?require('./campaign.js'):window.Campaign;
 function parts(s){const p=power(s),f=s.d2.furnishing||{},out={text:[],cost:{}},want={lamp:!p.lamp,battery:!p.batteries.length};
  for(const [type,t] of Object.entries(PARTS)){if(!want[type])continue;const key='make:'+type;
   if((f.items||[]).some(i=>i.type===type)){out.text.push(t.placed);continue;}
   if(f.stock?.[type]>0){out.text.push(t.stock);continue;}
   const cost=campaignRef().catalog[type].cost,making=s.d2.job?.key===key,asked=making||(s.d2.queue||[]).includes(key)||(f.orders||[]).some(o=>o.type===type);
   out.text.push(asked?t.making:`${t.start} (${costText(cost)}; ${t.order})`);
   if(!making)for(const [k,n] of Object.entries(cost))out.cost[k]=(out.cost[k]||0)+n;}
  return out;}
 function next(s){if(!open(s))return null;const b=read(s);
  if(b.doneDay!==null){if(b.haven.doneDay!==null)return null;const [n,l]=haven(s).rows;
   if(!n.ok)return {key:null,text:`Přístav v korunách: ${n.have}/${n.need} lidí. Světlo přivádí nové tváře k žebříku; Marta vyrobí palandy a ty je rozestavíš.`};
   if(!l.ok)return {key:null,text:`Přístav v korunách: svítí ${l.have}/${l.need} lamp. Vyrob další lampy a zapoj je; když nestačí proud, přidej solár, turbínu nebo baterii.`};
   return {key:null,text:`Přístav v korunách: klidná rána ${b.haven.calm}/${HAVEN.calm}. Drž v regálech pečené brambory, kořínky nebo maso pro všechny a sám měj aspoň ${MIN_SYTOST} % sytosti.`};}
  const act=text=>({key:'beacon',text}),wait=text=>({key:null,text});
  if(b.stage===0)return {key:'beaconPlan',text:'V kůlně zůstal náčrt signálního světla. Dojdi si pro něj.'};
  if(b.stage===3){const names=unfed(s,s.day);return wait(`Klidná rána: ${b.calm}/${CALM_MORNINGS}. Ulož do regálu jídlo pro všechny (pečené brambory, kořínky, maso; konzervy si lidé sami neberou) a ráno měj aspoň ${MIN_SYTOST} % sytosti.${names.length?` Dnes ještě nejedli: ${names.join(', ')}.`:' Dnes už jedli všichni.'}`);}
  if(b.stage===4){if(b.attempt)return wait('Signál svítí. Nakrm osadu a jdi spát.');
   const c=check(s,'light');return c.ok?act('Baterie je nabitá. Rozsviť u stožáru signál.'):wait(c.reason);}
  const op=b.stage===1?'mast':'reflector',c=check(s,op);
  if(c.ok)return act(labels[op]+'.');
  const extra=op==='reflector'?parts(s):{text:[],cost:{}},total={...c.cost};for(const [k,n] of Object.entries(extra.cost))total[k]=(total[k]||0)+n;
  const lack=Object.entries(total).filter(([k,n])=>have(s,k)<n),miss=[...extra.text,...lack.map(([k,n])=>`${NEED[k][0].toLowerCase()} ${have(s,k)}/${n} (${NEED[k][1]})`)];
  const need=lack.map(([k])=>k).filter(k=>['hrebiky','soucastky','plachty'].includes(k)),planks=extra.cost.prkna&&have(s,'prkna')<total.prkna?total.prkna:0;
  const what=op==='mast'?'Na stožár':'Na reflektor',text=miss.length?`${what} chybí: ${miss.join('; ')}.`:c.reason;
  // Dodávka u potoka dá součástky jednou a hodně; šrot jen po troškách, proto má dodávka přednost.
  if(need.includes('soucastky')&&!s.d2.salvaged)return {op,planks,key:'salvage',text:`${text} Značka vede k rozbité dodávce.`};
  const found=need.length?scrapRef()?.find(s,need):null;
  if(found)return {op,planks,key:found.key,text:`${text} Značka vede na šrot: ${found.name}.`};
  return {op,planks,...wait(text)};}
 const api={HAVEN,haven,havenEpilogue,UNLOCK_DAY,CALM_MORNINGS,MIN_SYTOST,LIGHT_CHARGE,labels,epilogue,ensure,status,next,check,apply,morning,migrate};
 if(isNode)module.exports=api;else window.Beacon=api;
})();
