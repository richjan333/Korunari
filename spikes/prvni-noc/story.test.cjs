// Příběh „Pětka z autobusu“. node --test story.test.cjs
const {test}=require('node:test'),a=require('node:assert/strict'),S=require('./story.js');
const mk=(inv={},d2={})=>({day:12,stage2:'d12day',sytost:80,inv:{soucastky:3,prkna:12,kabel:5,plachty:1,brambory:6,konzervy:0,hrebiky:0,osivo:0,...inv},d2:{beacon:{doneDay:11},community:{members:[]},radio:{stage:2,heard:true},...d2}});
const to=(s,stage)=>{for(const op of ['radio','call','parcel'].slice(0,stage))a.ok(S.apply(s,op).ok,op);return s;};
const day=(s,n=1)=>{let m=null;for(let i=0;i<n;i++){s.day++;s.stage2=`d${s.day}day`;m=S.morning(s);}return m;};
test('bez odpovědi na signál se nic neděje a rozbitý stav nespadne',()=>{
 for(const s of [undefined,{},{d2:{}},mk({}, {beacon:{doneDay:null}})]){a.equal(S.next(s),null);a.equal(S.check(s,'radio').ok,false);a.equal(S.status(s),null);S.morning(s);S.migrate(s);}
 for(const story of [7,[],{stage:99},{stage:4,pact:'x'},{stage:4,pact:'food',giftDay:900,pending:'ano'},{stage:2,pact:'food'}]){const s=mk({}, {story});S.migrate(s);const q=s.d2.story;a.ok(q.stage>=0&&q.stage<=4);a.equal(q.stage===4,!!q.pact);S.next(s);S.morning(s);S.status(s);}
});
test('kroky jdou po sobě, ceny jsou atomické a nic se nezaplatí dvakrát',()=>{
 const s=mk({soucastky:2}),before=JSON.stringify(s);a.equal(S.apply(s,'radio').ok,false);a.equal(S.apply(s,'parcel').ok,false);a.equal(JSON.stringify(s),before);
 s.inv.soucastky=3;a.ok(S.apply(s,'radio').ok);a.equal(S.apply(s,'radio').ok,false);a.deepEqual([s.inv.soucastky,s.inv.prkna,s.inv.kabel],[0,10,0]);
 a.ok(S.apply(s,'call').ok);s.inv.brambory=3;s.inv.konzervy=2;a.match(S.check(s,'parcel').reason,/jídlo 5\/6/);
 s.inv.konzervy=4;a.ok(S.apply(s,'parcel').ok);a.deepEqual([s.inv.brambory,s.inv.konzervy,s.inv.plachty],[0,1,0],'přesně 6 jídel');
});
test('dohoda až druhý den, jen jedna, dar každý třetí den a nehromadí se',()=>{
 const s=to(mk(),3);a.equal(S.next(s),null);a.equal(S.check(s,'tools').ok,false);a.match(day(s).text,/oblázk/);
 a.equal(S.next(s).key,'storyRadio');a.ok(S.apply(s,'tools').ok);a.equal(S.apply(s,'food').ok,false);a.equal(s.inv.prkna,0);
 a.equal(day(s,2),null);a.match(day(s).text,/balík/);a.equal(day(s,5),null,'nevyzvednutý balík se nemnoží');
 const n=s.inv.soucastky;a.ok(S.collect(s).ok);a.equal(s.inv.soucastky,n+2);a.equal(S.collect(s).ok,false);a.equal(day(s,2),null);a.ok(day(s));
});
test('plný batoh balík nechá ležet, uložená hra nic nezdvojí, Kája mění rozhovor',()=>{
 let s=to(mk({brambory:12}),3);day(s);a.ok(S.apply(s,'food').ok);day(s,3);s.inv.brambory=12;const before=JSON.stringify(s);a.equal(S.collect(s).ok,false);a.equal(JSON.stringify(s),before);
 s=JSON.parse(JSON.stringify(s));S.migrate(s);s.inv.brambory=0;a.ok(S.collect(s).ok);s=JSON.parse(JSON.stringify(s));S.migrate(s);a.equal(S.collect(s).ok,false);
 const k=mk({}, {community:{members:[{id:'kaja'}]}});S.apply(k,'radio');a.match(S.apply(k,'call').text,/pan řidič/);a.match(S.epilogue(k).text,/odpustila/);a.match(S.epilogue(mk()).text,/dítě z autobusu/);
});
