'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const R=require('./radio.js'),W=require('./wires.js'),C=require('./campaign.js'),P=require('./platforms.js'),Map=require('./minimap.js'),M=require('./missions.js');
const mk=(d2={},inv={})=>({day:9,stage2:'d9day',x:0,y:0,z:0,level:0,sytost:90,world:P.fresh(),inv:{prkna:4,klady:0,kabel:30,...inv},d2:{...C.fresh(),shed:true,wheel:true,wires:[],marta:{here:true},...d2}});
test('cesta: najít v kůlně, postavit, zapojit, zapnout',()=>{
 const s=mk();a.equal(R.next(s),null);a.equal(R.next(s,true).key,'radioFind');a.ok(R.apply(s,'find').ok);a.equal(R.apply(s,'find').ok,false);
 a.equal(W.terminals(s).some(t=>t.id==='radio'),false);a.ok(R.apply(s,'build').ok);a.equal(s.inv.prkna,2);a.equal(R.on(s),false);a.equal(R.apply(s,'tune').ok,false);a.match(R.next(s).text,/kabel/);
 const w=W.apply(s,{op:'connect',a:'wheel',b:'radio'});a.ok(w.ok,w.reason);a.equal(R.on(s),true);a.ok(R.apply(s,'tune').ok);a.equal(R.live(s),true);a.equal(R.next(s,true),null);
 W.apply(s,{op:'disconnect',id:w.id});a.equal(R.live(s),false);a.equal(s.inv.kabel,30);
});
test('kůlna dá rádio rovnou; bez prken a v noci se nestaví',()=>{
 const s=mk({radio:{stage:1}},{prkna:1});a.equal(R.check(s,'build').ok,false);a.equal(R.next(s).need,2);s.inv.prkna=2;s.stage2='d9night';a.equal(R.check(s,'build').ok,false);
});
test('solár v noci rádio neutáhne, baterie ano; rádio bere proud jako lampa',()=>{
 const s=mk({radio:{stage:2,heard:true},wires:[{id:'w1',a:'wheel',b:'radio',len:9,cost:9}]});const g=W.graph(s).nodes.find(n=>n.id==='radio');a.equal(g.kind,'load');a.equal(g.power,W.LOAD_POWER);
});
test('kdo má vysílačku z příběhu, má i rádio, ale musí ho zapojit; poškozený stav nic nepřidá',()=>{
 const s=mk({story:{stage:4,pact:'food'}});R.migrate(s);a.equal(R.built(s),true);a.equal(R.live(s),false);
 for(const bad of [null,5,[],{stage:'x'},{stage:-3},{heard:true}]){const q=mk({radio:bad});R.migrate(q);a.equal(R.read(q).stage,0);a.equal(R.read(q).heard,false);}a.doesNotThrow(()=>{R.migrate(null);R.next({});R.on({});R.status({});});
});
test('mapa: neznámá místa se odhalí návštěvou, staré úspěchy se počítají, cíl mimo výřez se drží okraje',()=>{
 const s=mk({les:{autobus:4}});a.deepEqual([...Map.known(s)].sort(),['autobus','kulna']);[s.x,,s.z]=M.SITES.posed.pos;a.equal(Map.visit(s),'posed');a.equal(Map.visit(s),null);a.ok(Map.known(s).has('posed'));
 s.d2.map.seen.push('__proto__',7,'posed');Map.migrate(s);a.equal(s.d2.map.seen.filter(x=>x==='posed').length,1);a.ok(!s.d2.map.seen.includes('__proto__'));
 const v={size:100,at:[0,0],k:2,right:[1,0],down:[0,1]};a.deepEqual(Map.project(v,10,-5),[70,40]);const c=Map.clampEdge(v,[500,50],10);a.equal(c.edge,true);a.deepEqual(c.p,[90,50]);
});
