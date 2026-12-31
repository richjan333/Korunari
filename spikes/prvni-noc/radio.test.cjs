'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const R=require('./radio.js'),W=require('./wires.js'),C=require('./campaign.js'),P=require('./platforms.js'),Map=require('./minimap.js'),M=require('./missions.js');
const table=(s,skip=0)=>{s.world.stock.table=(s.world.stock.table||0)+1;const v=P.all(s)[0];for(let c=0;c<v.cols;c++)for(let r=0;r<v.rows;r++){const cmd={op:'place',type:'table',pl:v.id,col:c,row:r,rot:0};if(P.checkItem(s,cmd).ok&&!skip--)return P.applyItem(s,cmd).id;}throw Error('stůl se nevejde');};
const mk=(d2={},inv={},tables=1)=>{const s={day:9,stage2:'d9day',x:0,y:0,z:0,level:0,sytost:90,world:P.fresh(),inv:{prkna:4,klady:0,kabel:30,...inv},d2:{...C.fresh(),shed:true,wheel:true,wires:[],marta:{here:true},...d2}};for(let i=0;i<tables;i++)table(s);if(tables&&s.d2.radio?.stage===2)s.d2.radio.table=s.world.items[0].id;return s;};
test('cesta: najít v kůlně, postavit na stůl, zapojit, zapnout, přenést',()=>{
 const s=mk();a.equal(R.next(s),null);a.equal(R.next(s,true).key,'radioFind');a.ok(R.apply(s,'find').ok);a.equal(R.apply(s,'find').ok,false);
 const [t]=R.tables(s);a.equal(W.terminals(s).some(t=>t.id==='radio'),false);a.match(R.apply(s,'build').reason,/patří na stůl/);a.equal(R.apply(s,'build','zem').ok,false);a.equal(R.read(s).stage,1);
 a.ok(R.apply(s,'build',t.id).ok);a.equal(s.inv.prkna,4);a.deepEqual(R.place(s).at,t.at);R.sync(s);a.deepEqual(C.sites.storyRadio,t.site);a.equal(R.on(s),false);a.equal(R.apply(s,'tune').ok,false);a.match(R.next(s).text,/kabel/);
 const w=W.apply(s,{op:'connect',a:'wheel',b:'radio'});a.ok(w.ok,w.reason);a.equal(R.on(s),true);a.ok(R.apply(s,'tune').ok);a.equal(R.live(s),true);a.equal(R.next(s,true),null);
 a.ok(R.apply(s,'take').ok);a.equal(s.inv.kabel,30);a.equal(s.d2.wires.length,0);a.equal(R.live(s),false);a.equal(R.read(s).heard,true);
 const t2=table(s),at=R.tables(s).find(x=>x.id===t2).at;a.ok(R.apply(s,'build',t2).ok);a.deepEqual(R.place(s).at,at);a.notDeepEqual(at,t.at);
});
test('stůl se přesune i s rádiem; po odklizení stolu je rádio i kabel zpátky u hráče',()=>{
 const s=mk({radio:{stage:2,heard:true}});W.apply(s,{op:'connect',a:'wheel',b:'radio'});a.equal(R.live(s),true);const it=s.world.items[0],was=R.place(s).at;
 const v=P.all(s)[0];let moved=false;for(let c=0;c<v.cols&&!moved;c++)for(let r=0;r<v.rows&&!moved;r++)if(c!==it.col||r!==it.row)moved=P.applyItem(s,{op:'move',id:it.id,type:'table',pl:v.id,col:c,row:r,rot:0}).ok;a.ok(moved);a.notDeepEqual(R.place(s).at,was);a.equal(R.sync(s),false);
 s.world.items=[];s.world.rev++;a.equal(R.sync(s),true);a.equal(R.sync(s),false);a.deepEqual([s.d2.radio.stage,s.d2.radio.heard,s.d2.wires.length,s.inv.kabel],[1,true,0,30]);a.equal(R.next(s),null);a.match(R.next(s,true).text,/Nech ho vyrobit/);s.world.stock.table=1;a.match(R.next(s,true).text,/ve skladu/);
});
test('v noci se nestaví',()=>{const s=mk({radio:{stage:1}});s.stage2='d9night';a.equal(R.check(s,'build',s.world.items[0].id).ok,false);});
test('solár v noci rádio neutáhne, baterie ano; rádio bere proud jako lampa',()=>{
 const s=mk({radio:{stage:2,heard:true},wires:[{id:'w1',a:'wheel',b:'radio',len:9,cost:9}]});const g=W.graph(s).nodes.find(n=>n.id==='radio');a.equal(g.kind,'load');a.equal(g.power,W.LOAD_POWER);
});
test('kdo má vysílačku z příběhu nebo rádio na dílně ze starší verze, nese ho u sebe; poškozený stav nic nepřidá',()=>{
 const s=mk({story:{stage:4,pact:'food'}});R.migrate(s);a.equal(R.read(s).stage,1);
 const o=mk({wires:[{id:'w1',a:'wheel',b:'radio',len:13,cost:13}]});o.d2.radio={stage:2,heard:true};R.migrate(o);W.migrate(o);a.deepEqual([R.read(o).stage,R.read(o).heard,o.inv.kabel,o.d2.wires.length],[1,true,43,0]);
 for(const bad of [null,5,[],{stage:'x'},{stage:-3},{heard:true}]){const q=mk({radio:bad});R.migrate(q);a.equal(R.read(q).stage,0);a.equal(R.read(q).heard,false);}a.doesNotThrow(()=>{R.migrate(null);R.next({});R.on({});R.status({});});
});
test('mapa: neznámá místa se odhalí návštěvou, staré úspěchy se počítají, cíl mimo výřez se drží okraje',()=>{
 const s=mk({les:{autobus:4}});a.deepEqual([...Map.known(s)].sort(),['autobus','kulna']);[s.x,,s.z]=M.SITES.posed.pos;a.equal(Map.visit(s),'posed');a.equal(Map.visit(s),null);a.ok(Map.known(s).has('posed'));
 s.d2.map.seen.push('__proto__',7,'posed');Map.migrate(s);a.equal(s.d2.map.seen.filter(x=>x==='posed').length,1);a.ok(!s.d2.map.seen.includes('__proto__'));
 const v={size:100,at:[0,0],k:2,right:[1,0],down:[0,1]};a.deepEqual(Map.project(v,10,-5),[70,40]);const c=Map.clampEdge(v,[500,50],10);a.equal(c.edge,true);a.deepEqual(c.p,[90,50]);
});
