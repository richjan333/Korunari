'use strict';
// Příběh po „Světle pro ostatní“, kapitola „Pětka z autobusu“. Čistá pravidla bez scény; stav v s.d2.story.
// stage: 0 nic, 1 vysílačka stojí, 2 Libor se ozval, 3 balík předán, 4 rozhodnuto (pact = 'tools' | 'food').
(() => {
 const isNode=typeof module!=='undefined',CM=()=>isNode?require('./campaign.js'):window.Campaign,RAD=()=>isNode?require('./radio.js'):window.Radio;
 const GIFT_EVERY=3,DROP=[-14.6,0,25.2]; // zastávka u cesty ke kůlně, stranou od vraku vozíku (scrap.js)
 const TITLE='Pětka z autobusu';
 const labels={radio:'Přidat k rádiu vysílač (3 součástky, 2 prkna, 5 m kabelu)',call:'Zavolat Liborovi',parcel:'Nechat balík u cesty (6 jídel + 1 plachta)',tools:'Dohoda: řemeslo za součástky',food:'Dohoda: brambory za konzervy'};
 const COST={radio:{soucastky:3,prkna:2,kabel:5},call:{},parcel:{plachty:1},tools:{prkna:10},food:{brambory:4}};
 const STAGE={radio:0,call:1,parcel:2,tools:3,food:3},FOOD=['brambory','pecene','korinky','maso','konzervy'],FOOD_NEED=6;
 const GIFT={tools:{soucastky:2,hrebiky:3},food:{konzervy:2,osivo:1}};
 const NAMES={soucastky:'součástky',prkna:'prkna',kabel:'kabel',plachty:'plachty',brambory:'brambory',hrebiky:'hřebíky',konzervy:'konzervy',osivo:'osivo'};
 // Kája čekala na dospělé z autobusu; pokud v osadě žije, Libor ji pozná.
 const kaja=s=>(s?.d2?.community?.members||[]).some(m=>m.id==='kaja');
 const text=(s,op)=>({
  radio:'Praská to, ale žije. Doteď jsi jen poslouchal, teď tě konečně uslyší i ostatní. Teď zavolat tomu, kdo se podepsal „L.“',
  call:'„Tady Libor. Řídil jsem autobus, dokud bylo kam jet. Je nás pět a sedíme v něm dodnes. Dva jsou nemocní, jídlo došlo včera.“ '+(kaja(s)?'Kája vedle tebe ztuhla: „To je pan řidič. Říkal, že se vrátí.“':'Chvíli je slyšet jen šum. „Bylo s námi ještě dítě. Šli jsme pro pomoc a zpátky jsme netrefili.“'),
  parcel:'Balík je u cesty, plachta přes něj. Ráno tam nebude. Snad si ho vezmou ti správní.',
  tools:'„Prkna jsou k nezaplacení. Autobus rozebereme na součástky a dáme vám vědět.“ Od teď máte v lese sousedy.',
  food:'„Osázíme střechu autobusu. V kufru zbyly konzervy, o ty se rozdělíme.“ Od teď máte v lese sousedy.'})[op];
 const epilogue=s=>({title:TITLE,text:'Mezi stromy teď po večerech svítí dvě světla. '+(kaja(s)?'Kája Liborovi odpustila, ale jen napůl. Prý až uvidí, že opravdu přijede.':'Libor se pokaždé ptá na dítě z autobusu. Někde v lese ještě je.')+' A ve vysílačce se občas ozve třetí hlas, který neodpovídá.'});
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null;
 const have=(s,k)=>{const n=s?.inv?.[k];return Number.isFinite(n)&&n>0?n:0;};
 const past=(v,day)=>Number.isInteger(v)&&v>=1&&(!Number.isInteger(day)||v<=day);
 const fresh=()=>({version:1,stage:0,stageDay:null,pact:null,giftDay:null,pending:null,seen:false});
 function clean(raw,day){const r=obj(raw),q=fresh();if(!r)return q;
  q.stage=Number.isInteger(r.stage)?Math.max(0,Math.min(4,r.stage)):0;q.pact=['tools','food'].includes(r.pact)?r.pact:null;
  if(q.stage===4&&!q.pact)q.stage=3;if(q.stage<4)q.pact=null;
  q.stageDay=past(r.stageDay,day)?r.stageDay:null;q.giftDay=past(r.giftDay,day)?r.giftDay:q.pact&&Number.isInteger(day)?day:null;
  q.pending=q.pact&&r.pending===true?true:null;q.seen=q.stage===4&&r.seen===true;return q;}
 const read=s=>clean(s?.d2?.story,s?.day);
 function ensure(s){if(!obj(s?.d2))return null;const q=read(s);return obj(s.d2.story)?Object.assign(s.d2.story,q):s.d2.story=q;}
 function migrate(s){if(obj(s?.d2)&&s.d2.story!==undefined)s.d2.story=clean(s.d2.story,s.day);return s;}
 const open=s=>Number.isInteger(s?.d2?.beacon?.doneDay)&&s.day>=s.d2.beacon.doneDay;
 const isDay=s=>/day$/.test(s?.stage2||'');
 const foodOf=s=>FOOD.reduce((n,k)=>n+have(s,k),0);
 function check(s,op){const no=reason=>({ok:false,reason});
  if(!Object.hasOwn(STAGE,op))return no('Takovou práci neznám.');
  if(!open(s))return no('Nejdřív musí někdo odpovědět na signální světlo.');
  if(s.d2dead||!isDay(s))return no('Tohle počká na den.');
  if(op==='radio'&&!RAD()?.built(s))return no('Nejdřív postav na stůl rádio z lesní kůlny.');
  const q=read(s);if(q.stage!==STAGE[op])return no(q.stage>STAGE[op]?'Tohle už je hotové.':'Nejdřív dokonči předchozí krok.');
  if(STAGE[op]===3&&q.stageDay!==null&&s.day<=q.stageDay)return no('Libor se ozve zítra, až balík najdou.');
  const miss=Object.entries(COST[op]).filter(([k,n])=>have(s,k)<n).map(([k,n])=>`${NAMES[k]} ${have(s,k)}/${n}`);
  if(op==='parcel'&&foodOf(s)<FOOD_NEED)miss.unshift(`jídlo ${foodOf(s)}/${FOOD_NEED}`);
  return miss.length?no(`Chybí: ${miss.join(', ')}.`):{ok:true,reason:''};}
 function apply(s,op){const r=check(s,op);if(!r.ok)return r;const q=ensure(s);
  for(const [k,n] of Object.entries(COST[op]))s.inv[k]-=n;
  if(op==='parcel'){let left=FOOD_NEED;for(const k of FOOD){const n=Math.min(left,have(s,k));if(n){s.inv[k]-=n;left-=n;}}}
  if(op==='tools'||op==='food'){q.pact=op;q.giftDay=s.day;}
  q.stage++;q.stageDay=s.day;return {ok:true,text:text(s,op)};}
 // Dar sousedů leží u cesty, dokud si ho hráč nevyzvedne; další přijde až po vyzvednutí (nic se nehromadí).
 function morning(s){if(!obj(s?.d2?.story))return null;const q=ensure(s);
  if(q.stage===3&&q.stageDay===s.day-1)return {text:'Balík od cesty zmizel. Místo něj tam leží pět oblázků v řadě. Zavolej Liborovi.'};
  if(q.stage!==4||q.pending||s.day<q.giftDay+GIFT_EVERY)return null;
  q.pending=true;return {text:'Sousedé z autobusu nechali u cesty balík. Vyzvedni si ho.'};}
 const giftText=q=>Object.entries(GIFT[q.pact]).map(([k,n])=>`${NAMES[k]} ${n}`).join(', ');
 function collect(s){const q=read(s);if(!q.pending)return {ok:false,reason:'Teď tu nic neleží.'};if(s.d2dead||!isDay(s))return {ok:false,reason:'Tohle počká na den.'};
  const inv={...s.inv};for(const [k,n] of Object.entries(GIFT[q.pact]))inv[k]=have(s,k)+n;
  const P=CM().pack;if(P.load(inv)>P.cap+1e-9)return {ok:false,reason:'Batoh je plný. Ulož něco do regálu a vrať se.'};
  Object.assign(s.inv,inv);Object.assign(ensure(s),{pending:null,giftDay:s.day});return {ok:true,text:`Od sousedů: ${giftText(q)}.`};}
 function next(s){if(!open(s))return null;const q=read(s),miss=op=>{const r=check(s,op);return r.ok?'':' '+r.reason;};
  if(q.stage!==2&&q.stage<4&&RAD()&&!RAD().built(s))return RAD().next(s,true);
  if(q.stage===0)return {key:check(s,'radio').ok?'storyRadio':null,text:'Kdo je „L.“? Přidej k rádiu vysílač, ať mu můžeš odpovědět.'+miss('radio')};
  if(q.stage===1)return {key:'storyRadio',text:'Vysílačka praská. Zavolej tomu, kdo se podepsal „L.“'};
  if(q.stage===2)return {key:check(s,'parcel').ok?'storyDrop':null,text:'Libor a jeho lidé hladoví. Dones k cestě 6 jídel a plachtu.'+miss('parcel')};
  if(q.stage===3)return q.stageDay!==null&&s.day<=q.stageDay?null:{key:check(s,'tools').ok||check(s,'food').ok?'storyRadio':null,text:'Libor čeká na vysílačce. Domluv se, čím si budete pomáhat (10 prken, nebo 4 brambory).'};
  return q.pending?{key:'storyDrop',text:'Sousedé z autobusu nechali u cesty balík. Vyzvedni si ho.'}:null;}
 function status(s){if(!open(s))return null;const q=read(s);
  return {title:TITLE,stage:q.stage,done:q.stage===4,detail:q.stage===4?`Sousedé posílají každý třetí den: ${giftText(q)}.${q.pending?' Balík teď leží u cesty.':''}`:next(s)?.text||'Balík je na cestě. Počkej do rána.'};}
 const api={GIFT_EVERY,GIFT,COST,DROP,FOOD_NEED,TITLE,labels,epilogue,fresh,ensure,migrate,check,apply,morning,collect,next,status};
 if(isNode)module.exports=api;else window.Story=api;
})();
