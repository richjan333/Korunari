// Kapitola 9 „Ticho ve skladu“. node --test depot.test.cjs
const {test}=require('node:test'),a=require('node:assert/strict'),P=require('./depot.js'),C=require('./campaign.js'),D=require('./defense.js'),K=require('./community.js'),R=require('./roles.js');
const member=(id,o={})=>({id,bed:null,joined:1,x:0,y:0,z:0,level:0,...o});
const mk=(ids=['jirka'],inv={},d2={})=>{const s={day:30,stage2:'d30day',sytost:90,zdravi:100,x:0,y:0,z:0,level:0,inv:{soucastky:0,prkna:0,hrebiky:0,plachty:0,klady:0,konzervy:0,brambory:0,...inv},
 d2:{...C.fresh(),clock:0,freePlatforms:true,deck2:true,marta:{here:true,level:2},beacon:{stage:4,doneDay:11,seen:true},story:{version:1,stage:4,stageDay:18,pact:'tools',giftDay:20,pending:null,seen:true},voice:{version:1,stage:3,start:20,nightDay:30,antennas:[],wrong:[],missDay:null,tired:{},doneDay:29,seen:true},community:{...K.fresh(),members:ids.map(x=>member(x))},...d2}};return s;};
const day=(s,n=1)=>{let m=null;for(let i=0;i<n;i++){s.day++;s.stage2=`d${s.day}day`;s.d2.clock=0;m=P.morning(s)?.text||null;}return m;};
const ill=(...x)=>{const s=mk(...x);day(s);a.equal(P.status(s).stage,1);return s;};
const go=(s,...ids)=>{let r;for(const id of ids){r=P.choose(s,id);a.ok(r.ok,`${id}: ${r.reason}`);}return r;};
const mood=(s,id)=>K.moodOf(s,id);

