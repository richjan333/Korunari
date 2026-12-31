'use strict';
// Rádio: poškozený přijímač z lesní kůlny. Čistá pravidla bez scény; stav v s.d2.radio = {stage, heard, table}.
// stage: 0 nic, 1 neseš ho, 2 stojí na stole `table` (id kusu nábytku). Jde postavit na kterýkoli stůl a zase vzít; když stůl zmizí, máš rádio zpátky u sebe.
// Hraje jen pod proudem (svorka 'radio' ve wires.js), proto volání o pomoc (missions.js) bez elektřiny neslyšíš.
// Zpočátku jen přijímá. Vysílač k němu přidá až příběh po signálním světle (story.js, stage ≥ 1); do té doby o vás ostatní nevědí.
(() => {
 const isNode=typeof module!=='undefined',W=()=>isNode?require('./wires.js'):window.Wires,WG=()=>isNode?require('./world-game.js'):window.WorldGame,PL=()=>isNode?require('./platforms.js'):window.Platforms,CM=()=>isNode?require('./campaign.js'):window.Campaign; // líně kvůli kruhové závislosti
 const TOP=.77,MIN_LEVEL=.5,DEFAULT_SITE=[-2.4,3.2,-.75];
 const labels={find:'Prohledat polici v kůlně (rozbité rádio)',build:'Postavit rádio na stůl',tune:'Zapnout rádio',listen:'Poslechnout rádio',dead:'Rádio mlčí',take:'Vzít rádio ze stolu'};
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null;
 const twoWay=s=>(obj(s?.d2?.story)?.stage|0)>=1;
 // Stoly na postavených plošinách. Hledání přístupu není zadarmo, proto mezipaměť podle světa a jeho změn.
 const cache=new WeakMap();
 function tables(s){const w=s?.world;if(!w)return [];const hit=cache.get(w);if(hit&&hit.rev===w.rev&&hit.n===w.items?.length)return hit.list;
  const list=PL().all(s).filter(v=>v.state==='built').flatMap(v=>WG().view(s,v.id).filter(q=>q.type==='table').map(q=>({id:q.id,deck:v.id,at:[q.x,v.y+TOP,q.z],site:q.site,heading:Math.round(Math.atan2(q.site[0]-q.x,q.site[2]-q.z)/(Math.PI/2))*Math.PI/2})));
  cache.set(w,{rev:w.rev,n:w.items?.length,list});return list;}
 // Kde rádio stojí; stav bez světa (jen testy obsahu) má pevné místo.
 function place(s){const r=obj(s?.d2?.radio);if((r?.stage|0)!==2)return null;if(!s.world)return {id:null,deck:'workshop',at:[-3.3,3.2+TOP,-.52],site:DEFAULT_SITE,heading:0};return tables(s).find(t=>t.id===r.table)||null;}
 function read(s){const r=obj(s?.d2?.radio),n=Number.isInteger(r?.stage)?Math.max(0,Math.min(2,r.stage)):0,at=n===2?place(s):null,st=at?2:n||twoWay(s)?1:0;return {stage:st,heard:st>0&&r?.heard===true,table:at?at.id:null};} // kdo už má vysílačku z příběhu, má i přijímač
 function ensure(s){if(!obj(s?.d2))return null;return s.d2.radio=Object.assign(obj(s.d2.radio)||{},read(s));}
 function migrate(s){if(obj(s?.d2)&&(s.d2.radio!==undefined||twoWay(s)))s.d2.radio=read(s);return s;}
 // Každý snímek: stůl zmizel → rádio je u tebe a kabel se vrátí; bod pro příběh a rady míří k rádiu, nebo k nejbližšímu stolu.
 function unplug(s){for(const w of (s.d2.wires||[]).filter(x=>x.a==='radio'||x.b==='radio'))W().apply(s,{op:'disconnect',id:w.id});}
 function sync(s){const r=obj(s?.d2?.radio),q=read(s);let back=false;if(r&&(r.stage|0)===2&&q.stage===1){unplug(s);Object.assign(r,q);back=true;}
  const t=place(s)||nearest(s),p=t?.site||DEFAULT_SITE,at=CM().sites.storyRadio;for(let i=0;i<3;i++)at[i]=p[i];return back;}
 const nearest=s=>tables(s).reduce((a,t)=>!a||far(s,t)<far(s,a)?t:a,null),far=(s,t)=>Math.hypot(t.site[0]-(s.x||0),(t.site[1]-(s.y||0))*2,t.site[2]-(s.z||0));
 const built=s=>read(s).stage===2,isDay=s=>/day$/.test(s?.stage2||'');
 // Proud se počítá z celé sítě, proto nejvýš dvakrát za herní vteřinu nebo při změně kabelů.
 let memo={key:null,on:false};
 function on(s){if(!built(s)||!s.d2.wheel)return false;const w=s.d2.wires||[];if(!w.some(x=>x.a==='radio'||x.b==='radio'))return false;
  const key=[s.day,s.stage2,Math.floor((s.d2.clock||0)*2),s.d2.rain>0,w.map(x=>x.a+'-'+x.b).join(),Object.values(s.d2.energy?.charge||{}).map(n=>n>0).join()].join('|');
  if(memo.key!==key){let v=false;try{v=(W().state(s).levels.radio?.level||0)>=MIN_LEVEL;}catch(_){/* neúplný save: žádná síť */}memo={key,on:v};}return memo.on;}
 const live=s=>read(s).heard&&on(s);
 function check(s,op,id){const q=read(s),no=reason=>({ok:false,reason});if(!obj(s?.d2)||s.d2dead||!isDay(s))return no('Tohle počká na den.');
  if(op==='find')return q.stage===0&&s.d2.shed?{ok:true,reason:''}:no('Tady už nic není.');
  if(op==='build')return q.stage!==1?no('Rádio teď nemáš.'):tables(s).some(t=>t.id===id)?{ok:true,reason:''}:no('Rádio patří na stůl.');
  if(op==='take')return q.stage===2?{ok:true,reason:''}:no('Rádio tu nestojí.');
  if(op==='tune')return q.stage===2&&!q.heard?on(s)?{ok:true,reason:''}:no(why(s)):no('Rádio už hraje.');
  return no('Tohle neznám.');}
 function apply(s,op,id){const r=check(s,op,id);if(!r.ok)return r;const q=ensure(s);
  if(op==='find'){q.stage=1;return {ok:true,text:FOUND};}
  if(op==='build'){q.stage=2;q.table=id;return {ok:true,text:'Rádio stojí na stole. Bez proudu je to ale jen krabice. '+why(s)};}
  if(op==='take'){const had=(s.d2.wires||[]).some(x=>x.a==='radio'||x.b==='radio');unplug(s);q.stage=1;q.table=null;return {ok:true,text:'Beru rádio s sebou.'+(had?' Kabel jsem smotal zpátky.':'')+' Postavím ho na jiný stůl.'};}
  q.heard=true;return {ok:true,title:'Nejste sami',text:'Šum. Pak kus písničky, kterou jsi neslyšel roky. A pak hlasy.\n\n„…tady mlýn u dolního toku, slyší nás někdo?“ „Lom, u nás zase krysy.“ „Hájovna, prosíme, kluk se nevrátil.“\n\n'
   +(twoWay(s)?'Celou dobu tu byli. Teď už je slyšíš všechny a můžeš jim odpovědět.':'V lese žijí další lidé. Slyšíš je, ale oni tebe ne. Rádio jen přijímá, takže odpovědět můžeš jediným způsobem: přijít a pomoct.')};}
 const FOUND='V kůlně za plechovkami stojí poškozené rádio. Skříňka je prasklá, ale cívky drží. Kdyby mělo pevný stůl a proud, mohlo by hrát.';
 function why(s){return !s.d2.wheel?'Nejdřív postav u potoka vodní kolo s dynamem.':!(s.d2.wires||[]).some(x=>x.a==='radio'||x.b==='radio')?'Natáhni k němu kabel od kola, solárního panelu, baterie nebo svítící lampy („Upravit kabely a světla“).':'Kabel vede, ale proud nestačí. Přidej zdroj nebo baterii.';}
 // Rada; late = připomenout i rádio, které ve starší hře zůstalo v kůlně (nespěchá).
 function next(s,late=false){if(!obj(s?.d2)||!isDay(s))return null;const q=read(s);
  if(q.stage===0)return late&&s.d2.shed&&s.d2.wheel?{key:'radioFind',text:'V lesní kůlně zůstalo na polici rozbité rádio. S elektřinou by mohlo zase hrát. Dojdi pro něj.'}:null;
  if(q.stage===1)return tables(s).length?{key:'storyRadio',text:'Neseš rádio. Postav ho na stůl.'}:!late?null:{key:null,text:(s.world?.stock?.table||0)>0?'Rádio patří na stůl. Jeden máš ve skladu, v návrháři ho postav na plošinu.':'Rádio patří na stůl. Nech ho vyrobit (3 prkna) a postav ho na plošinu.'};
  if(!on(s))return (s.inv?.kabel||0)>=3||(s.d2.wires||[]).some(x=>x.a==='radio'||x.b==='radio')?{key:'storyRadio',text:'Rádio mlčí. '+why(s)}:null;
  return q.heard?null:{key:'storyRadio',text:'Rádio má proud. Zapni ho a poslouchej.'};}
 function status(s){const q=read(s);if(!q.stage)return s?.d2?.shed?{title:'Hlasy z rádia',done:false,detail:'V lesní kůlně zůstalo rozbité rádio.'}:null;
  return {title:'Hlasy z rádia',done:q.heard,detail:q.stage===1?'Rádio neseš s sebou. Postav ho na kterýkoli stůl.':on(s)?(q.heard?'Rádio hraje a chytá volání okolních osad.':'Rádio má proud, zapni ho.'):'Rádio nemá proud. '+why(s)};}
 const api={TOP,tables,place,sync,FOUND,labels,twoWay,read,ensure,migrate,built,on,live,check,apply,why,next,status};
 if(isNode)module.exports=api;else window.Radio=api;
})();
