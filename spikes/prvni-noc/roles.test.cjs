'use strict';
// Role obyvatel: přidělení, ranní účinky ze skutečných zásob, jednou za den, čištění savů. node --test roles.test.cjs
const {test}=require('node:test'),a=require('node:assert/strict');
const R=require('./roles.js'),C=require('./campaign.js'),K=require('./community.js'),D=require('./defense.js'),MW=require('./member-work.js'),V=require('./vera-cook.js');
const mk=(ids=[],over={},inv={})=>{const s={day:6,stage2:'d6day',sytost:80,zdravi:80,inv:{prkna:9,klady:0,hrebiky:9,brambory:0,konzervy:0,voda:0,osivo:0,...inv},
 d2:{...C.fresh(),marta:{here:true,level:2},clock:20,firePit:true,fuel:0,stock:0,saw:true,cover:true,beds:true,deck2:true,barrel:true,bucket:true,shed:true,shelf1:true,store:{shelf1:{brambory:8,klady:2}},...over}};
 K.ensure(s).members=ids.map(id=>({id,bed:null,level:1}));return s;};
const set=(s,id,r)=>{const x=R.assign(s,id,r);a.ok(x.ok,x.reason);return s;};
const dawn=s=>{s.day++;s.stage2=`d${s.day}day`;return R.morning(s);};
const box=s=>s.d2.store.shelf1,copy=x=>JSON.parse(JSON.stringify(x));