test('začne nejdřív dva dny po třetím hlasu; prázdný a rozbitý stav nespadne',()=>{
 const s=mk();s.d2.voice.doneDay=30;a.equal(day(s),null);a.equal(s.d2.depot,undefined);a.match(day(s),/Jirka má horečku/);a.equal(s.d2.depot.start,32);
 for(const x of [undefined,null,{},{d2:{}},{day:9},{day:9,d2:[]},mk([],{}, {voice:{stage:2}}),mk([],{}, {voice:7}),mk([],{}, {community:null,marta:null})]){for(const f of ['next','status','migrate','ensure','view','patient','actor','watch','healRate','treat','build'])P[f](x);P.sick(x,'jirka');P.morning(x||{});a.equal(P.check(x,'road').ok,false);a.equal(P.choose(x,'food').ok,false);}
 for(const depot of [7,[],null,{stage:99},{stage:4,start:900},{stage:1,start:20,sick:{id:'kdo',since:20},trip:{day:3,gear:'x'},wrong:['cellar','office','a'],missDay:'x'},{stage:1,start:20,sick:{id:'jirka',since:21,loss:900},trip:{day:30,gear:'bag',step:'hall',ota:1}},{stage:2,start:20,meds:-4,truth:{choice:'x'}},{stage:3,start:20,sick:{id:'jirka',since:99},coldDay:9999,colds:-1},{stage:4,start:20,meds:1e9}]){
  const x=mk(['jirka'],{}, {depot});P.migrate(x);const q=x.d2.depot;a.ok(q.stage>=0&&q.stage<=4);a.ok(!q.wrong.includes('cellar'));a.ok((q.sick?.loss||0)<=P.FEVER);a.ok(q.meds>=0&&q.meds<=9);a.ok(q.coldDay===null||q.coldDay<=38);if(q.stage===2)a.equal(q.meds,1,'léky se neztratí');
  const once=JSON.stringify(q);P.migrate(x);a.equal(JSON.stringify(x.d2.depot),once);P.next(x);P.status(x);P.view(x);P.morning(x);}
});
test('nemoc: jen nepracuje a má horší náladu; ani po dlouhé době nikdo neodejde',()=>{
 const s=mk(['jirka','ruzena']);R.assign(s,'jirka','hlidka');R.assign(s,'ruzena','zahrada');a.equal(R.active(s,'ruzena'),'zahrada');day(s);
 a.ok(P.sick(s,'ruzena'),'hlídka zůstává');a.equal(R.active(s,'ruzena'),null);a.equal(R.roleOf(s,'ruzena'),'zahrada');a.equal(R.guard(s),1);a.equal(mood(s,'ruzena'),40);a.equal(mood(s,'jirka'),50);a.match(R.status(s).find(x=>x.id==='ruzena').text,/Stůně/);
 const copy=JSON.parse(JSON.stringify(s));P.migrate(copy);a.equal(P.morning(copy),null);a.equal(mood(copy,'ruzena'),40);
 a.equal(day(s,60),null);a.equal(s.d2.community.members.length,2);a.equal(s.zdravi,100);a.equal(mood(s,'ruzena'),40);
 const m=mk([]);day(m);a.ok(P.sick(m,'marta'));const o=mk(['ota','hruby']);day(o);a.ok(P.sick(o,'marta'),'Ota může jít s hráčem');
 s.d2.community.members=s.d2.community.members.filter(x=>x.id!=='ruzena');a.equal(P.patient(s),null);a.match(day(s),/Jirka má horečku/);
});
test('odchod: čas, hlad a výbava s předem popsaným dopadem',()=>{
 const s=ill(['jirka'],{konzervy:1,klady:1});a.equal(P.next(s).key,'depotRoad');a.equal(P.view(s).choices.filter(c=>c.ok).length,3);
 const v=f=>{const x=structuredClone(s);f(x);return x;};
 a.match(P.check(v(x=>{x.d2.clock=C.dayLength(x.day)*.5;}),'road').reason,/pozdě/);a.equal(P.next(v(x=>{x.d2.clock=C.dayLength(x.day)*.5;})),null);a.equal(P.check(v(x=>{x.stage2='d31night';}),'road').ok,false);
 const h=v(x=>{x.sytost=40;});a.deepEqual(P.view(h).choices.map(c=>c.ok),[true,false,false]);a.match(P.next(v(x=>{x.sytost=40;x.inv.konzervy=0;})).text,/najez/);
 a.equal(P.view(v(x=>{x.inv.hrebiky=59;})).choices[2].ok,false,'plný batoh');
 const f=v(()=>{});go(f,'food');a.deepEqual([f.sytost,f.inv.konzervy],[80,0]);a.ok(Math.abs(f.d2.clock-C.dayLength(31)*P.TRIP)<1e-9);
 const l=v(()=>{});go(l,'light');a.deepEqual([l.sytost,l.inv.klady],[65,0]);
 a.ok(P.LEAVE_BY+P.TRIP+P.DETOUR<.9,'návrat vždy za světla');
});
test('bez světla je omyl na zítra, se světlem jde hledat dál; vrata',()=>{
 const s=ill(['jirka'],{klady:1});const r=go(s,'bag','squeeze','office');a.ok(r.end&&!r.hit);a.equal(s.zdravi,85);a.equal(s.d2.depot.stage,1);a.match(P.check(s,'road').reason,/zítra/);a.equal(P.next(s),null);
 day(s);const c=s.d2.clock;go(s,'light','around');a.ok(s.d2.clock-c>C.dayLength(32)*.37);a.equal(P.choose(s,'office').ok,false,'známý omyl');a.equal(go(s,'loft').end,false);const e=go(s,'cellar','told');a.ok(e.hit);a.equal(s.d2.depot.stage,2);a.equal(s.d2.depot.meds,1);
 const w=ill();w.zdravi=30;go(w,'bag');a.equal(P.choose(w,'squeeze').ok,false);a.equal(P.choose(w,'key').ok,false,'klíč má jen Ota');
 const saved=JSON.parse(JSON.stringify(w));P.migrate(saved);a.equal(saved.d2.depot.trip.step,'gate','rozdělaná výprava přežije načtení');day(saved);a.equal(saved.d2.depot.trip,null);a.ok(P.check(saved,'road').ok);
});
test('prázdný batoh přinese popsanou kořist; osada se zatím nají z regálu',()=>{
 const s=ill(['jirka'],{}, {shelf1:true,store:{shelf1:{pecene:5}}});go(s,'bag');a.equal(s.d2.store.shelf1.pecene,3);a.equal(s.d2.community.foodServed.marta,31);a.equal(s.d2.community.foodServed.jirka,31);
 go(s,'around','cellar','told');a.deepEqual([s.inv.plachty,s.inv.hrebiky,s.inv.soucastky,s.d2.depot.meds],[1,4,2,3]);
});
test('Ota: pravda napřed bolí a pak pomůže; mlčení hlídá o bod lépe, ale vyjde najevo',()=>{
 const start=()=>{const s=ill(['jirka','ota']);R.assign(s,'ota','hlidka');a.ok(P.view(s).text.join().includes('Ota čeká'));go(s,'bag','key','cellar');a.match(P.view(s).text.join(),/Tu noc jsem zavřel/);return s;};
 const t=start();const m=mood(t,'ota');go(t,'told');a.equal(mood(t,'ota'),m-6);a.equal(R.guard(t),2);day(t,2);a.equal(mood(t,'ota'),m-6);a.match(day(t),/pravdy/);a.equal(mood(t,'ota'),m+6);day(t,2);a.equal(mood(t,'ota'),m+6,'jen jednou');
 const q=start();go(q,'silent');a.equal(mood(q,'ota'),m);a.equal(R.guard(q),3);a.equal(D.points(q),3);R.assign(q,'ota','volno');R.assign(q,'jirka','hlidka');a.equal(R.guard(q),0,'nemocný ani volný nehlídá');R.assign(q,'ota','hlidka');day(q,5);a.equal(mood(q,'ota'),m);a.match(day(q),/Vyšlo najevo/);a.equal(mood(q,'ota'),m-10);a.equal(R.guard(q),3);
 const n=ill(['jirka']);go(n,'bag','around');a.match(P.view(n).text.join(),/zápisník/);go(n,'cellar');a.match(P.view(n).text.join(),/zápisníku.*hlídač O\./);go(n,'silent');P.treat(n);R.assign(n,'jirka','hlidka');a.equal(R.guard(n),2);a.match(day(n,6),/zápisník/);
});
test('léčba, ošetřovna, epilog s lidmi i bez nich; rýma je pak kratší a hojení rychlejší',()=>{
 const s=ill(['jirka','hruby','ota']);go(s,'bag','key','cellar','told');a.equal(P.next(s).key,'patient');const b=mood(s,'jirka');const r=P.treat(s);a.ok(r.first);a.match(r.text,/Hrubý/);a.equal(mood(s,'jirka'),b+P.FEVER);a.equal(R.active(s,'jirka'),'drevo');a.equal(s.d2.depot.meds,2);
 a.equal(P.build(s).ok,false);s.inv.prkna=5;const p=JSON.stringify(s);a.match(P.build(s).reason,/prkna 5\/6/);a.equal(JSON.stringify(s),p);a.equal(P.next(s).need,6);s.inv.prkna=6;a.equal(P.next(s).key,'infirmary');a.equal(P.healRate(s),1);
 const slow=structuredClone(s);a.ok(P.build(s).ok);a.deepEqual([s.inv.prkna,s.inv.hrebiky,s.inv.plachty],[0,0,0]);a.equal(P.healRate(s),2);a.equal(P.next(s),null);
 a.match(P.epilogue(s).text,/Hrubý.*Ota.*usychat/s);const solo=mk([]);a.doesNotMatch(P.epilogue(solo).text,/Hrubý|Ota/);
 const length=x=>{let from=null;for(let i=0;i<20;i++){day(x);if(x.d2.depot.sick&&from===null)from=x.day;if(from!==null&&!x.d2.depot.sick)return x.day-from;}};
 const noDoc=structuredClone(slow);noDoc.d2.community.members=noDoc.d2.community.members.filter(m=>m.id!=='hruby');const base=mood(s,'marta');
 a.equal(length(noDoc),3);a.equal(length(slow),2);a.equal(length(s),1);a.equal(mood(s,'marta'),base+12,'pravda pomohla, rýma náladu vrátí');
 let x=slow;for(let i=0;i<20&&!x.d2.depot.sick;i++)day(x);const t=P.treat(x);a.ok(t.ok&&!t.first);a.equal(x.d2.depot.meds,1);a.equal(x.d2.depot.sick,null);
});
test('rada v campaign.next nepředběhne hlad, střechu, postele ani obranu v den nájezdu',()=>{
 const s=mk([]);Object.assign(s.d2,{saw:true,stones:true,firePit:true,fuel:1,tarp:true,cover:true,beds:true,shed:true,barrel:true,dynamo:true,wheel:true,cans:true,shelf1:true,collector:true,store:{shelf1:{pecene:9}}});day(s);K.ensure(s).foodServed={marta:s.day};
 D.ensure(s);s.d2.defense.first=s.day+2;D.ensure(s);a.equal(C.next(s).key,'depotRoad',C.next(s).text);
 const v=f=>{const x=structuredClone(s);f(x);return C.next(x).text;};
 a.match(v(x=>{x.sytost=10;x.inv.konzervy=1;}),/hlad/);a.match(v(x=>{x.d2.cover=false;}),/střech/);a.match(v(x=>{x.d2.beds=false;}),/postele/);a.match(v(x=>{x.d2.defense.first=x.day;}),/nájezd/);
 a.ok(C.opportunities(s).some(o=>o.id==='depot'));go(s,'bag','around','cellar','told');P.treat(s);s.inv.klady=2;a.match(C.next(s).text,/ošetřovnu chybí prkna/);
 s.inv.prkna=6;s.inv.plachty=0;a.match(C.next(s).key,/^scrap:/);
});
test('ráno v campaign.tick: nemoc přijde jednou a před prací lidí',()=>{
 const s=mk(['jirka','ruzena']);s.stage2='d30rest';Object.assign(s.d2,{beds:true,cover:true,rest:0});C.tick(s,3,false);a.equal(s.day,31);a.ok(P.sick(s,'jirka'));a.ok(s.d2.community.morningMsg.some(t=>/horečku/.test(t)));
});
