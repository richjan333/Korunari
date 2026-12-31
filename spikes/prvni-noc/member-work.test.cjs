'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const W=require('./member-work.js'),K=require('./community.js'),C=require('./campaign.js');
const LOGS=[[5.2,0,3],[-5.2,0,7.3],[1,0,7.4]],FOOT=[7.5,0,3];
function mk(o={}){const s={day:4,stage2:'d4day',level:1,sytost:80,zdravi:100,inv:{klady:0,prkna:0,konzervy:0,brambory:0},d2:{...C.fresh(),piles:[6,6,6],saw:true,deck2:true,beds:true,clock:20,marta:{here:true,level:1},...o}};
 K.ensure(s).members.push({id:'jirka',bed:null,level:1,x:0,y:2.96,z:0,heading:0,moving:false,pose:'idle',link:null});return s;}
// Falešný kontext: pohyb je okamžitý, ale mění patro tak jako martaGo (ze země nahoru = dílna).
function ctx(s,o={}){const c={logs:LOGS,foot:FOOT,deckLevel:1,fast:false,night:false,dead:false,blocked:false,dayFrac:.1,rats:[],
 ratNear:(x,z,r)=>c.rats.some(q=>Math.hypot(q[0]-x,q[1]-z)<r),approach:i=>[LOGS[i][0]-.5,LOGS[i][2]],dropSite:()=>[-1,2.96,-1.5],
 move:(m,t,lv)=>{m.x=t[0];m.z=t[2];m.y=t[1];m.level=lv;return 'arrived';},collaborate:()=>{},...o};return c;}
const total=s=>s.d2.piles.reduce((x,y)=>x+y,0)+s.d2.stock+s.inv.klady+s.d2.community.members.reduce((x,m)=>x+(m.carry||0),0);
function run(s,c,n,dt=.5){const m=s.d2.community.members[0];for(let i=0;i<n;i++)W.step(s,m,c,dt);return m;}
const stockOf=s=>s.d2.stock;
test('Jirka ve dne skutečně vyjde, nasbírá klády a složí je u Marty; součet klád se zachová',()=>{const s=mk({stock:0}),before=total(s),c=ctx(s);const m=run(s,c,400);
 a.equal(total(s),before);a.ok(stockOf(s)>0,'Marta má přinesené klády');a.ok(s.d2.piles.some(p=>p<6),'hromady ubyly');a.equal(s.inv.klady,0,'hráči se nic nepřipsalo');a.ok(m.work.today<=W.DAY_CAP);});
test('Denní strop: za den nepřinese víc než DAY_CAP a nezabere všechny hromady',()=>{const s=mk({stock:0}),c=ctx(s);run(s,c,4000);a.equal(stockOf(s)+s.inv.klady+s.d2.community.members[0].carry,W.DAY_CAP);a.equal(s.d2.piles.reduce((x,y)=>x+y,0),18-W.DAY_CAP);});
test('Bez Marty/kozlíku složí klády hráči na hromadu u dílny (ne do stocku) a nic se neztratí',()=>{const s=mk({stock:0,saw:false}),c=ctx(s);const b=total(s);run(s,c,400);a.equal(total(s),b);a.ok(s.inv.klady>0);a.equal(s.d2.stock,0);});
test('Noc přeruší práci: náklad zůstane členovi (nezmizí, nezdvojí se) a ráno se složí',()=>{const s=mk({stock:0}),c=ctx(s),m=s.d2.community.members[0],b=total(s);
 let n=0;while(!(m.work&&m.work.ph==='cut'&&m.carry===1)&&n++<2000)W.step(s,m,c,.5);a.equal(m.carry,1);
 c.night=true;for(let i=0;i<20;i++)W.step(s,m,c,.5);a.equal(total(s),b);a.ok(m.carry<=1);
 const day=JSON.parse(JSON.stringify(s));K.migrate(day);W.migrate(day);a.equal(total(day),b,'reload nezmění součet');
 s.day++;c.night=false;run(s,c,600);a.equal(total(s),b);a.equal(m.carry,0);});
