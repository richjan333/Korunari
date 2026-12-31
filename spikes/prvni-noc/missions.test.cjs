'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('./missions.js'),C=require('./campaign.js'),D=require('./defense.js'),T=require('./trader.js'),P=require('./platforms.js'),WG=require('./world-game.js');
const state=(day=10,extra={})=>({day,stage2:`d${day}day`,time:12,x:0,y:0,z:0,level:0,sytost:90,zdravi:100,world:{...P.fresh(),items:[{id:'stul',type:'table',pl:'pl1',col:0,row:3,rot:0}]},inv:{klady:0,prkna:0,konzervy:0,brambory:0,voda:0,osivo:0,hrebiky:0,srot:0},
 d2:{...C.fresh(),wheel:true,radio:{stage:2,heard:true,table:'stul'},wires:[{id:'w1',a:'wheel',b:'radio',len:13,cost:13}],clock:0,cover:true,beds:true,shelf1:true,store:{},rats:[],ratSeq:3,ratsKilled:2,marta:{here:true,level:1},community:{members:[],foodMood:{}},...extra}});
const go=(s,id)=>{const p=id==='home'?M.HOME:M.SITES[id].pos;[s.x,,s.z]=p;};
// Stav s přijatou misí daného druhu a obtížnosti: hledá se přes semínka, ne podstrčením zadání.
function withKind(kind,stars,ok=()=>true,rank=0){for(let seed=1;seed<5000;seed++)for(let idx=0;idx<M.slots(rank,2);idx++){const m=M.make(seed,10,rank,idx,2);if(m.kind===kind&&m.stars===stars&&ok(m)){const s=state(10,{story:{stage:1}});s.d2.missions={seed,rep:M.RANKS[rank].at};M.migrate(s);const r=M.accept(s,idx);assert.equal(r.ok,true,r.reason);return {s,m};}}throw Error('nenašel jsem '+kind);}

