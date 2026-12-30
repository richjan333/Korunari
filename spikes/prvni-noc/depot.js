'use strict';
// Kapitola 9 „Ticho ve skladu“: nemoc v osadě, výprava pro léky, Otova minulost a natrvalo ošetřovna. Čistá pravidla bez scény; stav v s.d2.depot.
// stage: 0 nic, 1 někdo má horečku (výprava), 2 léky jsou doma, 3 vyléčeno (staví se ošetřovna), 4 ošetřovna stojí = hotovo.
// Nemoc nikdy nezabíjí a nikdo kvůli ní neodejde. Žádná náhoda: vše plyne ze dne a z voleb hráče.
(() => {
 const isNode=typeof module!=='undefined',req=(p,g)=>isNode?require(p):window[g]; // líně kvůli kruhové závislosti
 const CM=()=>req('./campaign.js','Campaign'),COM=()=>req('./community.js','Community'),ROL=()=>req('./roles.js','Roles');
 const TITLE='Ticho ve skladu',WAIT=2,TRIP=.3,DETOUR=.08,LEAVE_BY=.45,HUNGER=25,HUNGER_FED=10,KEEP=20,SQUEEZE=15;
 const FEVER=10,COLD=4,COLD_EVERY=8,COLD_DAYS=3,HEAL=2;
 const TELL_LOSS=6,TELL_GAIN=12,TELL_AFTER=3,SILENT_LOSS=10,SILENT_AFTER=6;
 const COST={prkna:6,hrebiky:4,plachty:1},LOOT={plachty:1,hrebiky:4,soucastky:2},EXTRA_MEDS=2,MEDS_MAX=9;
 const NAMES={prkna:'prkna',hrebiky:'hřebíky',plachty:'plachta'};
 const SOURCE={prkna:'prkna řeže Marta z klád',hrebiky:'hřebíky jsou na šrotu u rezavého plotu',plachty:'plachta je na šrotu u rezavého plotu'};
 // Cesta do města začíná na východním okraji mapy za potokem, ošetřovna visí na předním okraji dílny.
 const SITES={depotRoad:[14.2,0,-2.6],infirmary:[-2.02,2.96,-.8]};
 const labels={road:'Cesta ke skladu na kraji města',resume:'Pokračovat ve výpravě do skladu',build:'Postavit ošetřovnu (6 prken, 4 hřebíky, 1 plachta)'};
 const GEAR=['food','light','bag'],STEPS=['gate','hall','past'];
 const DOORS=[{id:'office',text:'Kancelář u oken: světlo a teplo',miss:'V kanceláři jsou jen vybledlé kalendáře a sluncem rozpraskané lahvičky.'},
  {id:'cellar',text:'Sklep pod rampou: tma a chlad',right:true},
  {id:'loft',text:'Ochoz pod střechou: tma, ale horko',miss:'Na ochozu je dusno a prázdno. Krabice se teplem rozpadly.'}];
 const EAT=['konzervy','pecene','maso','korinky'];
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null;
 const have=(s,k)=>{const n=s?.inv?.[k];return Number.isFinite(n)&&n>0?n:0;};
 const past=(v,day)=>Number.isInteger(v)&&v>=1&&(!Number.isInteger(day)||v<=day);
 const known=id=>id==='marta'||typeof id==='string'&&!!COM().byId(id);
 let fast=false;const setFast=v=>{fast=!!v;},dayLen=s=>CM().dayLength(s.day,fast);
 const clock=s=>Number.isFinite(s?.d2?.clock)?s.d2.clock:0;
 const isDay=s=>/day$/.test(s?.stage2||'');
 const members=s=>Array.isArray(s?.d2?.community?.members)?s.d2.community.members.filter(m=>m&&COM().byId(m.id)):[];
 const lives=(s,id)=>id==='marta'?!!s?.d2?.marta?.here:members(s).some(m=>m.id===id);
 const people=s=>[...(lives(s,'marta')?['marta']:[]),...members(s).map(m=>m.id)];
 const nameOf=id=>id==='marta'?'Marta':COM().byId(id)?.name||'Někdo',upper=t=>t[0].toUpperCase()+t.slice(1);
 const fresh=()=>({version:1,stage:0,start:null,nightDay:null,sick:null,trip:null,wrong:[],missDay:null,meds:0,truth:null,colds:0,coldDay:null,doneDay:null,seen:false});
 function clean(raw,day){const r=obj(raw),q=fresh();if(!r)return q;
  q.start=past(r.start,day)?r.start:null;if(q.start===null)return q;
  q.stage=Number.isInteger(r.stage)?Math.max(0,Math.min(4,r.stage)):0;q.nightDay=past(r.nightDay,day)?r.nightDay:null;
  const k=obj(r.sick);if(k&&known(k.id)&&past(k.since,day)){const kind=q.stage>=3?'cold':'fever',max=kind==='cold'?COLD:FEVER;q.sick={id:k.id,since:k.since,kind,loss:Number.isFinite(k.loss)?Math.max(0,Math.min(max,k.loss)):0};}
  if(q.stage===1){q.wrong=DOORS.filter(x=>!x.right&&Array.isArray(r.wrong)&&r.wrong.includes(x.id)).map(x=>x.id);q.missDay=past(r.missDay,day)?r.missDay:null;
   // Rozdělaná výprava platí jen v den odchodu; přes noc se hráč vrátil s prázdnou.
   const t=obj(r.trip);if(t&&t.day===day&&GEAR.includes(t.gear)&&STEPS.includes(t.step))q.trip={day,gear:t.gear,step:t.step,ota:t.ota===true};}
  if(q.stage>=2){q.meds=Number.isInteger(r.meds)?Math.max(q.stage===2?1:0,Math.min(MEDS_MAX,r.meds)):q.stage===2?1:0;
   const t=obj(r.truth);if(t&&['told','silent'].includes(t.choice)&&past(t.day,day))q.truth={choice:t.choice,day:t.day,paid:t.paid===true};}
  if(q.stage>=3){q.colds=Number.isSafeInteger(r.colds)&&r.colds>0?r.colds:0;const now=Number.isInteger(day)?day:q.start;q.coldDay=Number.isInteger(r.coldDay)&&r.coldDay>0?Math.min(r.coldDay,now+COLD_EVERY):now+COLD_EVERY;}
  if(q.stage===4){q.doneDay=past(r.doneDay,day)?r.doneDay:Number.isInteger(day)?day:null;q.seen=r.seen===true;}
  return q;}
 const read=s=>clean(s?.d2?.depot,s?.day);
 function ensure(s){if(!obj(s?.d2))return null;const q=read(s);return obj(s.d2.depot)?Object.assign(s.d2.depot,q):s.d2.depot=q;}
 function migrate(s){if(obj(s?.d2)&&s.d2.depot!==undefined)s.d2.depot=clean(s.d2.depot,s.day);return s;}
 const ready=s=>{const v=obj(s?.d2?.voice);return !!v&&v.stage===3&&Number.isInteger(s.day)&&s.day>=(Number.isInteger(v.doneDay)?v.doneDay:0)+WAIT;};

 // ---------- nemoc ----------
 const patient=s=>{const k=obj(s?.d2?.depot)?read(s).sick:null;return k&&lives(s,k.id)?k:null;};
 const sick=(s,id)=>!!obj(s?.d2?.depot?.sick)&&patient(s)?.id===id;
 // Horečka trvá, dokud nejsou léky; nachlazení 3 dny, s doktorem Hrubým 2, s ošetřovnou 1.
 const coldDays=s=>read(s).stage===4?1:COLD_DAYS-(lives(s,'hruby')?1:0);
 function mood(s,ids,n){const c=obj(s.d2.community);if(!c)return;c.foodMood=obj(c.foodMood)||{};for(const id of ids)if(lives(s,id))c.foodMood[id]=Math.max(0,Math.min(100,COM().moodOf(s,id)+n));}
 function fall(s,q,id,kind){const loss=Math.min(kind==='cold'?COLD:FEVER,COM().moodOf(s,id));mood(s,[id],-loss);q.sick={id,since:s.day,kind,loss};}
 function recover(s,q){const k=q.sick;if(k)mood(s,[k.id],k.loss);q.sick=null;}
 // Ota a doktor onemocní, jen když v osadě nikdo jiný není; hlídku nemoc vezme až jako poslední.
 function pick(s){const watch=id=>id!=='marta'&&ROL().roleOf(s,id)==='hlidka',idle=id=>ROL().roleOf(s,id)==='volno';
  const m=members(s).map(x=>x.id),a=m.filter(id=>!['ota','hruby'].includes(id)).sort((x,y)=>watch(x)-watch(y)||idle(x)-idle(y));
  return a[0]||(lives(s,'marta')?'marta':m[0]||null);}
 function pickCold(s,n){const all=people(s),a=all.filter(id=>id==='marta'||ROL().roleOf(s,id)!=='hlidka'),l=a.length?a:all;return l.length?l[n%l.length]:null;}

 // ---------- výprava ----------
 const food=s=>EAT.find(k=>have(s,k)>0)||null;
 function bagFits(s){const C=CM(),inv={...(s.inv||{})};for(const [k,n] of Object.entries(LOOT))inv[k]=have(s,k)+n;return C.pack.load(inv)<=C.pack.cap+1e-9;}
 function gearCheck(s,g){const no=reason=>({ok:false,reason}),need=(g==='food'?HUNGER_FED:HUNGER)+KEEP;
  if(!GEAR.includes(g))return no('Takovou výbavu neznám.');
  if(g==='food'&&!food(s))return no('v batohu není hotové jídlo');
  if(g==='light'&&have(s,'klady')<1)return no('chybí kláda');
  if(g==='bag'&&!bagFits(s))return no('batoh není prázdný, ulož věci do regálu');
  return s.sytost>=need?{ok:true,reason:''}:no(`máš hlad, potřebuješ aspoň ${need} % sytosti`);}
 function check(s,op){const no=reason=>({ok:false,reason});
  if(!obj(s?.d2))return no('Hra ještě neběží.');const q=read(s);
  if(!['road','treat','build'].includes(op))return no('Takovou práci neznám.');
  if(!q.stage)return no('Teď to není potřeba.');
  if(s.d2dead||!isDay(s))return no('Tohle počká na den.');
  if(op==='road'){if(q.stage!==1)return no('Ve skladu už nic nehledáme.');if(q.trip)return {ok:true,reason:''};
   if(q.missDay===s.day)return no('Dnes už se do města nedostaneš. Zkus to zítra.');
   if(clock(s)>dayLen(s)*LEAVE_BY)return no('Dnes už je pozdě, nestihl by ses vrátit. Vyraz zítra ráno.');
   return s.sytost>=HUNGER_FED+KEEP?{ok:true,reason:''}:no('Na takovou cestu se nejdřív najez.');}
  if(op==='treat'){const k=patient(s);return !k?no('Nikdo nemocný tu není.'):q.meds<1?no('Nemáš léky.'):{ok:true,reason:'',id:k.id};}
  if(q.stage!==3)return no(q.stage===4?'Ošetřovna už stojí.':'Nejdřív je potřeba vyléčit nemoc.');
  const miss=missing(s);return miss.length?no(`Chybí: ${miss.map(([k,n])=>`${NAMES[k]} ${have(s,k)}/${n}`).join(', ')}.`):{ok:true,reason:''};}
 const missing=s=>Object.entries(COST).filter(([k,n])=>have(s,k)<n);
 const otaGoes=s=>lives(s,'ota')&&!sick(s,'ota');
 // Obsah dialogu výpravy podle stavu; volba proběhne přes choose().
 function view(s){if(!check(s,'road').ok)return null;const q=read(s),t=q.trip,k=patient(s),ota=t?t.ota:otaGoes(s);
  if(!t)return {title:'Cesta do skladu',text:[`${k?`${nameOf(k.id)} má horečku a léky došly. `:''}Sklad stojí na kraji města. Tam a zpět je to třetina dne, večer budeš doma.`,
    ota?'Ota čeká u cesty. „Půjdu s tebou. Vím, kde co leželo.“':'Půjdeš bez průvodce. Někdo tam ale kdysi hlídal, snad po sobě něco nechal.','Uneseš jen jedno. Co vezmeš?'],
   choices:[['food',`Jídlo (1 porce z batohu): cesta vezme ${HUNGER_FED} % sytosti místo ${HUNGER} %`],
    ['light',`Světlo (1 kláda na louče): když ve skladu zvolíš špatně, můžeš hledat dál ještě dnes. Cesta vezme ${HUNGER} % sytosti`],
    ['bag',`Prázdný batoh: najdeš-li léky, přineseš i ${EXTRA_MEDS} dávky navíc, plachtu, 4 hřebíky a 2 součástky. Cesta vezme ${HUNGER} % sytosti`]].map(([id,label])=>({id,label,...gearCheck(s,id)}))};
  if(t.step==='gate')return {title:'Vrata',text:['Za posledními domy přestali zpívat ptáci. Vrata skladu jsou zavřená a zvenku je na nich křídou jedenáct čárek.',ota?'Ota se na ně dívá dlouho. Pak vytáhne z kapsy klíč.':'Zkoušíš zaklepat. Nikdo neodpoví.'],
   choices:[...(ota?[{id:'key',label:'Boční dvířka: Ota má pořád klíč',ok:true,reason:''}]:[]),{id:'around',label:'Obejít sklad po rampě: bezpečné, ale vezme další kus dne (8 %)',ok:true,reason:''},
    {id:'squeeze',label:`Protáhnout se pod vraty: hned, ale odřeš se (−${SQUEEZE} % zdraví)`,ok:s.zdravi>=35,reason:s.zdravi>=35?'':'na to jsi moc zraněný'}]};
  if(t.step==='hall')return {title:'Ticho',text:['Uvnitř je takové ticho, že slyšíš vlastní rukáv. Regály sahají ke stropu, nápisy vybledly.',
    ota?'„Léky nesnášely slunce ani teplo,“ šeptá Ota. „Nosili jsme je tam, kde bylo i v létě chladno.“':'Na stole u vrat leží zápisník hlídače. Na první straně stojí: „Léky nesmí na slunce ani do tepla.“',t.gear==='light'?'Louč hoří klidně. Kdyby to byly špatné dveře, zkusíš jiné.':'Světla z okének je málo. Na druhý pokus dnes nezbude.'],
   choices:DOORS.map(x=>({id:x.id,label:x.text+(q.wrong.includes(x.id)?' (tam ne)':''),ok:!q.wrong.includes(x.id),reason:''}))};
  const guard=lives(s,'ota')?'Ota na hlídce přidá k obraně bod navíc':'kdo má Hlídku, přidá podle zápisků k obraně bod navíc';
  return {title:'Jedenáct čárek',text:['Ve sklepě je chlad a na polici krabice s léky. Máš je.',
    ota?'Ota se nevrací k vratům. „Tu noc jsem zavřel. Venku jich bylo jedenáct a klepali. Bál jsem se a neotevřel.“':`Na poslední straně zápisníku: „Tu noc jsem zavřel vrata. Venku jich bylo jedenáct a klepali. Neotevřel jsem.“ Podepsán ${lives(s,'ota')?'Ota':'hlídač O.'}`,'Je to jejich věc, nebo to má osada vědět?'],
   choices:[{id:'told',label:`Říct to osadě: nálada všech −${TELL_LOSS}, za ${TELL_AFTER} dny +${TELL_GAIN}`,ok:true,reason:''},
    {id:'silent',label:`Mlčet: ${guard}, ale za ${SILENT_AFTER} dní to vyjde najevo a nálada všech klesne o ${SILENT_LOSS}`,ok:true,reason:''}]};}
 // Čas pryč: zahrádka roste dál a lidé doma se najedí z regálů, takže výprava nikoho nenechá o hladu.
 function spend(s,part){const d=s.d2,n=dayLen(s)*part;d.clock=clock(s)+n;if(d.planted&&!d.harvested&&Number.isFinite(d.grow))d.grow=Math.min(1,d.grow+n*(d.watered?2.2:1)/(fast?60:240));}
 function feed(s){const C=CM(),store=obj(s.d2.store);if(!store)return;const boxes=C.shelves(s).filter(q=>C.reachable(s,q.deck)).map(q=>obj(store[q.id])).filter(Boolean);
  for(const id of people(s)){if(s.d2.community?.foodServed?.[id]===s.day)continue;
   for(const b of boxes){const k=['pecene','korinky','maso'].find(x=>Number.isSafeInteger(b[x])&&b[x]>0);if(!k)continue;if(COM().foodServe(s,id))b[k]--;break;}}}
 // Vrací {ok, text, end}: end = výprava skončila a hráč stojí zase na kraji lesa.
 function choose(s,id){const v=view(s),c=v?.choices.find(x=>x.id===id);if(!c)return {ok:false,reason:'Teď to nejde.'};if(!c.ok)return {ok:false,reason:c.reason?`Nejde to: ${c.reason}.`:'Tam už jsme hledali.'};
  const q=ensure(s),t=q.trip;
  if(!t){if(id==='food')s.inv[food(s)]--;if(id==='light')s.inv.klady--;s.sytost-=id==='food'?HUNGER_FED:HUNGER;spend(s,TRIP);feed(s);
   q.trip={day:s.day,gear:id,step:'gate',ota:otaGoes(s)};return {ok:true,text:'',end:false};}
  if(t.step==='gate'){if(id==='around')spend(s,DETOUR);if(id==='squeeze')s.zdravi-=SQUEEZE;t.step='hall';return {ok:true,text:'',end:false};}
  if(t.step==='hall'){const x=DOORS.find(y=>y.id===id);if(x.right){t.step='past';return {ok:true,text:'',end:false};}
   q.wrong.push(id);if(t.gear==='light')return {ok:true,text:x.miss+' S loučí se dá hledat dál.',end:false};
   q.trip=null;q.missDay=s.day;return {ok:true,end:true,hit:false,title:'S prázdnou',text:x.miss+'\n\nZ okének mizí světlo, je čas se vrátit. Tyhle dveře už příště vynecháš. Zítra to můžeš zkusit znovu.'};}
  const bag=t.gear==='bag';q.stage=2;q.trip=null;q.wrong=[];q.missDay=null;q.meds=1+(bag?EXTRA_MEDS:0);q.truth={choice:id,day:s.day,paid:false};
  if(bag)for(const [k,n] of Object.entries(LOOT))s.inv[k]=have(s,k)+n;
  if(id==='told')mood(s,people(s),-TELL_LOSS);const o=lives(s,'ota');
  return {ok:true,end:true,hit:true,title:'Zpátky z města',text:(id==='told'?(o?'Ota to večer řekne sám. Nikdo nekřičí, jen je dlouho ticho.':`Zápisník čteš nahlas. Nikdo nic neříká, jen ${lives(s,'marta')?'Marta přiloží':'oheň praská'}.`):
    (o?'Cestou domů Ota poděkuje. Jednou, a hodně potichu.':'Zápisník schováš na dno batohu. Je v něm i to, jak se má správně hlídat.'))+
   `\n\nMáš léky${bag?' a k tomu 2 dávky navíc, plachtu, 4 hřebíky a 2 součástky':''}.${patient(s)?` Kdo na ně čeká: ${nameOf(patient(s).id)}.`:''}`};}

 // ---------- léčba a ošetřovna ----------
 const treatLabel=s=>{const k=patient(s);return k?`Dát léky: ${nameOf(k.id)}`:'';};
 function treat(s){const r=check(s,'treat');if(!r.ok)return r;const q=ensure(s),first=q.stage===2,name=upper(nameOf(r.id));q.meds--;recover(s,q);q.coldDay=s.day+COLD_EVERY;if(first)q.stage=3;
  return {ok:true,first,text:first?`${name} vypije lék a do večera horečka klesne. `+(lives(s,'hruby')&&r.id!=='hruby'?'Doktor Hrubý si oddychne: „Ruce mám. Teď ještě místo, kde léčit.“':'Příště by se hodilo místo, kde se dá v klidu ležet.'):`${name} je zase v pořádku. Zbývá léků: ${q.meds}.`};}
 function build(s){const r=check(s,'build');if(!r.ok)return r;const q=ensure(s);for(const [k,n] of Object.entries(COST))s.inv[k]-=n;Object.assign(q,{stage:4,doneDay:s.day});
  return {ok:true,text:'Lůžko pod plachtou visí na předním okraji dílny a skříňka s léky má svoje místo.'};}
 const healRate=s=>obj(s?.d2?.depot)&&read(s).stage===4?HEAL:1;
 // Mlčení: Ota na hlídce (bez něj kdokoli na hlídce) přidá k obraně bod navíc. Volá roles.js.
 const watch=s=>{const q=obj(s?.d2?.depot)?read(s):null;return q?.truth?.choice==='silent'&&(!lives(s,'ota')||ROL().active(s,'ota')==='hlidka')?1:0;};
 const epilogue=s=>{const o=lives(s,'ota'),t=read(s).truth?.choice;return {title:TITLE,text:(lives(s,'hruby')?'Doktor Hrubý rovná lahvičky podle velikosti a poprvé si při tom píská.':'První noc na novém lůžku nikdo neleží. Jen tam svítí lampička, pro jistotu.')+
  '\n\n'+(o?'Ota si ze skladu přinesl':'V zápisníku ležel')+' lístek, který kdysi někdo prostrčil pod vraty: „Čekali jsme do rána. Jdeme všichni dál, na sever. Jedenáct.“ '+(o?(t==='told'?'Přečetl ho nahlas celé osadě.':'Nosí ho teď v kapse u srdce.'):'Hlídač ho nejspíš nikdy neviděl.')+
  '\n\nJen ten strom u skladu, u kterého hlas mlčí, byl celý suchý. A ráno leželo na dílně plno rezavého jehličí. Dvanáctka začíná usychat taky.'};};

 // Volat jednou po s.day++ (po nájezdu, před prací lidí); nightDay se ukládá, takže načtení nic nezopakuje.
 function morning(s){if(!obj(s?.d2)||(!obj(s.d2.depot)&&!ready(s)))return null;const q=ensure(s),out=[];
  if(q.nightDay===s.day)return null;q.nightDay=s.day;q.trip=null;
  const t=q.truth;if(t&&!t.paid&&s.day>=t.day+(t.choice==='told'?TELL_AFTER:SILENT_AFTER)){t.paid=true;mood(s,people(s),t.choice==='told'?TELL_GAIN:-SILENT_LOSS);const o=lives(s,'ota');
   out.push(t.choice==='told'?(o?'Ota našel ráno u svého místa hrnek čaje. Od pravdy se osadě dýchá líp.':'O zápisníku se už mluví klidně. Od pravdy se osadě dýchá líp.'):
    (o?'Vyšlo najevo, že Ota kdysi nechal lidi za vraty a že jsi to věděl.':'Někdo našel zápisník ze skladu a ptá se, proč jsi o něm neřekl.')+' Nálada klesla.');}
  if(q.start===null){if(!ready(s))return out.length?{text:out.join(' ')}:null;q.start=s.day;}
  if(q.stage<=2){
   if(q.stage===0||!patient(s)){const id=pick(s);if(id){fall(s,q,id,'fever');q.stage=Math.max(1,q.stage);
    out.push(`${upper(nameOf(id))} má horečku a zůstává ležet. ${q.stage===2?'Léky už máš.':(lives(s,'hruby')&&id!=='hruby'?'Doktor Hrubý krčí rameny: „Léky mi došly.“ ':'Léky v osadě nejsou. ')+(lives(s,'ota')&&id!=='ota'?'Ota ví, kde by byly: ve skladu na kraji města.':'Mohly by být ve skladu na kraji města.')}`);}}
  }else if(q.sick){if(!patient(s)||s.day>=q.sick.since+coldDays(s)){const k=q.sick;if(patient(s))out.push(`${upper(nameOf(k.id))} už nemá rýmu${q.stage===4?', ošetřovna pomohla':''}.`);recover(s,q);q.coldDay=s.day+COLD_EVERY;}}
  else if(s.day>=q.coldDay){const id=pickCold(s,q.colds);if(id){fall(s,q,id,'cold');q.colds++;const n=coldDays(s);out.push(`${upper(nameOf(id))} má rýmu a ${n===1?'dnes odpočívá':`${n} dny odpočívá`}.${q.meds?' S léky to může být hned pryč.':''}`);}}
  return out.length?{text:out.join(' ')}:null;}
 function next(s){if(!obj(s?.d2))return null;const q=read(s);if(!q.stage||q.stage===4)return null;const k=patient(s);
  if(q.stage===1){if(q.trip)return {key:'depotRoad',text:'Výprava do skladu není u konce. Vrať se na cestu za potokem.'};
   if(!check(s,'road').ok)return null;
   if(s.sytost<HUNGER+KEEP&&!food(s))return {key:null,text:`Před cestou do skladu se najez, vezme ${HUNGER} % sytosti.`};
   return {key:'depotRoad',text:`${k?`${nameOf(k.id)} má horečku a léky došly. `:''}Vyraz do skladu na kraji města: cesta začíná na východě za potokem. Je to třetina dne.`};}
  if(q.stage===2)return k?{key:'patient',text:`Máš léky. Dones je nahoru: ${nameOf(k.id)}.`}:null;
  const miss=missing(s);if(!miss.length)return {key:'infirmary',text:'Postav na předním okraji dílny ošetřovnu, ať je nemoc příště kratší.'};
  const found=miss.some(([x])=>x!=='prkna')?req('./scrap.js','Scrap')?.find(s,miss.map(([x])=>x)):null;
  return {key:found?.key||null,need:miss.length===1&&miss[0][0]==='prkna'?COST.prkna:0,text:`Na ošetřovnu chybí ${miss.map(([x,n])=>`${NAMES[x]} ${have(s,x)}/${n} (${SOURCE[x]})`).join('; ')}.`};}
 function status(s){if(!obj(s?.d2))return null;const q=read(s);if(!q.stage)return null;const k=patient(s),left=k?.kind==='cold'?Math.max(1,k.since+coldDays(s)-s.day):0;
  const ill=k?`Nemoc: ${nameOf(k.id)}${left?`, ještě ${left} ${left===1?'den':'dny'}`:''}. `:q.stage>=3?`Nikdo není nemocný, další rýma může přijít ${q.coldDay}. den. `:'';
  if(q.stage===4)return {title:'Ošetřovna',stage:4,done:true,detail:`${ill}Rýma trvá jen 1 den a nahoře se hojíš dvakrát rychleji. Léky: ${q.meds}.`};
  return {title:TITLE,stage:q.stage,done:false,detail:ill+(next(s)?.text||check(s,q.stage===1?'road':q.stage===2?'treat':'build').reason)+(q.stage<3?' Kdo stůně, jen nepracuje a má horší náladu. Nikdo neumře ani neodejde.':'')};}
 // Kde stojí nemocný (značka cíle a tlačítko s léky).
 const actor=s=>{const k=patient(s);return !k?null:k.id==='marta'?s.d2.marta:members(s).find(m=>m.id===k.id)||null;};
 const api={TITLE,WAIT,TRIP,DETOUR,LEAVE_BY,HUNGER,HUNGER_FED,SQUEEZE,FEVER,COLD,COLD_EVERY,COLD_DAYS,HEAL,TELL_LOSS,TELL_GAIN,TELL_AFTER,SILENT_LOSS,SILENT_AFTER,COST,LOOT,SITES,DOORS,labels,
  fresh,ensure,migrate,setFast,patient,actor,sick,coldDays,check,view,choose,treatLabel,treat,build,healRate,watch,epilogue,morning,next,status};
 if(isNode)module.exports=api;else window.Depot=api;
})();