test('Reload uprostřed sběru: JSON + migrace zachová náklad, hromady ani zásoby se nezduplikují',()=>{const s=mk({stock:0}),c=ctx(s),m=s.d2.community.members[0],b=total(s);
 let n=0;while(m.carry<1&&n++<2000)W.step(s,m,c,.5);let r=JSON.parse(JSON.stringify(s));K.migrate(r);W.migrate(r);a.equal(total(r),b);a.equal(r.d2.community.members[0].carry,m.carry);
 const rm=r.d2.community.members[0],c2=ctx(r);for(let i=0;i<600;i++)W.step(r,rm,c2,.5);a.equal(total(r),b);});
test('Krysa u hromady práci zastaví, hromada se pro dnešek vyloučí a nic se neztratí',()=>{const s=mk({stock:0}),c=ctx(s,{rats:[[5.2,3.4]]}),b=total(s),m=run(s,c,300);a.equal(s.d2.piles[0],6);a.equal(total(s),b);a.ok(s.d2.piles[1]<6||s.d2.piles[2]<6,'šel jinam');a.notEqual(m.work.ph,'cut');});
test('Dohasínající den (dayFrac) novou cestu nezačne, rozdělaný náklad donese',()=>{const s=mk({stock:0}),c=ctx(s,{dayFrac:.9}),m=run(s,c,100);a.equal(total(s),18);a.equal(m.carry,0);a.deepEqual(s.d2.piles,[6,6,6]);});
test('Prázdné hromady: nic nedělá a nespadne (členu se vrátí běžné chování)',()=>{const s=mk({piles:[0,0,0],stock:0}),c=ctx(s),m=s.d2.community.members[0];a.equal(W.step(s,m,c,.5),false);});
test('Jiný člen (Věra) nepracuje',()=>{const s=mk();s.d2.community.members[0].id='vera';a.equal(W.step(s,s.d2.community.members[0],ctx(s),.5),false);});
test('Migrace: poškozený náklad/stav se zahodí, platný zůstane, nic se nepřipisuje; stará hra bez polí funguje',()=>{
 const s=mk();const m=s.d2.community.members[0];m.carry=-3;m.work={ph:'cut',pile:99,today:1,day:4};W.migrate(s);a.equal(m.carry,undefined);a.equal(m.work,undefined);
 m.carry=1;m.work={ph:'drop',pile:0,today:1,day:4,t:0};m.level=1;W.migrate(s);a.equal(m.carry,1);a.equal(m.work.ph,'drop');
 m.carry='x';m.work={ph:'zlo'};W.migrate(s);a.equal(m.carry,undefined);a.equal(m.work,undefined);
 const old=mk();W.migrate(old);a.equal(old.d2.community.members[0].work,undefined);});
test('Community.migrate nechá carry a work platného člena (whitelist je nezahodí)',()=>{const s=mk();const m=s.d2.community.members[0];m.carry=2;m.work={ph:'drop',pile:1,today:2,day:4,t:0};const r=JSON.parse(JSON.stringify(s));K.migrate(r);a.equal(r.d2.community.members[0].carry,2);a.equal(r.d2.community.members[0].work.ph,'drop');});
test('Jirka zachová index staré hromady po migraci a umí pracovat i s novým indexem',()=>{
 const s=mk({piles:[0,0,0],stock:0}),m=s.d2.community.members[0];m.work={ph:'out',pile:2,today:0,day:4,t:0};C.migrate(s);W.migrate(s);a.equal(m.work.pile,2);
 s.d2.piles=[0,0,0,0,0,6];m.work=undefined;const c=ctx(s,{logs:C.logPiles,approach:i=>[C.logPiles[i][0]-.5,C.logPiles[i][2]]});const before=total(s);run(s,c,600);a.ok(s.d2.piles[5]<6);a.equal(total(s),before);
});
test('Ráno Jirka nepřičte virtuální klády: skutečnou práci dělá member-work',()=>{const s=mk({rest:0});s.stage2='d4rest';s.d2.clock=0;const b=s.inv.klady;const msgs=K.morning(s);a.equal(s.inv.klady,b);a.ok(!msgs.some(t=>/Jirka/.test(t)));});