test('volání jsou slyšet jen z puštěného rádia pod proudem; rozdělaná mise běží i bez něj',()=>{
 assert.equal(M.unlocked(state(9,{radio:{stage:2,heard:false}})),false);assert.equal(M.unlocked(state(9,{radio:undefined})),false);assert.equal(M.status(state(4)),null);
 const s=state();assert.equal(M.offers(s).length,3);M.accept(s,0);s.d2.wires=[];assert.ok(M.active(s));M.abandon(s);s.day=11;s.stage2='d11day';assert.match(M.morning(s).text,/nemá proud/);assert.equal(M.offers(s).length,0);assert.equal(M.invite(s),null);
 s.d2.wires=[{id:'w1',a:'wheel',b:'radio',len:13,cost:13}];if(M.active(s))M.abandon(s);assert.equal(M.offers(s).length,3);assert.doesNotThrow(()=>{M.unlocked(null);M.unlocked({});M.migrate({});M.migrate(null);});
});
test('nabídka: tři různé mise, s vysílačem i těžká, načtení ji nepřelosuje, další den je jiná',()=>{
 assert.deepEqual(M.offers(state()).map(x=>x.stars),[1,1,2]);const s=state(10,{story:{stage:1}}),o=M.offers(s);assert.equal(o.length,4);assert.deepEqual(o.map(x=>x.stars),[1,2,3,2]);assert.equal(new Set(o.map(x=>x.kind)).size,4);
 const l=JSON.parse(JSON.stringify(s));M.migrate(l);l.time=999;assert.deepEqual(M.offers(l),o);
 s.day=11;s.stage2='d11day';assert.notDeepEqual(M.offers(s),o);
});
test('generátor: každé zadání je platné, splnitelné a bez smyčky s obchodníkem',()=>{
 const gives=new Set(T.OFFERS.map(o=>o.give)),kinds=new Set(),texts=new Set();
 for(let seed=1;seed<60;seed++)for(let day=6;day<40;day++)for(const rank of [0,2,4])for(const two of [true,false,2])for(let i=0;i<M.slots(rank,two);i++){const m=M.make(seed,day,rank,i,two);if(two!==true)assert.ok(M.COMS.find(c=>c.id===m.com).asks.includes(m.item&&m.item!=='jidlo'?m.item:m.kind),m.text);kinds.add(m.kind);texts.add(m.text);
  assert.ok(!/undefined|NaN|null/.test(m.title+m.text+JSON.stringify(m.reward)),m.text);assert.ok(m.days>=1&&m.rep>0);
  for(const [k,n] of Object.entries(m.reward)){assert.ok(Number.isInteger(n)&&n>0);assert.ok(!gives.has(k));assert.notEqual(k,m.item);}
  if(m.steps){assert.equal(new Set(m.steps).size,m.stars+1);assert.ok(m.steps.every(x=>M.SITES[x]));}
  if(m.kind==='najezd')assert.ok(m.need<=D.MAX);
  if(m.goods)assert.ok(Object.keys(m.goods).every(k=>C.catalog[k]));
  if(m.site&&m.site!=='home')assert.ok(M.SITES[m.site]);}
 assert.equal(kinds.size,M.KINDS.length);assert.ok(texts.size>1000);
});
test('místa leží v pochozím světě',()=>{for(const x of Object.values(M.SITES)){assert.ok(x.pos[0]>=C.WORLD[0]&&x.pos[0]<=C.WORLD[2]&&x.pos[2]>=C.WORLD[1]&&x.pos[2]<=C.WORLD[3]);}});
test('jen jedna mise najednou, stejná se nevrátí, vzdání ukončí řadu',()=>{
 const s=state(),[a,b]=M.offers(s);assert.equal(M.accept(s,a.idx).ok,true);assert.equal(M.accept(s,b.idx).ok,false);assert.equal(M.offers(s).length,2);
 s.d2.missions.streak=2;assert.equal(M.abandon(s).done,false);assert.equal(s.d2.missions.streak,0);assert.equal(M.accept(s,a.idx).ok,false);assert.equal(M.accept(s,b.idx).ok,true);
 assert.equal(M.accept(s,9).ok,false);const n=state();n.stage2='d10night';assert.equal(M.accept(n,0).ok,false);
});
test('zásoby: po částech, jen na místě, odměna jednou',()=>{
 const {s,m}=withKind('zasoby',1,m=>m.item==='klady');s.inv.klady=m.need-1;assert.equal(M.actions(s).length,0);go(s,m.site);
 let r=M.act(s,'give');assert.equal(r.ok,true);assert.equal(r.done,undefined);assert.equal(s.inv.klady,0);assert.equal(M.active(s).got,m.need-1);
 s.inv.klady=5;r=M.act(s,'give');assert.equal(r.done,true);assert.equal(s.inv.klady,4);assert.equal(s.d2.missions.active,null);assert.equal(s.d2.missions.rep,1);
 const inv=JSON.stringify([s.inv,s.d2.store]);assert.equal(M.act(s,'give').ok,false);assert.equal(JSON.stringify([s.inv,s.d2.store]),inv);
});
test('hostina bere jen hotové jídlo',()=>{const {s,m}=withKind('hostina',1);go(s,'home');s.inv.brambory=9;assert.equal(M.actions(s).length,0);Object.assign(s.inv,{pecene:1,korinky:1,maso:5});assert.equal(M.act(s,'give').done,true);assert.equal(s.inv.pecene+s.inv.korinky+s.inv.maso,7-m.need);assert.equal(s.inv.brambory,9);});
test('výroba bere kusy ze skladu',()=>{const {s,m}=withKind('vyroba',2);go(s,'home');assert.equal(M.act(s,'goods').ok,false);for(const [k,n] of Object.entries(m.goods))s.world.stock[k]=n+1;assert.equal(M.act(s,'goods').done,true);for(const k of Object.keys(m.goods))assert.equal(s.world.stock[k],1);});
test('pátrání: špatné místo stojí jídlo, vzkazy vedou k cíli a značka nic neprozradí',()=>{
 const {s,m}=withKind('patrani',2);assert.equal(M.target(s),null);assert.equal(M.flag(s),null);assert.equal(M.next(s).key,null);
 const wrong=M.IDS.find(x=>!m.steps.includes(x)&&!M.IDS.some(y=>y!==x&&Math.hypot(M.SITES[x].pos[0]-M.SITES[y].pos[0],M.SITES[x].pos[2]-M.SITES[y].pos[2])<4));go(s,wrong);let r=M.act(s,'search');assert.equal(r.wrong,true);assert.equal(s.sytost,87);assert.equal(M.act(s,'search').ok,false);
 m.steps.forEach((id,i)=>{go(s,id);r=M.act(s,'search',id);assert.equal(r.done===true,i===m.steps.length-1);});
});
test('kurýr: čas běží jen po vyzvednutí, vypršení jde opakovat, stihnutí platí',()=>{
 const {s,m}=withKind('kuryr',3);assert.equal(M.tick(s,99),null);go(s,'home');assert.equal(M.act(s,'run').ok,true);assert.equal(M.timer(s),m.time);
 assert.match(M.tick(s,m.time+1),/Nestihl/);assert.ok(M.active(s));assert.equal(M.timer(s),null);
 assert.equal(M.act(s,'run').ok,true);for(let i=0;i<m.stops.length;i++){go(s,m.stops[i]);const r=M.act(s,'leg');assert.equal(r.done===true,i===2);}
 const late=withKind('kuryr',1).s;go(late,'home');late.d2.clock=C.dayLength(10,false)-3;assert.equal(M.act(late,'run').ok,false);
});
test('hnízdo: vlny nejvýš po třech, počítají se jen jeho krysy',()=>{
 const {s,m}=withKind('krysy',1);assert.equal(M.nest(s),null);go(s,m.site);assert.equal(M.nest(s).n,3);s.d2.rats=[{nest:true,hp:2},{nest:true,hp:2},{hp:2}];assert.equal(M.nest(s).n,1);
 assert.equal(M.ratKilled(s,{hp:0}),null);s.d2.rats=[];let r;for(let i=0;i<m.need;i++){assert.ok(M.nest(s).n>0);r=M.ratKilled(s,{nest:true});}assert.equal(r.done,true);assert.equal(M.nest(s),null);
});
test('velký nájezd se rozhodne až po druhé noci podle obrany',()=>{
 for(const strong of [true,false]){const {s,m}=withKind('najezd',1);D.ensure(s);if(strong)Object.assign(s.d2.defense.parts,{stakes:3,alarm:2,barrier:3});
  s.day=11;s.stage2='d11day';let t=M.morning(s);assert.ok(M.active(s));s.day=12;s.stage2='d12day';t=M.morning(s);assert.equal(M.active(s),null);assert.match(t.text,strong?/splněna/:/prorazil/);assert.equal(s.d2.missions.done,strong?1:0);assert.ok(m.need>=5);}
});
test('termín: poslední den se připomene, po něm mise propadne',()=>{
 const {s,m}=withKind('zasoby',1);s.day=10+m.days;s.stage2=`d${s.day}day`;assert.match(M.morning(s).text,/poslední den/);assert.ok(M.active(s));s.day++;s.stage2=`d${s.day}day`;assert.match(M.morning(s).text,/vypršel/);assert.equal(M.active(s),null);
});
test('pověst: stupně dávají výhody, neúspěch stupeň nevezme, každá třetí v řadě má bod navíc',()=>{
 const s=state();M.ensure(s);assert.deepEqual([M.cap(s),M.speed(s),M.guard(s)],[3,1,0]);s.d2.missions.rep=40;assert.equal(M.cap(s),5);assert.ok(M.speed(s)>1);assert.equal(D.points(s),1);
 s.day=11;s.stage2='d11day';assert.equal(M.offers(s).length,4);const o=M.offers(s)[0];M.accept(s,o.idx);M.abandon(s);assert.equal(s.d2.missions.rep,40);
 const {s:q,m}=withKind('vyroba',1);Object.assign(q.d2.missions,{rep:4,streak:2});go(q,'home');for(const [k,n] of Object.entries(m.goods))q.world.stock[k]=n;const r=M.act(q,'goods');assert.equal(q.d2.missions.rep,6);assert.equal(r.rankUp.name,'Dobří sousedé');
});
test('poškozený save se vyčistí, platný postup zůstane',()=>{
 for(const bad of [null,5,'x',[],{},{seed:-1},{seed:5,rep:'a',board:[],active:{day:3,rank:0,idx:0}},{seed:5,active:{day:10,rank:9,idx:0}},{seed:5,active:{day:10,rank:0,idx:3}},{seed:5,active:{day:99,rank:0,idx:0}}]){const s=state();s.d2.missions=bad;M.migrate(s);assert.equal(s.d2.missions.active,null);assert.equal(s.d2.missions.rep,0);assert.equal(M.offers(s).length,3);}
 const {s,m}=withKind('zasoby',2,m=>m.item==='prkna');s.inv.prkna=5;go(s,m.site);M.act(s,'give');const l=JSON.parse(JSON.stringify(s));M.migrate(l);assert.deepEqual(M.active(l),M.active(s));l.d2.missions.active.got=9999;M.migrate(l);assert.ok(M.active(l).got<=m.need);
});
test('rada: přijatá mise vede hráče, volná osada je pozvaná k nástěnce',()=>{
 const {s,m}=withKind('zasoby',1,m=>m.item==='klady');Object.assign(s.d2,{stones:true,firePit:true,fuel:1,tarp:true,deck2:true,shed:true});s.inv.klady=m.need;const n=C.next(s);assert.equal(n.key,M.key(m.site));assert.match(n.text,/Mise/);
 s.inv.klady=0;s.d2.piles=[6,6,6];assert.equal(C.next(s).key,'wood');
 assert.equal(M.invite(state()).key,'storyRadio');assert.equal(M.invite(s),null);
});
test('jeden průchod kampaní: ráno se mise ohlásí a stav přežije noc',()=>{
 const s=state(9);s.d2.piles=[0,0];s.stage2='d9rest';s.d2.rest=0;C.tick(s,3,false);assert.equal(s.day,10);assert.match(s.d2.community.morningMsg.join(' '),/Rádio zachytilo/);assert.equal(M.offers(s).length,3);
});
test('mise ze starší verze (nástěnka) zůstane po načtení stejná',()=>{
 const s=state();s.d2.missions={seed:77,rep:6,board:{day:10,rank:1,taken:[2]},active:{day:10,rank:1,idx:2,got:0}};const old=M.make(77,10,1,2);M.migrate(s);const m=M.active(s);assert.equal(m.title,old.title);assert.equal(m.stars,3);assert.equal(s.d2.missions.rep,6);
});
test('komunity: pomoc se počítá, třetí pomoc z nich udělá přátele a každý čtvrtý den přijde dar',()=>{
 const {s,m}=withKind('vyroba',1);s.d2.missions.friends={[m.com]:2};go(s,'home');for(const [k,n] of Object.entries(m.goods))s.world.stock[k]=n;const r=M.act(s,'goods');assert.match(r.text,/přátelé/);assert.equal(M.status(s).friends.find(f=>f.id===m.com).n,3);
 let gifts=0;for(let d=11;d<19;d++){s.day=d;s.stage2=`d${d}day`;if(/posílá dar/.test(M.morning(s).text))gifts++;}assert.equal(gifts,2);
});
