'use strict';
// Obrana osady: ceny, rozvrh nájezdů, vyhodnocení jednou za noc, vratné ztráty. node --test defense.test.cjs
const {test}=require('node:test'),a=require('node:assert/strict');
const D=require('./defense.js'),C=require('./campaign.js'),K=require('./community.js');
const mk=(day=6,inv={})=>({day,stage2:`d${day}day`,sytost:80,zdravi:80,inv:{prkna:20,klady:20,hrebiky:20,...inv},
 d2:{...C.fresh(),marta:{here:true,level:2},clock:20,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,deck2:true,barrel:true,collector:true,dynamo:true,wheel:true,shed:true,cans:true,shelf1:true,store:{shelf1:{pecene:6}}}});
const dawn=s=>{s.day++;s.stage2=`d${s.day}day`;return D.morning(s);};
const at=day=>{const s=mk(5);D.ensure(s);s.day=day;s.stage2=`d${day}day`;return s;};
const reload=s=>D.migrate(JSON.parse(JSON.stringify(s)));

test('před 5. dnem je obrana zamčená a HUD skrytý; neúplný stav nic nerozbije',()=>{
 const s=mk(4);a.equal(D.hud(s),null);a.equal(D.next(s),null);a.equal(D.status(s),null);a.equal(D.check(s,'stakes').ok,false);
 for(const x of [undefined,null,{},{d2:{}},{day:9},{day:9,d2:[]}]){D.hud(x);D.next(x);D.morning(x);D.migrate(x);D.ensure(x);D.dusk(x);a.equal(D.check(x,'stakes').ok,false);}
 a.equal(D.check(mk(),'constructor').ok,false);
});
test('rozvrh je pevný a síla roste pomalu, nejvýš na dosažitelnou hodnotu',()=>{
 const s=mk(5);D.ensure(s);const plan=[];for(let d=1;d<=40;d++){const n=D.strengthOn(s,d);if(n)plan.push([d,n]);}
 a.deepEqual(plan.slice(0,6),[[7,2],[10,2],[13,3],[16,3],[19,4],[22,4]]);
 a.equal(D.strengthOn(s,7+3*200),D.MAX_STRENGTH);a.ok(D.MAX>D.MAX_STRENGTH);
});
test('stavba je atomická a má přesnou cenu, jen ve dne',()=>{
 const s=mk();for(const id of Object.keys(D.PARTS)){const before={...s.inv},r=D.apply(s,id);a.ok(r.ok,r.reason);for(const k of Object.keys(before))a.equal(before[k]-s.inv[k],D.PARTS[id].cost[k]||0);a.equal(D.apply(s,id).ok,false);}
 a.equal(D.points(s),D.MAX);a.equal(D.hud(s),'8 / 2');
 const poor=mk(6,{prkna:4,hrebiky:2}),copy=JSON.stringify(poor),r=D.apply(poor,'barrier');a.equal(r.ok,false);a.match(r.reason,/hřebíky 2\/3/);a.equal(JSON.stringify(poor),copy);
 const night=mk();night.stage2='d6night';a.equal(D.check(night,'stakes').ok,false);
 for(const bad of [NaN,-3,'9',Infinity])a.equal(D.check(mk(6,{klady:bad}),'stakes').ok,false);
});
test('oprava stojí za bod a opraví, na co je materiál',()=>{
 const s=mk(6,{klady:2});D.ensure(s).parts.stakes=0;const r=D.apply(s,'stakes');a.equal(r.op,'repair');a.equal(s.inv.klady,0);a.equal(s.d2.defense.parts.stakes,2);
 a.equal(D.check(s,'stakes').ok,false);s.inv.klady=5;D.apply(s,'stakes');a.equal(s.inv.klady,4);a.equal(D.points(s),3);
});
test('dost obrany: nic se neztratí, zábrany se opotřebí, i přes uložení jen jednou',()=>{
 let s=at(7);D.apply(s,'stakes');const inv={...s.inv},store=JSON.stringify(s.d2.store);
 const r=dawn(s);a.ok(r.ok&&r.raid);a.match(r.text,/zastavily \(3 \/ 2\)/);a.deepEqual(s.inv,inv);a.equal(JSON.stringify(s.d2.store),store);a.equal(D.points(s),2);
 s=reload(s);a.equal(D.morning(s),null);a.equal(D.points(s),2);a.equal(D.upcoming(s).day,10);
});
test('málo obrany: přiměřená ztráta, nikdy zdraví, lidé ani všechny zásoby',()=>{
 let s=at(7);K.ensure(s).members=[{id:'jirka',bed:null}];s.day=7;const r=dawn(s);
 a.equal(r.ok,false);a.match(r.text,/Zmizelo: 2 prkna, 2 klády, 2 porce jídla/);a.equal(s.inv.prkna,18);a.equal(s.inv.klady,18);a.equal(s.d2.store.shelf1.pecene,4);
 a.equal(s.zdravi,80);a.equal(s.sytost,80);a.ok(s.d2.marta.here);a.equal(s.d2.community.members.length,1);a.equal(K.moodOf(s,'marta'),42);a.equal(K.moodOf(s,'jirka'),42);
 const once=JSON.stringify(s=reload(s));a.equal(D.morning(s),null);a.equal(JSON.stringify(s),once);
});
test('ani řada nejsilnějších nájezdů nevezme poslední kus',()=>{
 const s=at(7);Object.assign(s.inv,{prkna:3,klady:1});s.d2.store.shelf1={pecene:3};
 for(let i=0;i<120;i++)dawn(s);
 a.equal(s.inv.prkna,1);a.equal(s.inv.klady,1);a.equal(s.d2.store.shelf1.pecene,1);a.equal(s.inv.hrebiky,20);a.equal(s.zdravi,80);
 const empty=at(7);empty.inv={};empty.d2.store=null;a.match(dawn(empty).text,/Nic cenného/);
});
test('hlášení přijde ráno předem i večer v den nájezdu',()=>{
 const s=at(5);a.match(dawn(s).text,/^Zítra v noci čekej nájezd \(síla 2\)/);a.equal(D.dusk(s),'');
 a.match(dawn(s).text,/^Dnes v noci čekej nájezd/);a.match(D.dusk(s),/Obrana 0 \/ 2/);
});
test('starý save dostane předstih; poškozený stav se vyčistí a nic nepřičte',()=>{
 const old=mk(30);D.migrate(old);a.deepEqual(D.upcoming(old),{day:32,inDays:2,strength:2});
 for(const bad of [null,7,'x',[],{first:-1,parts:[],resolved:'a',last:3},{first:1e9,parts:{stakes:99,alarm:-1,barrier:1.5,cizi:4},resolved:1e9}]){
  const s=mk(30);s.d2.defense=bad;const inv={...s.inv};D.migrate(s);a.deepEqual(s.inv,inv);a.ok(D.points(s)<=3);a.ok(D.upcoming(s).day<=33);D.morning(s);D.status(s);JSON.stringify(s);}
 const s=at(13);s.d2.defense.parts.alarm=1;a.deepEqual(reload(s).d2.defense,s.d2.defense);
});
test('rada v kampani ustoupí jídlu a přístřeší, po splnění zmizí',()=>{
 const eve=at(6);K.ensure(eve);eve.d2.community.foodServed={marta:6};eve.d2.store.shelf1.pecene=1;a.match(C.next(eve).text,/Zítra v noci přijde nájezd/);
 const s=at(7);K.ensure(s);s.d2.community.foodServed={marta:7};s.d2.store.shelf1.pecene=20;
 let n=C.next(s);a.equal(n.key,'defense:stakes',n.text);a.match(n.text,/Dnes v noci přijde nájezd/);
 const hungry=structuredClone(s);hungry.sytost=10;hungry.inv.konzervy=1;a.match(C.next(hungry).text,/hlad/);
 const bare=structuredClone(s);bare.d2.cover=false;a.equal(C.next(bare).key,'roof');
 const starving=structuredClone(s);starving.d2.store.shelf1={};starving.inv.brambory=2;starving.d2.community.foodServed={};a.match(C.next(starving).text,/Osada dnes ještě nejedla/);
 const poor=structuredClone(s);Object.assign(poor.inv,{klady:0,prkna:0,hrebiky:0});a.match(C.next(poor).text,/nájezd/);
 D.apply(s,'stakes');a.doesNotMatch(C.next(s)?.text||'',/nájezd/);
 a.ok(C.opportunities(s).find(o=>o.id==='defense').done);
});
test('blížící se nájezd nezakryje výprava ke kůlně',()=>{const s=at(7);s.d2.shed=false;s.d2.shelf1=false;a.equal(C.next(s).key,'defense:stakes');s.d2.defense.parts.stakes=3;a.equal(C.next(s).key,'shed');});
test('přechod do rána v kampani vyhodnotí nájezd jednou a zprávu předá osadě',()=>{
 const s=at(7);s.stage2='d7rest';s.d2.rest=2.39;s.d2.queue=[];C.tick(s,.1,true);
 a.equal(s.day,8);a.match(s.d2.community.morningMsg[0],/V noci přišel nájezd/);a.equal(s.d2.defense.resolved,7);
 const inv={...s.inv};C.tick(s,.1,true);a.deepEqual(s.inv,inv);
});
