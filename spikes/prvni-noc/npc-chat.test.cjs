// Pravidla NPC bublin: jen existující postavy, jen když jsou blízko a hráč je vidí; nic nezamyká; cooldown, bez opakování, bez uvíznutí.
// node --test spikes/prvni-noc/npc-chat.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const N=require('./npc-chat.js');
const act=(id,name,x,extra={})=>({id,name,x,y:4.5,z:-3,level:2,pose:'idle',moving:false,...extra});
const ctx=(extra={})=>({day:true,night:false,late:false,rainSoon:false,martaWorking:false,members:1,dead:false,dialog:false,editor:false,paused:false,player:{x:-4,y:4.5,z:-3,level:2},...extra});
const run=(st,actors,c,secs,dt=.25)=>{const seen=[];for(let t=0;t<secs;t+=dt){const b=N.step(st,actors,c,dt);if(b.length)seen.push({t,...b[0]});}return seen;};
const M=()=>act('marta','Marta',-4.4),J=()=>act('jirka','Jirka',-3.4);

test('Dvojice blízko sebe a hráč je vidí: po počátečním odstupu se objeví české repliky obou, s jejich jmény',()=>{
 const st=N.fresh(),seen=run(st,[M(),J()],ctx(),40);a.ok(seen.length>0);
 a.equal(run(N.fresh(),[M(),J()],ctx(),10).length,0,'během startovního odstupu nemluví');
 const names=new Set(seen.map(b=>b.name));a.deepEqual([...names].sort(),['Jirka','Marta']);a.ok(seen.every(b=>/[a-zA-Zěščřžýáíé]/.test(b.text)&&!/\{[ab]\}/.test(b.text)));
 a.ok(seen.every(b=>b.pos.length===3&&['marta','jirka'].includes(b.id)),'jen existující postavy');
});
test('Nevymýšlí postavy ani nemluví samo se sebou: sám aktér, daleko, jiné patro, spící, v práci',()=>{
 for(const [as,why] of [[[M()],'sám'],[[M(),act('jirka','Jirka',9)],'daleko'],[[M(),act('jirka','Jirka',-3.4,{level:0})],'jiné patro'],[[M(),J()].map((x,i)=>i?{...x,pose:'sleep'}:x),'spí'],[[M(),{...J(),busy:true}],'práce'],[[M(),{...J(),moving:true}],'jde'],[[M(),{...J(),climbing:1}],'leze']])
  a.equal(run(N.fresh(),as,ctx(),120).length,0,why);
});
test('Hráč je daleko/jiné patro (nevidí): konverzace se nespotřebuje ani nepředstírá mimo scénu',()=>{
 const st=N.fresh();a.equal(run(st,[M(),J()],ctx({player:{x:60,y:0,z:60,level:0}}),120).length,0);a.equal(st.cur,null);a.equal(st.cool,0,'odstup doběhl, ale nic se neodehrálo');
 a.ok(run(st,[M(),J()],ctx(),12).length>0,'jakmile hráč přijde, může se mluvit');
});
test('Noc, smrt, dialog, editor, pauza: nezačne; běžící se okamžitě skryje',()=>{
 for(const k of ['night','dead','dialog','editor','paused'])a.equal(run(N.fresh(),[M(),J()],ctx({[k]:true}),120).length,0,k);
 const st=N.fresh(),as=[M(),J()];run(st,as,ctx(),25);a.ok(st.cur,'běží');a.deepEqual(N.step(st,as,ctx({dialog:true}),.25),[]);a.equal(st.cur,null,'dialog hráče ji okamžitě ukončí');
 a.ok(st.cool>0,'dohrála se s odstupem, žádné okamžité opakování');
});
test('Postava usne/odejde/začne pracovat: konec bez zablokování; nikdo není uvíznutý (modul nic nezamyká)',()=>{
 for(const mut of [x=>{x.pose='sleep'},x=>{x.busy=true},x=>{x.x=30},x=>{x.climbing=1}]){const st=N.fresh(),as=[M(),J()];run(st,as,ctx(),25);a.ok(st.cur);mut(as[1]);N.step(st,as,ctx(),.25);a.equal(st.cur,null);}
 const as=[M(),J()],snap=JSON.stringify(as);run(N.fresh(),as,ctx(),200);a.equal(JSON.stringify(as),snap,'aktéři se nemění (žádný zásah do polohy, pózy ani práce)');
});
test('Cooldown a opakování: odstup mezi rozhovory, tytéž repliky se hned neopakují',()=>{
 const st=N.fresh(),as=[M(),J()],seen=run(st,as,ctx(),1200),topics=[];let prev=null;
 const starts=seen.filter((b,i)=>b.index===0&&!(i&&seen[i-1].index===0&&seen[i-1].text===b.text));for(const b of starts)topics.push(b.text);
 a.ok(topics.length>=4,'v dlouhém čase proběhne víc rozhovorů ('+topics.length+')');
 a.ok(topics.length<=1200/(N.CFG.globalCool+8)+1,'ale ne souvisle');
 for(let i=1;i<topics.length;i++)a.notEqual(topics[i],topics[i-1],'dva stejné za sebou');
 const first=seen[0].t;const gaps=[];let last=null;for(const b of starts){if(last!=null)gaps.push(b.t-last);last=b.t;}a.ok(gaps.length&&gaps.every(g=>g>=N.CFG.globalCool),'odstup ≥ '+N.CFG.globalCool+' s');void first;void prev;
});
test('Bubliny dvojice se střídají, nejvýš jedna najednou, každá viditelná aspoň 4 s',()=>{
 const st=N.fresh(),as=[M(),J()],seen=run(st,as,ctx(),60,.1);const by=new Map();for(const b of seen)by.set(b.index+':'+b.text,(by.get(b.index+':'+b.text)||0)+.1);
 a.ok([...by.values()].every(v=>v>=N.CFG.lineTime-.3),'čitelná doba');
 const spk=seen.filter((b,i)=>i===0||b.text!==seen[i-1].text).map(b=>b.id);for(let i=1;i<Math.min(spk.length,3);i++)a.notEqual(spk[i],spk[i-1]);
});
test('Texty: čeština, žádné vymyšlené jméno, obsahují jen {a}/{b}, bez minulého času 1. osoby (mužský/ženský rod)',()=>{
 for(const l of N.LINES.cs)for(const [who,txt] of l.t){a.ok(who===0||who===1);a.match(txt,/^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/);a.doesNotMatch(txt.replace(/\{[ab]\}/g,''),/[{}]/);a.doesNotMatch(txt,/\b(jsem|byl|byla|dělal|dělala) /i);}
 a.ok(N.LINES.cs.length>=8);
});
test('Oslovení je v 5. pádě pro všechny existující postavy (Marto, Jirko, doktore…), ne ve jmenovníku',()=>{
 const K=require('./community.js');for(const id of ['marta',...K.CANDIDATES.map(c=>c.id)])a.ok(N.VOC.cs[id],id);
 const st=N.fresh(),as=[act('marta','Marta',-4.4),act('jirka','Jirka',-3.4)];const seen=run(st,as,ctx(),1500).map(b=>b.text);a.ok(seen.some(x=>/Marto|Jirko/.test(x)));a.ok(seen.every(x=>!/, (Marta|Jirka)[?.!,]/.test(x)),'žádné „…, Marta?“');
});
test('Neplatná vstupní data (NaN, undefined) nic neshodí',()=>{
 const st=N.fresh();a.deepEqual(N.step(st,[{id:'x',name:'X',x:NaN,z:0},null,undefined].filter(Boolean),ctx(),NaN),[]);a.deepEqual(N.step(null,[],ctx(),1),[]);a.deepEqual(N.step(st,undefined,ctx(),.2),[]);
});
