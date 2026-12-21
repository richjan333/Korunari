'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),E=require('./energy.js');
const n=(id,kind,power)=>({id,kind,power});
test('Prázdná síť je prázdná a izolovaný spotřebič nemá elektřinu',()=>{a.deepEqual(E.summarize([],[]),[]);a.deepEqual(E.summarize([n('lampa','load',2)],[]),[{ids:['lampa'],production:0,demand:2,deficit:2}]);});
test('Spojení i odpojení rozdělí nebo sloučí ostrovy; zdroje se nesdílí přes chybějící drát',()=>{const ns=[n('voda','source',3),n('lampa','load',2),n('slunce','source',5),n('dilna','load',6)];const separate=E.summarize(ns,[{a:'voda',b:'lampa'},{a:'slunce',b:'dilna'}]);a.deepEqual(separate,[{ids:['dilna','slunce'],production:5,demand:6,deficit:1},{ids:['lampa','voda'],production:3,demand:2,deficit:0}]);const together=E.summarize(ns,[{a:'voda',b:'lampa'},{a:'slunce',b:'dilna'},{a:'lampa',b:'dilna'}]);a.deepEqual(together,[{ids:['dilna','lampa','slunce','voda'],production:8,demand:8,deficit:0}]);});
test('Cykly a duplicitní dráty neduplikují energii; výsledek je deterministický',()=>{const ns=[n('b','load',1),n('a','source',2),n('c','load',3)],es=[{a:'a',b:'b'},{a:'b',b:'c'},{a:'c',b:'a'},{a:'b',b:'a'}];a.deepEqual(E.summarize(ns,es),E.summarize([...ns].reverse(),[...es].reverse()));a.deepEqual(E.summarize(ns,es),[{ids:['a','b','c'],production:2,demand:4,deficit:2}]);});
test('Neplatné uzly, hodnoty a dráty se odmítnou',()=>{for(const ns of [[n('','source',1)],[n('a','bad',1)],[n('a','load',-1)],[n('a','source',Infinity)],[n('a','source',2),n('a','load',1)]])a.throws(()=>E.summarize(ns,[]));for(const es of [[null],[{a:'a',b:'missing'}],[{a:'a',b:'a'}]])a.throws(()=>E.summarize([n('a','source',1)],es));});
test('levels: spotřebič dostane podíl výroby svého ostrova (poměrné dělení), izolovaný a odpojený nic, žádné sdílení mezi ostrovy',()=>{
 const ns=[n('voda','source',3),n('l1','load',1),n('l2','load',1),n('l3','load',2),n('sam','load',1),n('cizi','source',9)];
 const L=E.levels(ns,[{a:'voda',b:'l1'},{a:'l1',b:'l2'},{a:'l2',b:'l3'}]);
 a.equal(L.l1.level,.75);a.equal(L.l2.level,.75);a.equal(L.l3.level,.75);a.equal(L.voda.level,1);
 a.equal(L.sam.level,0,'izolovaná lampa nemá nic');a.notEqual(L.sam.island,L.l1.island);a.equal(L.cizi.level,1,'cizí zdroj bez spotřeby');
 const few=E.levels([n('v','source',3),n('a','load',1),n('b','load',1)],[{a:'v',b:'a'},{a:'a',b:'b'}]);a.equal(few.a.level,1);a.equal(few.b.level,1);
 const cut=E.levels([n('v','source',3),n('a','load',1),n('b','load',1)],[{a:'v',b:'a'}]);a.equal(cut.a.level,1);a.equal(cut.b.level,0,'za přerušením tma');
});
test('levels: nulový odběr, neplatná data a stabilní výsledek při jiném pořadí',()=>{
 a.deepEqual(E.levels([],[]),{});
 const ns=[n('v','source',2),n('x','load',0)];a.equal(E.levels(ns,[{a:'v',b:'x'}]).x.level,1);
 a.throws(()=>E.levels([n('a','load',1)],[{a:'a',b:'q'}]));
 const ns2=[n('v','source',1),n('a','load',2),n('b','load',2)],es=[{a:'v',b:'a'},{a:'a',b:'b'}];a.deepEqual(E.levels(ns2,es),E.levels([...ns2].reverse(),[...es].reverse()));
});
// ---------- step: baterie (kapacita, nabíjení přebytkem, vybíjení při deficitu, bez vytváření energie) ----------
const stepT=require('node:test');const sa=require('node:assert/strict');const En=require('./energy.js');
const N=(id,kind,power,x={})=>({id,kind,power,...x});
stepT.test('step: přebytek nabíjí baterii, deficit ji vybíjí, žádná energie z ničeho a nikdy pod 0 ani nad kapacitu',()=>{
 const nodes=[N('s','source',3),N('l','load',1),N('b','battery',0,{capacity:10,charge:0,maxRate:2})],edges=[{a:'s',b:'l'},{a:'l',b:'b'}];
 let r=En.step(nodes,edges,1);sa.equal(r.batteries.b.charge,2,'přebytek 2 W, limit nabíjení 2');sa.equal(r.levels.l.level,1);sa.equal(r.islands[0].state,'charging');
 nodes[2].charge=9.5;r=En.step(nodes,edges,1);sa.equal(r.batteries.b.charge,10,'strop kapacity');sa.equal(r.islands[0].state,'full');
 const dark=[N('s','source',0),N('l','load',1),N('b','battery',0,{capacity:10,charge:0.4,maxRate:2})];r=En.step(dark,edges,1);
 sa.equal(r.batteries.b.charge,0,'nevybije pod 0');sa.ok(Math.abs(r.levels.l.level-.4)<1e-9,'dodá jen co má (0,4 z 1)');sa.equal(r.islands[0].state,'discharging');
 r=En.step(dark.map(n=>n.id==='b'?{...n,charge:0}:n),edges,1);sa.equal(r.levels.l.level,0);sa.equal(r.islands[0].state,'empty');
 const full=[N('s','source',0),N('l','load',1),N('b','battery',0,{capacity:10,charge:10,maxRate:.5})];r=En.step(full,edges,2);sa.equal(r.levels.l.level,.5,'limit výkonu baterie');sa.equal(r.batteries.b.charge,9);
});
stepT.test('step: celková energie se zachová, dt=0 nic nemění, baterie bez zdroje a spotřeby stojí, ostrovy se nesdílejí, více zdrojů a baterií',()=>{
 const nodes=[N('s1','source',2),N('s2','source',1),N('l','load',1),N('b1','battery',0,{capacity:10,charge:1,maxRate:5}),N('b2','battery',0,{capacity:10,charge:1,maxRate:5}),
  N('x','source',9),N('lx','load',0.5),N('bx','battery',0,{capacity:10,charge:5,maxRate:5}),N('iso','battery',0,{capacity:10,charge:3,maxRate:5})];
 const edges=[{a:'s1',b:'l'},{a:'s2',b:'l'},{a:'l',b:'b1'},{a:'l',b:'b2'},{a:'x',b:'lx'},{a:'lx',b:'bx'}];
 const r=En.step(nodes,edges,1);const in1=r.batteries.b1.charge+r.batteries.b2.charge;sa.ok(Math.abs(in1-(2+2))<1e-9,'přebytek 2 se rozdělí rovným dílem: 1+1+2');
 sa.equal(r.batteries.iso.charge,3,'osamělá baterie beze změny');sa.equal(r.batteries.bx.charge,10,'strop kapacity i limit nabíjení');
 const z=En.step(nodes,edges,0);for(const k of ['b1','b2','bx','iso'])sa.equal(z.batteries[k].charge,nodes.find(n=>n.id===k).charge);
 sa.throws(()=>En.step([N('b','battery',0,{capacity:-1,charge:0,maxRate:1})],[],1));sa.throws(()=>En.step([N('b','battery',0,{capacity:5,charge:9,maxRate:1})],[],1),/nabit/i);
 sa.throws(()=>En.step(nodes,edges,-1));
});
stepT.test('step: bez baterie a deficit → poměrné dělení jako levels; důvod stavu (no-source, deficit, ok)',()=>{
 const edges=[{a:'s',b:'l1'},{a:'s',b:'l2'}];let r=En.step([N('s','source',1),N('l1','load',1),N('l2','load',1)],edges,1);sa.equal(r.levels.l1.level,.5);sa.equal(r.islands[0].state,'deficit');
 r=En.step([N('s','source',0),N('l1','load',1),N('l2','load',1)],edges,1);sa.equal(r.islands[0].state,'no-source');sa.equal(r.levels.l1.level,0);
 r=En.step([N('s','source',5),N('l1','load',1),N('l2','load',1)],edges,1);sa.equal(r.islands[0].state,'ok');sa.equal(r.islands[0].production,5);sa.equal(r.islands[0].demand,2);
 const lv=En.levels([N('s','source',1),N('l1','load',1),N('l2','load',1)],edges);sa.equal(lv.l1.level,.5);
});