test('výchozí stav: Jirka nosí dřevo, ostatní mají volno; starý save se nemění',()=>{
 const s=mk(['jirka','vera','tomas']);const before=copy(s);R.migrate(s);a.deepEqual(s,before);
 a.deepEqual(R.status(s).map(x=>x.role),['drevo','volno','volno']);a.equal(R.active(s,'jirka'),'drevo');a.equal(R.logCap(s,'jirka'),MW.DAY_CAP);
 const store=copy(s.d2.store),inv={...s.inv};a.equal(dawn(s),null);a.deepEqual(s.d2.store,store);a.deepEqual(s.inv,inv);
});
test('přidělení: jen členům, jen známé role, Marta ne, dítě ne na hlídku a do lesa',()=>{
 const s=mk(['ota','kaja']);for(const [id,r] of [['marta','kuchyne'],['vera','kuchyne'],['ota','constructor'],['ota',null],['kaja','hlidka'],['kaja','drevo'],['__proto__','volno']])a.equal(R.assign(s,id,r).ok,false,`${id} ${r}`);
 set(s,'kaja','zahrada');a.equal(R.roleOf(s,'kaja'),'zahrada');
});
test('sběr a lov má přednost před rolí; nová role ho zruší, s nákladem ne',()=>{
 const s=mk(['ota']);set(s,'ota','hlidka');s.d2.foodWork={ota:{job:'hunt',phase:'idle'}};a.equal(R.active(s,'ota'),null);a.equal(R.guard(s),0);
 s.d2.foodWork.ota.cargo={item:'maso',count:1};a.equal(R.assign(s,'ota','hlidka').ok,false);a.equal(s.d2.foodWork.ota.job,'hunt');
 delete s.d2.foodWork.ota.cargo;set(s,'ota','hlidka');a.equal(s.d2.foodWork.ota.job,null);a.equal(R.guard(s),2);
});
test('kuchyně: porce jen z regálu, jedna kláda na oheň, batoh hráče netknutý, jednou za ráno',()=>{
 const s=set(mk(['vera'],{},{brambory:5,pecene:1}),'vera','kuchyne'),m=dawn(s);
 a.deepEqual(box(s),{brambory:5,klady:1,pecene:3});a.equal(s.d2.fuel,1);a.equal(s.inv.brambory,5);a.equal(s.inv.pecene,1);a.match(m.text,/kuchyně 3 porce \(Věra\)/);
 const after=copy(s.d2.store);a.equal(R.morning(s),null);a.deepEqual(s.d2.store,after);
 const l=R.migrate(copy(s));a.equal(R.morning(l),null);a.deepEqual(l.d2.store,after,'načtení ráno nezopakuje');a.deepEqual(R.status(l),R.status(s));a.ok(R.cookedToday(l,'vera'));
});
test('kuchyně: hořící oheň kládu nebere, jinak regál, Martina hromada a nakonec klády hráče',()=>{
 const go=(over,inv)=>{const s=set(mk(['tomas'],{store:{shelf1:{brambory:8}},...over},inv),'tomas','kuchyne');dawn(s);return s;};
 let s=go({fuel:.5});a.equal(box(s).pecene,2);a.equal(s.d2.fuel,.5);
 s=go({stock:2},{klady:3});a.equal(s.d2.stock,1);a.equal(s.inv.klady,3);
 s=go({},{klady:3});a.equal(s.inv.klady,2);
 s=go({});a.deepEqual(box(s),{brambory:8});a.match(R.status(s)[0].last,/chybí kláda/);
});
test('kuchyně: nevaří nad potřebu, nechá sadbu a stejnou překážku hlásí jen jednou',()=>{
 const s=set(mk(['vera'],{store:{shelf1:{brambory:8,klady:2,pecene:3}}}),'vera','kuchyne');a.equal(dawn(s),null);a.deepEqual(box(s),{brambory:8,klady:2,pecene:3});
 const g=set(mk(['vera'],{garden:true,planted:true,harvested:true,store:{shelf1:{brambory:2,klady:1}}}),'vera','kuchyne');dawn(g);a.equal(box(g).brambory,1);a.equal(box(g).pecene,1);
 const e=set(mk(['vera'],{store:{}}),'vera','kuchyne');a.match(dawn(e).text,/Kuchyně stojí: v regálech nejsou syrové brambory/);a.equal(dawn(e),null);
});
test('dva kuchaři: každá porce ubere právě jednu bramboru, topí se jednou',()=>{
 const s=mk(['vera','tomas']);set(s,'vera','kuchyne');set(s,'tomas','kuchyne');dawn(s);a.deepEqual(box(s),{brambory:4,klady:1,pecene:4}); // potřeba: 2 členové, Marta, hráč
});
test('zahrada: sklizeň do regálu, sadba z regálu, voda ze sběrače nebo vědrem',()=>{
 const g={garden:true,planted:true,harvested:false,grow:1,watered:false,store:{shelf1:{osivo:1}}};
 let s=set(mk(['ruzena'],{...g,collector:true,tank:2}),'ruzena','zahrada'),m=dawn(s);a.match(m.text,/sklizeno 4, osázeno, zalito \(Růžena\)/);a.deepEqual(box(s),{osivo:0,brambory:4});a.equal(s.d2.tank,1);a.equal(s.d2.grow,0);a.equal(s.d2.watered,true);
 s=set(mk(['tomas'],copy(g)),'tomas','zahrada');dawn(s);a.equal(s.d2.watered,false,'bez dovednosti dva úkony');a.equal(s.d2.harvested,false);
 s=set(mk(['tomas'],{...copy(g),harvested:true,store:{shelf1:{}}},{osivo:3,brambory:3}),'tomas','zahrada');dawn(s);a.equal(s.d2.harvested,true);a.equal(s.inv.osivo,3);a.equal(s.inv.brambory,3);
 s=set(mk(['tomas'],{...copy(g),shelf1:false,store:{}}),'tomas','zahrada');a.match(dawn(s).text,/chybí regál/);a.equal(s.d2.harvested,false);
});
test('hlídka: bod k obraně, dovednost dva, nejvýš dva; nájezd ji započítá a neopotřebí',()=>{
 const s=mk(['ota','lenka','tomas']);D.ensure(s);a.equal(D.points(s),0);set(s,'tomas','hlidka');a.equal(D.points(s),1);set(s,'ota','hlidka');set(s,'lenka','hlidka');a.equal(D.points(s),2);
 const st=D.status(s);a.equal(st.points,2);a.equal(st.guard,2);a.equal(st.ok,true);
 s.day=9;s.stage2='d9day';const r=D.morning(s);a.equal(r.ok,true);a.equal(D.points(s),2);a.match(R.morning(s).text,/hlídka obrana \+2 \(Ota, Lenka, Tomáš\)/);
});
test('hlad a špatná nálada ubírají výkon ve všech rolích',()=>{
 const s=mk(['vera','ota','jirka','tomas']);for(const [id,r] of [['vera','kuchyne'],['ota','hlidka'],['tomas','hlidka']])set(s,id,r);const c=s.d2.community;
 c.foodHunger={vera:1,ota:1,jirka:1};c.foodMood={tomas:20};a.equal(R.power(s,'vera'),2);a.equal(R.logCap(s,'jirka'),4);a.equal(R.guard(s),1);a.match(R.status(s)[0].text,/Má hlad, pracuje hůř/);a.match(R.status(s)[3].text,/Je bez nálady/);
});
test('poškozený stav se vyčistí a nic nepřipíše',()=>{
 for(const bad of [null,5,'x',[],{by:5,day:'x',last:[]},{by:{ota:'král',marta:'kuchyne',vera:'kuchyne',kaja:'hlidka'},day:999,last:{vera:{role:'kuchyne',n:-4,note:7},x:{}}}]){
  const s=mk(['ota','vera','kaja'],{roles:bad}),store=copy(s.d2.store);R.migrate(s);a.equal(R.roleOf(s,'ota'),'volno');a.equal(R.roleOf(s,'kaja'),'volno');a.deepEqual(s.d2.store,store);a.ok(s.d2.roles.day===null||s.d2.roles.day===6);R.status(s);R.morning(s);}
 for(const x of [undefined,null,{},{d2:{}},{d2:[]},{day:9}]){R.migrate(x);R.ensure(x);R.guard(x);R.status(x);R.morning(x);R.active(x,'ota');a.equal(R.assign(x,'ota','volno').ok,false);}
});
test('skutečné ráno v Campaign.tick: role po nájezdu, zpráva na konci a jen jednou',()=>{
 const s=set(mk(['vera']),'vera','kuchyne');s.stage2='d6rest';s.d2.rest=2.4;C.tick(s,.05,false);a.equal(s.day,7);a.equal(box(s).pecene,3);const msg=s.d2.community.morningMsg;a.match(msg.at(-1),/^Práce osady: kuchyně 3 porce/);
 C.tick(s,.05,false);a.equal(box(s).pecene,3);
 a.equal(V.step(s,s.d2.community.members[0],{},.1),false);a.equal(s.d2.community.members[0].veraStatus,'Dnes už uvařila pro osadu.');
});
test('dřevo: jiný člen nosí s vlastním limitem, po změně role náklad donese',()=>{
 const ctx=(o={})=>({assigned:true,cap:4,logs:[[3,0,3]],foot:[0,0,0],deckLevel:1,fast:true,night:false,dead:false,blocked:false,dayFrac:.2,ratNear:()=>false,approach:()=>[3,3],dropSite:()=>[0,3,0],move:(m,t,l)=>{[m.x,m.y,m.z]=t;m.level=l;return 'arrived';},...o});
 const s=mk(['tomas'],{piles:[9]}),m=Object.assign(s.d2.community.members[0],{x:0,y:3,z:0});a.equal(MW.step(s,m,ctx({assigned:undefined}),.5),false);
 for(let i=0;i<400;i++)MW.step(s,m,ctx(),.5);a.equal(s.d2.stock,4);a.equal(s.d2.piles[0],5);
 s.day=7;for(let i=0;i<40&&!m.carry;i++)MW.step(s,m,ctx(),.5);a.ok(m.carry>0);const all=()=>s.d2.stock+s.d2.piles[0]+(m.carry||0);
 for(let i=0;i<40;i++)MW.step(s,m,ctx({assigned:false}),.5);a.equal(m.carry,0);a.equal(all(),9);a.equal(MW.busy(m),false);const n=s.d2.stock;for(let i=0;i<40;i++)MW.step(s,m,ctx({assigned:false}),.5);a.equal(s.d2.stock,n);
 s.day=8;m.work.today=4;m.work.day=7;a.match(R.morning(set(s,'tomas','drevo')).text,/dřevo 4 klády \(Tomáš\)/);
});
