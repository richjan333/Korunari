'use strict';
// Kapitola 8 „Třetí hlas“: noční čísla, tři antény, zaměření ústavu a natrvalo předpověď z vysílačky. Čistá pravidla bez scény; stav v s.d2.voice.
// stage: 0 nic (start = den první noci s čísly), 1 čísla slyšena, 2 zapsána (staví a míří se), 3 zaměřeno = hotovo.
(() => {
 const isNode=typeof module!=='undefined',req=(p,g)=>isNode?require(p):window[g]; // líně kvůli kruhové závislosti s campaign.js
 const CM=()=>req('./campaign.js','Campaign'),COM=()=>req('./community.js','Community'),TREES=()=>req('./trees.js','Trees'),DEF=()=>req('./defense.js','Defense');
 const TITLE='Třetí hlas',WAIT=2,EVERY=3,NEED=3,MOOD_LOSS=4,REACH=1.9,NUMBERS='12, 7, 31, 4';
 const COST={soucastky:1,prkna:2,hrebiky:2};
 const NAMES={soucastky:'součástky',prkna:'prkna',hrebiky:'hřebíky'};
 const SOURCE={soucastky:'součástky jsou na šrotu cestou ke kůlně nebo u pocestného obchodníka',prkna:'prkna řeže Marta z klád',hrebiky:'hřebíky jsou na šrotu u rezavého plotu'};
 const labels={listen:'Zapsat čísla z vysílačky',focus:'Zaměřit třetí hlas',forecast:'Poslechnout předpověď z vysílačky',take:'Sundat anténu (vrátí materiál)'};
 const SIGNAL=['','slabý','slušný','dobrý','výborný'];
 // Každé špatné místo odporuje právě jedné stopě; ústav sedí na všechny tři.
 const CLUES=['Hlas sílí, když se anténa natočí na východ, za potok.','Shora zní čistěji než zdola. Jde odněkud z kopce, ne z nížiny.','V pozadí hučí stroj. Ať je to kdekoli, pořád tam jde proud.'];
 const NOISE='Tahle anténa slyší jen šum. Výš na kmeni by slyšela líp.';
 const PLACES=[
  {id:'hlaska',name:'Požární hláska',text:'na východ, na kopci, dávno bez proudu',breaks:2,miss:'Z hlásky se ozve jen vítr v drátech. Bez proudu nemá kdo vysílat.'},
  {id:'sklad',name:'Sklad na kraji města',text:'na východ, v nížině, s vlastním proudem',breaks:1,miss:'Směrem ke skladu není slyšet vůbec nic. Ani šum. Divné ticho.'},
  {id:'ustav',name:'Výzkumný ústav',text:'na východ, na kopci, s vlastním proudem',breaks:null},
  {id:'vysilac',name:'Starý vysílač',text:'na západ, na kopci, s vlastním proudem',breaks:0,miss:'Vysílač jen pobrukuje sám pro sebe. Hlas zeslábl.'}];
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null;
 const have=(s,k)=>{const n=s?.inv?.[k];return Number.isFinite(n)&&n>0?n:0;};
 const past=(v,day)=>Number.isInteger(v)&&v>=1&&(!Number.isInteger(day)||v<=day);
 const signalAt=y=>y<1?1:y<4?2:y<6?3:4;
 const fresh=()=>({version:1,stage:0,start:null,nightDay:null,antennas:[],wrong:[],missDay:null,tired:{},doneDay:null,seen:false});
 function clean(raw,day){const r=obj(raw),q=fresh();if(!r)return q;
  q.start=past(r.start,day)?r.start:null;if(q.start===null)return q;
  q.stage=Number.isInteger(r.stage)?Math.max(0,Math.min(3,r.stage)):0;q.nightDay=past(r.nightDay,day)?r.nightDay:null;
  if(q.stage>=2)for(const a of Array.isArray(r.antennas)?r.antennas:[])if(obj(a)&&q.antennas.length<NEED&&typeof a.tree==='string'&&TREES().tree(a.tree)&&!q.antennas.some(b=>b.tree===a.tree)&&Number.isFinite(a.y)&&a.y>=0&&a.y<=12)q.antennas.push({tree:a.tree,y:a.y});
  if(q.stage===2){q.wrong=PLACES.filter(p=>p.breaks!==null&&Array.isArray(r.wrong)&&r.wrong.includes(p.id)).map(p=>p.id);q.missDay=past(r.missDay,day)?r.missDay:null;}
  for(const [id,n] of Object.entries(obj(r.tired)||{}))if((id==='marta'||COM().byId(id))&&Number.isFinite(n)&&n>0)q.tired[id]=Math.min(n,MOOD_LOSS);
  if(q.stage===3){q.doneDay=past(r.doneDay,day)?r.doneDay:Number.isInteger(day)?day:null;q.seen=r.seen===true;}
  return q;}
 const read=s=>clean(s?.d2?.voice,s?.day);
 function ensure(s){if(!obj(s?.d2))return null;const q=read(s);return obj(s.d2.voice)?Object.assign(s.d2.voice,q):s.d2.voice=q;}
 function migrate(s){if(obj(s?.d2)&&s.d2.voice!==undefined)s.d2.voice=clean(s.d2.voice,s.day);return s;}
 // Kapitola se otevře nejdřív dva dny po dohodě s Liborem.
 const ready=s=>{const t=s?.d2?.story;return !!obj(t)&&t.stage===4&&s.day>=(Number.isInteger(t.stageDay)?t.stageDay:0)+WAIT;};
 const isDay=s=>/day$/.test(s?.stage2||'');
 const lives=(s,id)=>(s?.d2?.community?.members||[]).some(m=>m.id===id);
 const people=s=>[...(s.d2.marta?.here?['marta']:[]),...(s.d2.community?.members||[]).map(m=>m.id)];
 const broadcast=(q,day)=>q.start!==null&&q.stage<3&&day>=q.start&&(day-q.start)%EVERY===0;

 // Kam se dá anténa upevnit: kmen u každé postavené paluby a ze země i volné smrky na mýtině. at = místo, kde má hráč stát.
 function mounts(s){const d=s?.d2,out=[];if(!obj(d))return out;const T=TREES(),BL=req('./base-layout.js','BaseLayout'),TD=req('./tree-decks.js','TreeDecks');
  const add=(id,level,y,rect,tree)=>{const t=typeof tree==='string'?T.tree(tree):T.list().find(q=>Math.hypot(q.x-tree[0],q.z-tree[1])<.05);if(!t)return;
   const cx=(rect[0]+rect[2])/2,cz=(rect[1]+rect[3])/2,L=Math.hypot(cx-t.x,cz-t.z),ux=L>.05?(cx-t.x)/L:0,uz=L>.05?(cz-t.z)/L:1,k=t.r+.6,fit=(v,a,b)=>Math.max(a+.3,Math.min(b-.3,v));
   out.push({id,tree:t.id,name:t.name,level,y,x:t.x,z:t.z,signal:signalAt(y),at:[fit(t.x+ux*k,rect[0],rect[2]),y,fit(t.z+uz*k,rect[1],rect[3])]});};
  for(const b of BL.list){if(b.key&&!d[b.key]||b.level===2&&d.martaHome)continue;
   const v=b.level===2?TD.martaView?.(s):null;add(b.id,b.level,b.y,v?.ok?v.rect:b.rect,v?.ok?'mid:2':b.tree);}
  for(const v of TD.view(s))if(!v.span||v.span==='ready')add(v.id,v.level,v.y,v.rect,v.tree);
  try{for(const v of req('./tree-expedition.js','TreeExpedition').viewAll(s))if(v.built)add(v.id,v.level,3.3,v.rect,v.tree.id);}catch(_){/* neúplný save */}
  for(const t of T.list())if(t.id!=='main'&&t.z>-6.5)out.push({id:'zem:'+t.id,tree:t.id,name:t.name,level:0,y:0,x:t.x,z:t.z,signal:1,at:[t.x,0,t.z+t.r+.7]});
  return out;}
 // Nejbližší kmen, na který hráč právě dosáhne.
 function here(s){if(!s||s.climbing||s.down||s.upperClimb||s.bridgeWalk||s.ladderWalk)return null;const dist=m=>Math.hypot(s.x-m.x,s.z-m.z);
  return mounts(s).filter(m=>m.level===(s.level||0)&&dist(m)<REACH).sort((a,b)=>dist(a)-dist(b))[0]||null;}
 // Rada pro značku: nejlepší volný strom; ze země ten nejblíž žebříku.
 function nextMount(s){const used=read(s).antennas.map(a=>a.tree),far=m=>Math.hypot(m.x+1.42,m.z-1.66);
  return mounts(s).filter(m=>!used.includes(m.tree)).sort((a,b)=>b.signal-a.signal||far(a)-far(b))[0]||null;}
 // Síla příjmu = součet výšek; Tomáš si s rádiem poradí i se slabším signálem.
 const power=(s,q)=>q.antennas.reduce((n,a)=>n+signalAt(a.y),0)+(lives(s,'tomas')?2:0);
 const clear=(s,q)=>{const n=power(s,q);return n>=8?3:n>=5?2:1;};
 function focus(s){const q=read(s);if(q.stage!==2||q.antennas.length<NEED)return null;const n=clear(s,q);
  return {clues:CLUES.map((text,i)=>i<n?{ok:true,text}:{ok:false,text:NOISE}),places:PLACES.map(p=>({id:p.id,name:p.name,text:p.text,wrong:q.wrong.includes(p.id)})),
   help:lives(s,'tomas')?'Tomáš drží sluchátko a po chvíli kývne: „Teď to točte pomalu. Šum odečtu.“':'',signal:q.antennas.map(a=>SIGNAL[signalAt(a.y)])};}
 const missing=s=>Object.entries(COST).filter(([k,n])=>have(s,k)<n);
 function check(s,op,arg){const no=reason=>({ok:false,reason}),q=read(s);
  if(!['listen','antenna','raise','take','focus'].includes(op))return no('Takovou práci neznám.');
  if(q.start===null||q.stage===0)return no('Vysílačka zatím mlčí.');
  if(q.stage===3)return no('Třetí hlas už je zaměřený.');
  if(s.d2dead||!isDay(s))return no('Tohle počká na den.');
  if(op==='listen')return q.stage===1?{ok:true,reason:''}:no('Čísla už máš zapsaná.');
  if(q.stage<2)return no('Nejdřív si u vysílačky zapiš čísla.');
  if(op==='focus'){if(q.antennas.length<NEED)return no(`Antény ${q.antennas.length}/${NEED}. Bez tří směrů to nejde.`);
   if(q.missDay===s.day&&!lives(s,'tomas'))return no('Hlas se pro dnešek ztratil. Zkus to zítra.');
   if(arg===undefined)return {ok:true,reason:''};const p=PLACES.find(x=>x.id===arg);
   return !p?no('Takové místo neznám.'):q.wrong.includes(p.id)?no('Tam už jsme poslouchali.'):{ok:true,reason:'',place:p};}
  const m=here(s);if(!m)return no('Dojdi ke kmeni.');const old=q.antennas.find(a=>a.tree===m.tree);
  if(op==='take')return old&&Math.abs(old.y-m.y)<.6?{ok:true,reason:'',mount:m}:no('Tady žádná anténa není.');
  if(op==='raise')return old&&m.y>old.y+.6?{ok:true,reason:'',mount:m}:no('Výš už to odsud nejde.');
  if(old)return no('Na tomhle stromě už anténa je. Vyber jiný.');
  if(q.antennas.length>=NEED)return no('Tři antény stačí.');
  const miss=missing(s);return miss.length?no(`Chybí: ${miss.map(([k,n])=>`${NAMES[k]} ${have(s,k)}/${n}`).join(', ')}.`):{ok:true,reason:'',mount:m};}
 function label(s,op){const m=here(s);if(op==='antenna')return `Upevnit anténu na kmen (1 součástka, 2 prkna, 2 hřebíky; signál ${SIGNAL[m?.signal||1]})`;
  return op==='raise'?`Přendat anténu výš (signál ${SIGNAL[m?.signal||1]})`:labels[op];}
 function apply(s,op,arg){const r=check(s,op,arg);if(!r.ok)return r;const q=ensure(s);
  if(op==='listen'){q.stage=2;return {ok:true,text:`„${NUMBERS}.“ Pořád dokola, klidně, jako když někdo předčítá.\n\n`+
   (lives(s,'lenka')?'Lenka se přestala usmívat. „To nejsou souřadnice. To jsou stromy. Dvanáctka je ten, na kterém stojí dílna.“ Víc říct nechtěla.':'Na kmeni za dílnou je pod mechem plechový štítek. Dvanáct. První číslo z vysílačky je strom, na kterém bydlíš.')+
   `\n\nOdkud hlas mluví? Na to jsou potřeba tři antény na třech různých stromech. Čím výš, tím líp uslyší.`};}
  if(op==='focus'){if(!r.place)return {ok:true,text:''};
   if(r.place.breaks!==null){q.wrong.push(r.place.id);q.missDay=s.day;return {ok:true,hit:false,text:r.place.miss+(lives(s,'tomas')?' Tomáš už ladí znovu.':' Zítra to zkusíme jinam.')};}
   Object.assign(q,{stage:3,doneDay:s.day,wrong:[],missDay:null});return {ok:true,hit:true,text:'Všechny tři antény ukázaly na kopec za potokem. Na výzkumný ústav. „…dvanáct. Vlhkost stoupá. Sedm. Otřesy, blíží se.“ Mezi čísly někdo čte, co se v lese děje.'};}
  if(op==='take'){for(const [k,n] of Object.entries(COST))s.inv[k]=have(s,k)+n;q.antennas=q.antennas.filter(a=>a.tree!==r.mount.tree);return {ok:true,text:'Anténa je dole. Zkusím jiný strom.'};}
  if(op==='raise'){q.antennas.find(a=>a.tree===r.mount.tree).y=r.mount.y;return {ok:true,text:`Odsud slyší líp. Signál ${SIGNAL[r.mount.signal]}.`};}
  for(const [k,n] of Object.entries(COST))s.inv[k]-=n;q.antennas.push({tree:r.mount.tree,y:r.mount.y});const left=NEED-q.antennas.length;
  return {ok:true,text:`Anténa drží, signál ${SIGNAL[r.mount.signal]}. `+(left?`Ještě ${left===1?'jedna':'dvě'}, na jiném stromě.`:'Tři směry. Teď k vysílačce.')};}
 const epilogue=s=>({title:TITLE,text:(lives(s,'lenka')?'„Pracovala jsem pro ně,“ řekla Lenka u ohně. „Ty štítky jsem na kmeny přibíjela sama. Nikdy nám neřekli proč.“ Nikdo se nezlobil. Někdo jí přisunul hrnek.':'Kdo ty štítky na kmeny přibil, nevíme. Ale někdo ten les kdysi poslouchal strom po stromu.')+
  (lives(s,'tomas')?' Tomáš seděl u vysílačky do svítání a poprvé se nikoho nezeptal, jestli to dělá správně.':'')+
  '\n\nHlas neodpovídá na otázky. Ale když víš, jak ho poslouchat, řekne předem, kdy přijde déšť a kdy nájezd. Dá se u něj i usnout.\n\nU jednoho čísla pokaždé jen mlčí. Je to strom u skladu na kraji města.'});
 // Nálada klesne jen do dalšího rána: přesně to, co ubylo, se zase vrátí.
 function rest(s,q){const c=obj(s.d2.community);if(c)for(const [id,n] of Object.entries(q.tired))if(people(s).includes(id)){c.foodMood=obj(c.foodMood)||{};c.foodMood[id]=Math.min(100,COM().moodOf(s,id)+n);}q.tired={};}
 function tire(s,q){const c=obj(s.d2.community);if(!c)return;c.foodMood=obj(c.foodMood)||{};
  for(const id of people(s)){const m=COM().moodOf(s,id),n=Math.min(MOOD_LOSS,m);c.foodMood[id]=m-n;if(n>0)q.tired[id]=n;}}
 // Volat jednou po s.day++; nightDay se ukládá, takže načtení noc nezopakuje.
 function morning(s){if(!obj(s?.d2)||(!obj(s.d2.voice)&&!ready(s)))return null;const q=ensure(s),night=s.day-1;
  if(q.nightDay===s.day)return null;q.nightDay=s.day;rest(s,q);
  if(q.start===null){if(ready(s))q.start=s.day;return null;}
  if(q.stage===3){const f=forecast(s),out=[];if(f.rain?.inDays===1)out.push('zítra v noci bude pršet');if(f.raid?.inDays===2)out.push(`za dva dny v noci přijde nájezd (síla ${f.raid.strength}, obrana ${f.defense})`);
   return out.length?{text:`Vysílačka hlásí: ${out.join(' a ')}.`}:null;}
  if(!broadcast(q,night))return null;const first=q.stage===0;tire(s,q);if(first)q.stage=1;
  return {text:first?`Vysílačka se v noci sama rozezněla a hodinu opakovala: ${NUMBERS}. Nikdo pořádně nespal.`:'Vysílačka zase půl noci odříkávala čísla. Osada je nevyspalá, do zítřka to přejde.'};}
 const night=s=>obj(s?.d2)&&broadcast(read(s),s.day)?`Z vysílačky se ozval klidný hlas: „${NUMBERS}.“ A znovu od začátku.`:'';
 // Jen skutečné rozvrhy hry: déšť z campaign.js, nájezd z defense.js.
 function forecast(s){if(!obj(s?.d2)||read(s).stage!==3)return null;let rain=null;for(let n=s.day;n<=s.day+3&&!rain;n++)if(CM().rainyNight(n))rain={day:n,inDays:n-s.day};
  return {rain,raid:DEF().upcoming(s),defense:DEF().points(s)};}
 const when=n=>n===0?'dnes v noci':n===1?'zítra v noci':`za ${n} ${n<5?'dny':'dní'} v noci`;
 function forecastText(s){const f=forecast(s);if(!f)return '';
  return `Déšť: ${f.rain?when(f.rain.inDays):'nejbližší tři noci ne'}. `+(f.raid?`Nájezd: ${when(f.raid.inDays)}, síla ${f.raid.strength}, obrana ${f.defense}${f.defense>=f.raid.strength?' stačí':' nestačí'}.`:'Nájezd: nic se neblíží.');}
 function next(s){if(!obj(s?.d2))return null;const q=read(s);if(!q.stage||q.stage===3)return null;
  if(q.stage===1)return {key:'storyRadio',text:'Vysílačka v noci opakovala čísla. Dojdi k ní a zapiš si je.'};
  if(q.antennas.length<NEED){const miss=missing(s),head=`Třetí hlas: antény ${q.antennas.length}/${NEED}.`;
   const found=miss.some(([k])=>k!=='prkna')?req('./scrap.js','Scrap')?.find(s,miss.map(([k])=>k)):null;
   if(miss.length)return {key:found?.key||null,need:miss.length===1&&miss[0][0]==='prkna'?COST.prkna:0,text:`${head} Na další chybí ${miss.map(([k,n])=>`${NAMES[k]} ${have(s,k)}/${n} (${SOURCE[k]})`).join('; ')}.`};
   const m=nextMount(s);return {key:m?'voiceMount':null,text:`${head} Další upevni na jiný strom, čím výš, tím líp${m?` (${m.name}${m.level?'':', stačí ze země'})`:''}.`};}
  return check(s,'focus').ok?{key:'storyRadio',text:'Tři antény poslouchají. U vysílačky zaměř, odkud hlas mluví.'}:null;}
 function status(s){if(!obj(s?.d2))return null;const q=read(s);if(!q.stage)return null;
  if(q.stage===3)return {title:'Předpověď z vysílačky',stage:3,done:true,detail:forecastText(s)};
  return {title:TITLE,stage:q.stage,done:false,detail:(next(s)?.text||check(s,'focus').reason)+(q.antennas.length?` Signál antén: ${q.antennas.map(a=>SIGNAL[signalAt(a.y)]).join(', ')}.`:'')+' Každou třetí noc se osada kvůli číslům hůř vyspí.'};}
 const api={TITLE,WAIT,EVERY,NEED,MOOD_LOSS,COST,NUMBERS,PLACES,labels,fresh,ensure,migrate,mounts,here,nextMount,signalAt,focus,check,apply,label,epilogue,morning,night,forecast,forecastText,next,status};
 if(isNode)module.exports=api;else window.Voice=api;
})();
