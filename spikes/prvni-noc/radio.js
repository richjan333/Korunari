'use strict';
// Rádio: poškozený přijímač z lesní kůlny. Čistá pravidla bez scény; stav v s.d2.radio = {stage, heard}.
// stage: 0 nic, 1 nalezené (neseš ho), 2 stojí na dílně. Hraje jen pod proudem (svorka 'radio' ve wires.js), proto volání o pomoc (missions.js) bez elektřiny neslyšíš.
// Zpočátku jen přijímá. Vysílač k němu přidá až příběh po signálním světle (story.js, stage ≥ 1); do té doby o vás ostatní nevědí.
(() => {
 const isNode=typeof module!=='undefined',W=()=>isNode?require('./wires.js'):window.Wires; // líně kvůli kruhové závislosti
 const COST={prkna:2},POS=[-3.3,3.2,-.52],MIN_LEVEL=.5;
 const labels={find:'Prohledat polici v kůlně (rozbité rádio)',build:'Postavit rádio na dílnu (2 prkna)',tune:'Zapnout rádio',listen:'Poslechnout rádio',dead:'Rádio mlčí'};
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:null;
 const twoWay=s=>(obj(s?.d2?.story)?.stage|0)>=1;
 function read(s){const r=obj(s?.d2?.radio),st=twoWay(s)?2:Number.isInteger(r?.stage)?Math.max(0,Math.min(2,r.stage)):0;return {stage:st,heard:st===2&&r?.heard===true};} // kdo už má vysílačku z příběhu, má i přijímač
 function ensure(s){if(!obj(s?.d2))return null;return s.d2.radio=Object.assign(obj(s.d2.radio)||{},read(s));}
 function migrate(s){if(obj(s?.d2)&&(s.d2.radio!==undefined||twoWay(s)))s.d2.radio=read(s);return s;}
 const built=s=>read(s).stage===2,isDay=s=>/day$/.test(s?.stage2||'');
 // Proud se počítá z celé sítě, proto nejvýš dvakrát za herní vteřinu nebo při změně kabelů.
 let memo={key:null,on:false};
 function on(s){if(!built(s)||!s.d2.wheel)return false;const w=s.d2.wires||[];if(!w.some(x=>x.a==='radio'||x.b==='radio'))return false;
  const key=[s.day,s.stage2,Math.floor((s.d2.clock||0)*2),s.d2.rain>0,w.map(x=>x.a+'-'+x.b).join(),Object.values(s.d2.energy?.charge||{}).map(n=>n>0).join()].join('|');
  if(memo.key!==key){let v=false;try{v=(W().state(s).levels.radio?.level||0)>=MIN_LEVEL;}catch(_){/* neúplný save: žádná síť */}memo={key,on:v};}return memo.on;}
 const live=s=>read(s).heard&&on(s);
 function check(s,op){const q=read(s),no=reason=>({ok:false,reason});if(!obj(s?.d2)||s.d2dead||!isDay(s))return no('Tohle počká na den.');
  if(op==='find')return q.stage===0&&s.d2.shed?{ok:true,reason:''}:no('Tady už nic není.');
  if(op==='build')return q.stage!==1?no('Rádio teď nemáš.'):!((s.inv?.prkna||0)>=COST.prkna)?no(`Chybí ti prkna (${s.inv?.prkna||0}/${COST.prkna}).`):{ok:true,reason:''};
  if(op==='tune')return q.stage===2&&!q.heard?on(s)?{ok:true,reason:''}:no(why(s)):no('Rádio už hraje.');
  return no('Tohle neznám.');}
 function apply(s,op){const r=check(s,op);if(!r.ok)return r;const q=ensure(s);
  if(op==='find'){q.stage=1;return {ok:true,text:FOUND};}
  if(op==='build'){s.inv.prkna-=COST.prkna;q.stage=2;return {ok:true,text:'Rádio stojí na dílně. Bez proudu je to ale jen krabice. '+why(s)};}
  q.heard=true;return {ok:true,title:'Nejste sami',text:'Šum. Pak kus písničky, kterou jsi neslyšel roky. A pak hlasy.\n\n„…tady mlýn u dolního toku, slyší nás někdo?“ „Lom, u nás zase krysy.“ „Hájovna, prosíme, kluk se nevrátil.“\n\n'
   +(twoWay(s)?'Celou dobu tu byli. Teď už je slyšíš všechny a můžeš jim odpovědět.':'V lese žijí další lidé. Slyšíš je, ale oni tebe ne. Rádio jen přijímá, takže odpovědět můžeš jediným způsobem: přijít a pomoct.')};}
 const FOUND='V kůlně za plechovkami stojí poškozené rádio. Skříňka je prasklá, ale cívky drží. Na dílně by mohlo hrát, jen potřebuje proud.';
 function why(s){return !s.d2.wheel?'Nejdřív postav u potoka vodní kolo s dynamem.':!(s.d2.wires||[]).some(x=>x.a==='radio'||x.b==='radio')?'Natáhni k němu kabel od kola, solárního panelu, baterie nebo svítící lampy („Upravit kabely a světla“).':'Kabel vede, ale proud nestačí. Přidej zdroj nebo baterii.';}
 // Rada; late = připomenout i rádio, které ve starší hře zůstalo v kůlně (nespěchá); need = kolik prken chybí.
 function next(s,late=false){if(!obj(s?.d2)||!isDay(s))return null;const q=read(s);
  if(q.stage===0)return late&&s.d2.shed&&s.d2.wheel?{key:'radioFind',text:'V lesní kůlně zůstalo na polici rozbité rádio. S elektřinou by mohlo zase hrát. Dojdi pro něj.'}:null;
  if(q.stage===1)return (s.inv?.prkna||0)<COST.prkna?{key:null,need:COST.prkna,text:'Na rádio chybí prkna.'}:{key:'storyRadio',text:'Máš rádio z kůlny. Postav ho na dílnu (2 prkna).'};
  if(!on(s))return (s.inv?.kabel||0)>=3||(s.d2.wires||[]).some(x=>x.a==='radio'||x.b==='radio')?{key:'storyRadio',text:'Rádio mlčí. '+why(s)}:null;
  return q.heard?null:{key:'storyRadio',text:'Rádio má proud. Zapni ho a poslouchej.'};}
 function status(s){const q=read(s);if(!q.stage)return s?.d2?.shed?{title:'Hlasy z rádia',done:false,detail:'V lesní kůlně zůstalo rozbité rádio.'}:null;
  return {title:'Hlasy z rádia',done:q.heard,detail:q.stage===1?'Rádio z kůlny neseš s sebou. Postav ho na dílnu.':on(s)?(q.heard?'Rádio hraje a chytá volání okolních osad.':'Rádio má proud, zapni ho.'):'Rádio nemá proud. '+why(s)};}
 const api={COST,POS,FOUND,labels,twoWay,read,ensure,migrate,built,on,live,check,apply,why,next,status};
 if(isNode)module.exports=api;else window.Radio=api;
})();
