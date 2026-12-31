'use strict';
// Generované mise: výzvy pro hotovou osadu. Čistá pravidla bez scény; stav v s.d2.missions.
// Každé ráno visí na nástěnce u žebříku nové zakázky (lehká, střední, těžká). Přijatá je vždy jen jedna, má termín a odměnu.
// Zadání se neukládá: vždy znovu vznikne z {seed, den, pověst, pořadí}, takže načtení hry nabídku nepřelosuje. Ukládá se jen postup.
// Ekonomika: odměna nikdy není nic z toho, co bere obchodník (prkna, klády, brambory), takže mise a obchod netvoří smyčku.
(() => {
 const isNode=typeof module!=='undefined';
 const CM=()=>isNode?require('./campaign.js'):window.Campaign,DEF=()=>isNode?require('./defense.js'):window.Defense; // líně kvůli kruhové závislosti
 const FIRST_DAY=6,HOME=[2.4,0,5.4],NEAR=2,NEAR_HOME=1.5,MOOD=4,SEARCH_COST=3,NEST_WAVE=3,NEST_RANGE=9,SPEED=3.45;
 // Místa v lese. „clue“ je nápověda při pátrání: místo popisuje, ale nejmenuje.
 const SITES={
  plot:{name:'Rezavý plot u cesty',to:'k rezavému plotu',pos:[-7.5,0,13],clue:'„Zatrhl jsem si rukáv o zrezivělý drát. Není to daleko od vašeho žebříku.“'},
  tabor:{name:'Staré tábořiště v kapradí',to:'ke starému tábořišti',pos:[-13.4,0,13.2],clue:'„Přespal jsem v kapradí na druhé straně mýtiny. Někdo tam kdysi schoval bedýnku s jídlem.“'},
  vozik:{name:'Vrak vozíku v kapradí',to:'k vraku vozíku',pos:[-12.5,0,23.5],clue:'„Seděl jsem na něčem, co mělo kola, ale tahal to kůň, ne motor.“'},
  pristresek:{name:'Zřícený přístřešek',to:'ke zřícenému přístřešku',pos:[-19.5,0,33],clue:'„Chtěl jsem se schovat před deštěm, ale střecha už ležela na zemi.“'},
  kulna:{name:'Lesní kůlna',to:'k lesní kůlně',pos:[-24,0,37],clue:'„Z dálky jsem viděl kus rudé látky na tyči a zamířil rovnou k ní.“'},
  potok:{name:'Břeh potoka',to:'na břeh potoka',pos:[6.45,0,4.6],clue:'„Umyl jsem si nohy a poslouchal vodu. Vaše koruny jsem měl skoro nad hlavou.“'},
  boruvky:{name:'Borůvková mýtina',to:'na borůvkovou mýtinu',pos:[29,0,11],clue:'„Mám modré prsty i zuby. Tady bych vydržel do podzimu.“'},
  posed:{name:'Spadlý posed',to:'ke spadlému posedu',pos:[37.6,0,22.4],clue:'„Myslivci odsud kdysi vyhlíželi zvěř. Teď by viděli leda trávu.“'},
  koryto:{name:'Vyschlé koryto se šrotem',to:'k vyschlému korytu',pos:[27.4,0,34],clue:'„Voda tudy dávno neteče, ale co přinesla, to tu nechala: pneumatiky, sud, kus korby.“'},
  autobus:{name:'Opuštěný autobus',to:'k opuštěnému autobusu',pos:[36.8,0,-1.5],clue:'„Čekal jsem na odjezd. Řidič už ale asi nepřijde.“'}};
 const IDS=Object.keys(SITES),far=id=>Math.hypot(SITES[id].pos[0]-HOME[0],SITES[id].pos[2]-HOME[2]),FAR=IDS.filter(id=>far(id)>18);
 const FORMS={prkna:['prkno','prkna','prken'],klady:['kláda','klády','klád'],hrebiky:['hřebík','hřebíky','hřebíků'],srot:['kus šrotu','kusy šrotu','kusů šrotu'],konzervy:['konzerva','konzervy','konzerv'],brambory:['brambora','brambory','brambor'],
  jidlo:['hotová porce','hotové porce','hotových porcí'],soucastky:['součástka','součástky','součástek'],plachty:['plachta','plachty','plachet'],kabel:['metr kabelu','metry kabelu','metrů kabelu'],osivo:['osivo','osiva','osiv'],
  chair:['židle','židle','židlí'],table:['stůl','stoly','stolů'],shelf:['regál','regály','regálů'],torch:['louč','louče','loučí'],
  krysa:['krysa','krysy','krys'],den:['den','dny','dní'],mise:['mise','mise','misí'],bod:['bod','body','bodů']};
 const amount=(k,n)=>`${n} ${FORMS[k][n===1?0:n>1&&n<5?1:2]}`,list=o=>Object.entries(o).map(([k,n])=>amount(k,n)).join(', ');
 const ACC={'prkno':'prkno','hotová porce':'hotovou porci','židle':'židli'},acc=(k,n)=>n===1?'1 '+(ACC[FORMS[k][0]]||FORMS[k][0].replace(/a$/,'u')):amount(k,n),accList=o=>Object.entries(o).map(([k,n])=>acc(k,n)).join(', '); // 4. pád
 const MEALS=['pecene','korinky','maso'],WHO=['Mlynář od dolního toku','Včelařka z pasek','Poutníci od silnice','Lidé z lomu','Dřevaři zpoza hřebene','Rodina z hájovny'];
 // Pověst: každý stupeň přidá stálou výhodu a mise ztíží. Dosažený stupeň se neztrácí.
 const RANKS=[{at:0,name:'Neznámá osada',perk:''},{at:5,name:'Dobří sousedé',perk:'O kilo větší batoh.'},{at:12,name:'Spolehlivá osada',perk:'Znáš lesní zkratky: chodíš o 8 % rychleji. Na nástěnce visí o misi víc.'},
  {at:24,name:'Strážci korun',perk:'Sousedé drží stráž: obrana +1.'},{at:40,name:'Legenda lesa',perk:'Další kilo do batohu a odměny o polovinu větší.'}];
 const KINDS=['zasoby','hostina','vyroba','patrani','kuryr','krysy','najezd'],STAR_REP=[1,2,4];
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null,cnt=v=>Number.isSafeInteger(v)&&v>0?v:0,clampInt=(v,a,b)=>Number.isInteger(v)?Math.max(a,Math.min(b,v)):a;
 let fast=false;const setFast=v=>{fast=!!v;};
 function rng(...n){let h=2166136261;for(const x of n){h^=x|0;h=Math.imul(h,16777619);h^=h>>>13;}h>>>=0;return ()=>{h=h+0x6D2B79F5|0;let t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
 const shuffle=(a,R)=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 const rankOf=rep=>{let r=0;RANKS.forEach((x,i)=>{if(rep>=x.at)r=i;});return r;};
 const slots=rank=>rank>=2?4:3;
 const lineLength=(from,ids)=>{let p=from,d=0;for(const id of ids){const q=id==='home'?HOME:SITES[id].pos;d+=Math.hypot(q[0]-p[0],q[2]-p[2]);p=q;}return d;};
 // ---------- generátor ----------
 function make(seed,day,rank,idx){
  const kind=shuffle(KINDS,rng(seed,day,77))[idx],R=rng(seed,day,idx,rank),stars=[1,2,3,2][idx],k=stars-1,pick=a=>a[Math.floor(R()*a.length)],grow=n=>Math.round(n*(1+.12*rank)),who=pick(WHO);
  const m={kind,stars,day,idx,rank,who,rep:STAR_REP[k],days:2};
  if(kind==='zasoby'){const [item,base]=pick([['prkna',[12,20,32]],['klady',[8,14,22]],['hrebiky',[8,14,24]],['srot',[4,7,11]],['konzervy',[2,4,6]],['brambory',[4,8,12]]]);
   Object.assign(m,{item,need:grow(base[k]),site:pick(IDS.filter(x=>x!=='potok')),days:stars+2});
   m.title='Zásoby na cestu';m.text=`${who}: „Došly nám zásoby. Potřebujeme ${accList({[item]:m.need})}. Doneste to ${SITES[m.site].to}, vyzvedneme si to.“ Dá se nosit po částech.`;}
  else if(kind==='hostina'){Object.assign(m,{item:'jidlo',need:grow([3,5,8][k]),site:'home',days:stars+1});
   m.title='Hosté pod korunami';m.text=`${who}: „Přijdeme k vám a budeme mít hlad.“ Připrav na stůl u nástěnky ${acc('jidlo',m.need)} (pečené brambory, kořínky nebo maso).`;}
  else if(kind==='vyroba'){m.goods=pick([[{chair:2},{torch:3},{table:1}],[{chair:3,table:1},{shelf:2,torch:2},{table:2,torch:1}],[{chair:4,table:2},{shelf:3,chair:3},{table:2,shelf:2,torch:2}]][k]);m.site='home';m.days=stars+1;
   m.title='Práce pro Martu';m.text=`${who}: „Zařizujeme si nový domov.“ Nech vyrobit ${accList(m.goods)} a předej je u nástěnky. Kusy musí být ve skladu, ne na plošině.`;}
  else if(kind==='patrani'){m.steps=shuffle(IDS,R).slice(0,stars+1);const lost=pick([['Ztracený posel','Posel k nám nedorazil.','Posel sedí opřený o batoh a má vyvrtnutý kotník. „Já věděl, že ty vzkazy někdo přečte.“'],['Zatoulaný kluk','Kluk šel na houby a nevrátil se.','Kluk spí stočený v listí a košík má plný. Domů ho vezmou ještě dnes.'],['Zmizelý průzkumník','Průzkumník se měl vrátit včera.','Průzkumník žije. Jen ztratil brýle a bál se jít dál.']]);
   m.title=lost[0];m.found=lost[2];m.text=`${who}: „${lost[1]}“ Nechává za sebou vzkazy. Každý popisuje, kam šel dál, ale místo nejmenuje. Uhodni ho a prohledej okolí. Špatné místo stojí ${SEARCH_COST} % sytosti.`;}
  else if(kind==='kuryr'){const f=shuffle(FAR,R);m.stops=[[f[0]],[f[0],'home'],[f[0],f[1],'home']][k];m.time=Math.ceil(lineLength(HOME,m.stops)/SPEED*[1.7,1.45,1.3][k])+5;
   m.title=stars===1?'Lék nepočká':'Spěšná pošta';const names=m.stops.map(x=>x==='home'?'zpátky k nástěnce':SITES[x].to);
   m.text=`${who}: „Tohle musí být na místě hned.“ Vezmi balíček u nástěnky a běž ${names.join(', pak ')}. Máš na to ${m.time} vteřin. Když to nestihneš, můžeš to do termínu zkusit znovu.`;}
  else if(kind==='krysy'){m.site=pick(IDS.filter(x=>x!=='potok'&&x!=='plot'));m.need=[4,6,9][k]+rank;m.title='Krysí hnízdo';
   m.text=`${who}: „${SITES[m.site].name}: je tam hnízdo a nikdo tudy neprojde.“ Pobij ${acc('krysa',m.need)}. Vybíhají po třech. Vezmi si jídlo a jdi tam zdravý.`;}
  else{m.need=Math.min(8,[5,6,7][k]+Math.floor(rank/2));m.days=1;m.title='Velký nájezd';
   m.text=`${who}: „Táhne to k vám. Zítra v noci jsou tady.“ Přijetím je odlákáš od slabších sousedů. Obrana musí mít na konci zítřejší noci aspoň ${amount('bod',m.need)}. Pomůžou zábrany u žebříku i lidé na hlídce.`;}
  const x=(rank>=4?1.5:1)*stars,skip=m.item,pool=[{soucastky:2},{hrebiky:6},{plachty:1,osivo:2},{konzervy:2},{kabel:8}].filter(o=>!(skip in o));
  m.reward=Object.fromEntries(Object.entries(pick(pool)).map(([i,n])=>[i,Math.ceil(n*x)]));
  if(stars===3&&!m.reward.soucastky)m.reward.soucastky=2;
  return m;}
 // ---------- stav ----------
 const unlocked=s=>!!(obj(s?.d2)&&s.day>=FIRST_DAY&&s.d2.marta?.here&&s.d2.cover&&s.d2.beds);
 const freshSeed=s=>1+((cnt(s.d2.ratSeq)*7919+cnt(s.d2.ratsKilled)*104729+s.day*31+Math.floor(Math.max(0,+s.time||0)*10))%2147480000);
 // Vždy nová zkontrolovaná kopie; poškozený záznam nic nepřipíše.
 function clean(raw,s){const r=obj(raw),day=s.day,q={version:1,seed:0,rep:0,done:0,failed:0,streak:0,best:0,board:null,active:null};if(!r||!(Number.isSafeInteger(r.seed)&&r.seed>0))return q;
  q.seed=r.seed;for(const k of ['rep','done','failed','streak','best'])q[k]=Math.min(99999,cnt(r[k]));
  const b=obj(r.board);if(b&&b.day===day&&Number.isInteger(b.rank)&&RANKS[b.rank])q.board={day,rank:b.rank,taken:[...new Set((Array.isArray(b.taken)?b.taken:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<4))]};
  const a=obj(r.active);if(a&&Number.isInteger(a.day)&&a.day>=FIRST_DAY&&a.day<=day&&RANKS[a.rank]&&Number.isInteger(a.idx)&&a.idx>=0&&a.idx<slots(a.rank)){const m=make(q.seed,a.day,a.rank,a.idx),x=q.active={day:a.day,rank:a.rank,idx:a.idx,got:0};
   if(m.need)x.got=clampInt(a.got,0,m.need);
   if(m.steps){x.got=clampInt(a.got,0,m.steps.length-1);x.tried=(Array.isArray(a.tried)?a.tried:[]).filter(i=>SITES[i]);}
   const run=obj(a.run);if(m.stops&&run&&Number.isFinite(run.left)&&run.left>0)x.run={left:Math.min(m.time,run.left),leg:clampInt(run.leg,0,m.stops.length-1)};}
  return q;}
 function migrate(s){if(obj(s?.d2)&&s.d2.missions!==undefined)s.d2.missions=clean(s.d2.missions,s);return s;}
 function ensure(s){if(!unlocked(s))return null;let q=obj(s.d2.missions);if(!q||!q.seed){q=s.d2.missions=clean({seed:freshSeed(s)},s);}
  if(q.board?.day!==s.day)q.board={day:s.day,rank:rankOf(q.rep),taken:[]};return q;}
 const raw=s=>obj(s?.d2?.missions),rank=s=>rankOf(cnt(raw(s)?.rep));
 const cap=s=>3+(rank(s)>=1?1:0)+(rank(s)>=4?1:0),speed=s=>rank(s)>=2?1.08:1,guard=s=>rank(s)>=3?1:0;
 let memo=null;
 function active(s){const q=raw(s),a=q?.active;if(!a)return null;const key=[q.seed,a.day,a.rank,a.idx].join();if(memo?.key!==key)memo={key,m:make(q.seed,a.day,a.rank,a.idx)};return {...memo.m,...a,until:a.day+memo.m.days};}
 function offers(s){const q=ensure(s);if(!q)return [];return Array.from({length:slots(q.board.rank)},(_,i)=>make(q.seed,s.day,q.board.rank,i)).filter(m=>!q.board.taken.includes(m.idx));}
 // ---------- polohy a akce ----------
 const isDay=s=>/day$/.test(s.stage2||''),posOf=id=>id==='home'?HOME:SITES[id]?.pos||null;
 const at=(s,id)=>{const p=posOf(id);return !!p&&!s.level&&!s.climbing&&!s.down&&Math.hypot(s.x-p[0],s.z-p[2])<(id==='home'?NEAR_HOME:NEAR);};
 const stock=(s,k)=>cnt(s.world?.stock?.[k]),carried=(s,k)=>k==='jidlo'?MEALS.reduce((n,x)=>n+cnt(s.inv?.[x]),0):cnt(s.inv?.[k]);
 const stored=(s,k)=>{const keys=k==='jidlo'?MEALS:[k],st=obj(s.d2.store)||{};return CM().shelves(s).reduce((n,q)=>n+keys.reduce((t,x)=>t+cnt(st[q.id]?.[x]),0),0);};
 const defence=s=>DEF()?.points(s)||0;
 function accept(s,idx){const q=ensure(s),m=q&&offers(s).find(x=>x.idx===idx),no=reason=>({ok:false,reason});
  if(!m)return no('Tahle zakázka už na nástěnce není.');if(q.active)return no('Nejdřív dokonči rozdělanou misi, nebo ji vzdej.');if(!isDay(s)||s.d2dead)return no('Mise se přijímají ve dne.');
  q.board.taken.push(idx);q.active={day:s.day,rank:q.board.rank,idx,got:0,...(m.steps?{tried:[]}:{})};return {ok:true,reason:'',mission:active(s)};}
 function mood(s,n){const c=obj(s.d2.community);if(!c)return;c.foodMood=obj(c.foodMood)||{};for(const id of [...(s.d2.marta?.here?['marta']:[]),...(c.members||[]).map(m=>m.id)]){const v=c.foodMood[id];c.foodMood[id]=Math.max(0,Math.min(100,(Number.isFinite(v)?v:50)+n));}}
 // Věci s váhou odloží posel do prvního regálu, ostatní rovnou k hráči.
 function pay(s,reward){const C=CM(),sh=C.shelves(s)[0]?.id;let shelf=false;for(const [k,n] of Object.entries(reward)){if(C.pack.w[k]&&sh){const st=(s.d2.store||={})[sh]||={};st[k]=cnt(st[k])+n;shelf=true;}else s.inv[k]=cnt(s.inv[k])+n;}return shelf;}
 function finish(s,lead=''){const q=raw(s),m=active(s),before=rankOf(q.rep);q.active=null;q.done++;q.streak++;q.best=Math.max(q.best,q.streak);const bonus=q.streak%3===0?1:0;q.rep+=m.rep+bonus;mood(s,MOOD);
  const shelf=pay(s,m.reward),now=rankOf(q.rep),up=now>before?RANKS[now]:null;
  return {ok:true,done:true,rankUp:up,title:up?`Pověst roste: ${up.name}`:`Mise splněna: ${m.title}`,
   text:`${lead?lead+'\n\n':''}Odměna: ${list(m.reward)}${shelf?' (věci s váhou čekají v regálu)':''}. Pověst +${m.rep}${bonus?` a +1 za ${amount('mise',q.streak)} v řadě`:''}.${up?`\n\n${up.name}. ${up.perk}`:''}`};}
 function fail(s,why){const q=raw(s),m=active(s);if(!m)return null;q.active=null;q.failed++;q.streak=0;q.rep=Math.max(RANKS[rankOf(q.rep)].at,q.rep-1);return {ok:true,done:false,title:'Mise nesplněna: '+m.title,text:`${why} Řada úspěchů končí a pověst klesla o bod, stupeň ti ale zůstává.`};}
 const abandon=s=>active(s)?fail(s,'Misi vzdáváš. Co už sousedé dostali, si nechají.'):{ok:false,reason:'Žádná mise neběží.'};
 // Co jde udělat tady a teď: [{op,label}].
 function actions(s){const m=active(s);if(!m||!isDay(s)||s.d2dead||s.level)return [];const out=[];
  if((m.kind==='zasoby'||m.kind==='hostina')&&at(s,m.site)){const n=Math.min(carried(s,m.item),m.need-m.got);if(n>0)out.push({op:'give',label:`Odevzdat: ${acc(m.item,n)} (${m.got}/${m.need})`});}
  if(m.kind==='vyroba'&&at(s,'home')&&Object.entries(m.goods).every(([k,n])=>stock(s,k)>=n))out.push({op:'goods',label:'Předat vyrobený nábytek'});
  if(m.kind==='patrani'){const id=IDS.find(x=>at(s,x)&&!m.tried.includes(x)&&!m.steps.slice(0,m.got).includes(x));if(id)out.push({op:'search',site:id,label:'Hledat stopy: '+SITES[id].name});}
  if(m.kind==='kuryr'){if(!m.run&&at(s,'home'))out.push({op:'run',label:`Vzít balíček a vyběhnout (${m.time} s)`});
   else if(m.run&&at(s,m.stops[m.run.leg]))out.push({op:'leg',label:m.run.leg===m.stops.length-1?'Odevzdat balíček':'Předat balíček a vzít další'});}
  return out;}
 function act(s,op,site){const x=actions(s).find(a=>a.op===op&&(!site||a.site===site));if(!x)return {ok:false,reason:'Tohle teď nejde.'};const m=active(s),a=raw(s).active;
  if(op==='give'){let n=Math.min(carried(s,m.item),m.need-m.got);a.got+=n;for(const k of m.item==='jidlo'?MEALS:[m.item]){const t=Math.min(n,cnt(s.inv[k]));if(t){s.inv[k]-=t;n-=t;}}
   return a.got>=m.need?finish(s,m.kind==='hostina'?'Pod korunami se dlouho do večera jedlo a smálo.':'Všechno je na místě.'):{ok:true,text:`Odevzdáno ${a.got} / ${m.need}. Ještě zbývá ${amount(m.item,m.need-a.got)}.`};}
  if(op==='goods'){for(const [k,n] of Object.entries(m.goods))s.world.stock[k]-=n;s.world.rev=(s.world.rev|0)+1;return finish(s,'Marta každý kus ještě jednou pohladila a pustila ho do světa.');}
  if(op==='search'){if(x.site!==m.steps[m.got]){a.tried.push(x.site);s.sytost=Math.max(1,s.sytost-SEARCH_COST);return {ok:true,wrong:true,text:`Nic. Žádné stopy, jen mech. Přečti si vzkaz ještě jednou: ${SITES[m.steps[m.got]].clue}`};}
   if(m.got===m.steps.length-1)return finish(s,m.found);a.got++;a.tried=[];return {ok:true,clue:true,title:`Vzkaz ${a.got+1} z ${m.steps.length}`,text:`Pod kamenem leží další vzkaz:\n\n${SITES[m.steps[a.got]].clue}`};}
  if(op==='run'){const C=CM();if(C.dayLength(s.day,fast)-(+s.d2.clock||0)<m.time)return {ok:false,reason:'Do setmění už to nestihneš. Vyběhni zítra ráno.'};a.run={left:m.time,leg:0};return {ok:true,text:`Čas běží! ${m.time} vteřin.${C.pack.over(s.inv)?' Pozor, batoh tě zpomaluje.':''}`};}
  if(a.run.leg===m.stops.length-1){const left=Math.floor(a.run.left);return finish(s,`Stihl jsi to a zbylo ti ${left} s.`);}
  a.run.leg++;const nx=m.stops[a.run.leg];return {ok:true,text:`Předáno. Teď ${nx==='home'?'zpátky k nástěnce':SITES[nx].to}. Zbývá ${Math.ceil(a.run.left)} s.`};}
 // Běžící čas kurýra. Vrací zprávu, když čas vyprší nebo přijde tma.
 function tick(s,dt){const a=raw(s)?.active;if(!a?.run)return null;a.run.left-=dt;if(a.run.left>0&&isDay(s)&&!s.d2dead)return null;delete a.run;return 'Nestihl jsi to a balíček se vrátil k nástěnce. Do termínu to můžeš zkusit znovu.';}
 // Hnízdo: kolik krys má právě přiběhnout (podle živých krys hnízda).
 function nest(s){const m=active(s);if(m?.kind!=='krysy'||!isDay(s)||s.level||s.d2dead)return null;const p=SITES[m.site].pos;if(Math.hypot(s.x-p[0],s.z-p[2])>NEST_RANGE)return null;
  const alive=(s.d2.rats||[]).filter(r=>r.nest&&r.hp>0&&!r.gone).length;return {pos:p,n:Math.max(0,Math.min(NEST_WAVE,m.need-m.got)-alive)};}
 function ratKilled(s,rat){const m=active(s);if(m?.kind!=='krysy'||!rat?.nest)return null;const a=raw(s).active;a.got++;return a.got>=m.need?finish(s,'Poslední krysa padla. Cesta je zase volná.'):{ok:true,text:`Hnízdo: ${a.got} / ${m.need}.`};}
 // Jednou po s.day++, před Defense.morning (ta pak ještě opotřebí zábrany běžným nájezdem).
 function morning(s){if(!unlocked(s))return null;const had=!!raw(s)?.seed,q=ensure(s),m=active(s),out=[];
  if(m){delete q.active.run;
   if(m.kind==='najezd'&&s.day>m.until){const have=defence(s);if(have>=m.need){const r=finish(s,`Velký nájezd narazil na vaše zábrany (${have} / ${m.need}) a obrátil se.`);if(!DEF().strengthOn(s,s.day-1))DEF().wear(s,2);out.push(r.title+'. '+r.text.replace(/\n+/g,' '));}
    else{mood(s,-MOOD);out.push(fail(s,`Velký nájezd zábrany prorazil (${have} / ${m.need}). Nahoře jsou všichni v pořádku.`).text);}}
   else if(s.day>m.until)out.push(fail(s,`Mise „${m.title}“: termín vypršel.`).text);
   else if(s.day===m.until&&m.kind!=='najezd')out.push(`Mise „${m.title}“: dnes je poslední den.`);}
  if(!had)out.push('O vaší osadě se mluví. U žebříku stojí nástěnka a sousedé na ni věší první prosby o pomoc.');
  else if(!q.active)out.push('Na nástěnce u žebříku visí nové mise.');
  return out.length?{text:out.join(' ')}:null;}
 // ---------- zobrazení ----------
 // Kam vede značka: null = místo má hráč najít sám nebo teď není kam jít.
 function target(s){const m=active(s);if(!m)return null;return {zasoby:m.site,hostina:'home',vyroba:'home',krysy:m.site,kuryr:m.stops&&(m.run?m.stops[m.run.leg]:'home')}[m.kind]||null;}
 const key=id=>id==='home'?'mise:nastenka':'misto:'+id;
 // Vlajka a bedna v lese; u pátrání nic, prozradila by místo.
 function flag(s){const m=active(s),t=target(s);return m&&t&&t!=='home'?{pos:SITES[t].pos,nest:m.kind==='krysy'}:null;}
 function progress(s){const m=active(s);if(!m)return '';
  if(m.kind==='zasoby'||m.kind==='hostina')return `Odevzdáno ${m.got} / ${m.need}. Máš u sebe ${carried(s,m.item)}, v regálech ${stored(s,m.item)}.`;
  if(m.kind==='vyroba')return Object.entries(m.goods).map(([k,n])=>`${stock(s,k)>=n?'✓':'✗'} ${FORMS[k][0]} ${stock(s,k)}/${n}`).join(', ')+' ve skladu.';
  if(m.kind==='patrani')return `Vzkaz ${m.got+1} z ${m.steps.length}: ${SITES[m.steps[m.got]].clue}${m.tried.length?` Tady to nebylo: ${m.tried.map(x=>SITES[x].name.toLowerCase()).join(', ')}.`:''}`;
  if(m.kind==='kuryr')return m.run?`Běžíš! Zbývá ${Math.ceil(m.run.left)} s.`:'Balíček čeká u nástěnky.';
  if(m.kind==='krysy')return `Pobito ${m.got} / ${m.need}. ${SITES[m.site].name}.`;
  return `Obrana ${defence(s)} / ${m.need}.`;}
 const daysLeft=(s,m)=>{const n=m.until-s.day;return m.kind==='najezd'?n<=0?'Přijdou dnes v noci.':'Přijdou zítra v noci.':n<=0?'Termín je dnes.':`Zbývá ${amount('den',n)} po dnešku.`;};
 // Rada: want = suroviny, které teď chybí (cestu k nim doplní campaign.js); null = mise teď nic nechce.
 function next(s){const m=active(s);if(!m||!isDay(s))return null;const head=`Mise „${m.title}“: `,t=target(s);
  if(m.kind==='zasoby'||m.kind==='hostina'){const left=m.need-m.got,have=carried(s,m.item),C=CM(),w=m.item==='jidlo'?.25:C.pack.w[m.item]||0,full=have>0&&w>0&&C.pack.load(s.inv)+w>C.pack.cap+1e-9;
   if(have>=left||full)return {key:key(t),text:head+`odnes ${acc(m.item,Math.min(have,left))} ${t==='home'?'k nástěnce':SITES[t].to} (${m.got}/${m.need}).`};
   return {key:null,want:m.item,need:left,text:head+`potřebuješ ještě ${acc(m.item,left-have)} (u sebe ${have}, v regálech ${stored(s,m.item)}).`};}
  if(m.kind==='vyroba'){const miss=Object.entries(m.goods).filter(([k,n])=>stock(s,k)<n);return miss.length?{key:null,text:head+`řekni Martě o výrobu. Ve skladu chybí ${miss.map(([k,n])=>amount(k,n-stock(s,k))).join(', ')}.`}:{key:key('home'),text:head+'všechno je hotové, předej to u nástěnky.'};}
  if(m.kind==='patrani')return {key:null,text:head+SITES[m.steps[m.got]].clue};
  if(m.kind==='kuryr')return m.run?{key:key(t),text:head+`utíkej ${t==='home'?'zpátky k nástěnce':SITES[t].to}!`}:{key:key('home'),text:head+'balíček si vezmi u nástěnky. Od té chvíle běží čas.'};
  if(m.kind==='krysy')return {key:key(t),text:head+`dojdi ${SITES[t].to} a vyčisti hnízdo (${m.got}/${m.need}).`};
  if(defence(s)>=m.need)return null;
  const D=DEF(),part=D.status(s)?.parts.filter(p=>p.points<p.max).map(p=>p.id),ready=part?.find(id=>D.check(s,id).ok);
  return {key:ready?'defense:'+ready:null,text:head+`obrana ${defence(s)} / ${m.need}. ${ready?(D.status(s).parts.find(p=>p.id===ready).built?'Oprav: ':'Postav: ')+D.PARTS[ready].name.toLowerCase()+'.':part?.length?D.check(s,part[0]).reason:'Zábrany jsou v pořádku, zbytek musí dodat lidé na hlídce (Osada → Práce lidí).'}`};}
 // Když osada nic nepotřebuje: pozvání k nástěnce.
 const invite=s=>unlocked(s)&&isDay(s)&&!raw(s)?.active&&offers(s).length?{key:'mise:nastenka',text:'Základna stojí a na nástěnce u žebříku čekají mise. Vyber si, na co si troufáš.'}:null;
 function status(s){const q=ensure(s);if(!q)return null;const r=rankOf(q.rep),nx=RANKS[r+1]||null,m=active(s);
  return {rep:q.rep,rank:r,name:RANKS[r].name,perks:RANKS.slice(1,r+1).map(x=>x.perk),next:nx?{name:nx.name,at:nx.at,perk:nx.perk}:null,done:q.done,failed:q.failed,streak:q.streak,best:q.best,
   active:m?{...m,progress:progress(s),when:daysLeft(s,m)}:null,offers:offers(s).map(o=>({...o,rewardText:list(o.reward),limit:o.kind==='najezd'?'zítra v noci':`termín ${amount('den',o.days)} po dnešku`}))};}
 const timer=s=>{const r=raw(s)?.active?.run;return r?Math.ceil(r.left):null;};
 const api={FIRST_DAY,HOME,SITES,IDS,KINDS,RANKS,SEARCH_COST,NEST_WAVE,setFast,make,rankOf,slots,unlocked,ensure,migrate,rank,cap,speed,guard,active,offers,accept,abandon,actions,act,tick,nest,ratKilled,morning,target,key,flag,progress,next,invite,status,timer,rewardText:list};
 if(isNode)module.exports=api;else window.Missions=api;
})();
