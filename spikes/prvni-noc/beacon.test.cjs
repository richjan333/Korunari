// Signální světlo: pravidla kapitoly. node --test beacon.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');
const C=require('./campaign.js'),B=require('./base-layout.js'),W=require('./wires.js'),K=require('./community.js'),S=require('./beacon.js');
const mk=(inv={})=>({day:6,stage2:'d6day',sytost:80,zdravi:80,inv:{klady:4,prkna:8,hrebiky:6,soucastky:2,plachty:1,kabel:99,...inv},
 d2:{...C.fresh(),marta:{here:true,level:2},clock:20,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,deck2:true,martaBedMoved:true,
  playerDeck:true,barrel:true,bucket:true,shed:true,shedCanvas:true,dynamo:true,wheel:true}});
function place(s,type){const st=s.d2.furnishing.stock;st[type]=(st[type]||0)+1;const dk=B.decks.workshop;
 for(let c=0;c<Math.floor((dk.rect[2]-dk.rect[0])/.5);c++)for(let r=0;r<Math.floor((dk.rect[3]-dk.rect[1])/.5);r++)for(const rot of [0,1]){
  const res=C.applyFurniture(s,{op:'place',type,deck:'workshop',col:c,row:r,rot});if(res.ok)return s.d2.furnishing.items.at(-1).id;}
 throw new Error('nejde položit '+type);}
function wireUp(s){const lamp=place(s,'lamp'),bat=place(s,'battery');
 for(const [x,y] of [['wheel','lamp:'+lamp],['wheel','battery:'+bat]]){const r=W.apply(s,{op:'connect',a:x,b:y});a.ok(r.ok,r.reason);}
 s.d2.energy={charge:{[bat]:100}};return {lamp,bat};}
const nextDay=(s,fed=true)=>{if(fed)K.foodServe(s,'marta');s.day++;s.stage2=`d${s.day}day`;return S.morning(s);};
const atStage=(stage)=>{const s=mk();const n=wireUp(s);for(const op of ['plan','mast','reflector'].slice(0,stage))a.ok(S.apply(s,op).ok,op);return {s,...n};};
const lit=()=>{const r=atStage(3);nextDay(r.s);nextDay(r.s);a.equal(r.s.d2.beacon.stage,4);return r;};

test('před 6. dnem, bez kola nebo kůlny nic nejde',()=>{
 for(const change of [s=>s.day=5,s=>s.d2.wheel=false,s=>s.d2.shed=false]){const s=mk();change(s);a.equal(S.next(s),null);a.equal(S.apply(s,'plan').ok,false);a.equal(s.d2.beacon,undefined);}
 for(const s of [undefined,{},{d2:{}},{day:9}]){a.equal(S.next(s),null);a.equal(S.check(s,'light').ok,false);S.status(s);S.morning(s);S.migrate(s);S.ensure(s);}
});
test('ceny jsou atomické a nic se nekoupí dvakrát',()=>{
 const s=mk({klady:3});a.ok(S.apply(s,'plan').ok);a.equal(S.apply(s,'plan').ok,false);
 const before=JSON.stringify(s);a.equal(S.apply(s,'mast').ok,false);a.equal(JSON.stringify(s),before);
 s.inv.klady=4;a.ok(S.apply(s,'mast').ok);a.deepEqual([s.inv.prkna,s.inv.klady,s.inv.hrebiky],[0,0,0]);a.equal(S.apply(s,'mast').ok,false);
 a.equal(S.apply(s,'reflector').ok,false,'bez lampy a baterie');a.deepEqual([s.inv.soucastky,s.inv.plachty],[2,1]);
 wireUp(s);s.inv.prkna=0;a.ok(S.apply(s,'reflector').ok);a.deepEqual([s.inv.soucastky,s.inv.plachty],[0,0]);a.equal(s.d2.beacon.stage,3);a.equal(S.apply(s,'reflector').ok,false);
});
test('next() po krocích, po dokončení navazuje přístav',()=>{
 const s=mk({prkna:0,klady:0,hrebiky:0,soucastky:0,plachty:0});a.equal(S.next(s).key,'beaconPlan');S.apply(s,'plan');
 a.equal(S.next(s).key,'scrap:near','hřebíky jsou na šrotu');a.match(S.next(s).text,/Marta/);Object.assign(s.inv,{prkna:8,klady:4,hrebiky:6});a.equal(S.next(s).key,'beacon');S.apply(s,'mast');
 a.match(S.next(s).text,/baterie.*lampa|lampa/);wireUp(s);Object.assign(s.inv,{soucastky:2,plachty:1});a.equal(S.next(s).key,'beacon');S.apply(s,'reflector');
 a.equal(S.next(s).key,null);nextDay(s);nextDay(s);a.equal(S.next(s).key,'beacon');a.equal(S.status(s).ready,true);
 S.apply(s,'light');a.equal(S.next(s).key,null);nextDay(s);a.match(S.next(s).text,/Přístav v korunách/);a.equal(S.status(s).done,true);
});
test('klidné ráno se počítá jednou denně a chyba ho vynuluje',()=>{
 const {s}=atStage(3);nextDay(s);a.equal(s.d2.beacon.calm,1);a.equal(S.morning(s),null);a.equal(s.d2.beacon.calm,1);
 nextDay(s,false);a.equal(s.d2.beacon.calm,0);nextDay(s);s.sytost=49;nextDay(s);a.equal(s.d2.beacon.calm,0);s.sytost=50;
 nextDay(s);nextDay(s);a.equal(s.d2.beacon.stage,4);
});
test('rozsvícení odmítne noc, náboj 89, zhasnutou lampu a běžící pokus; bere přesně 90',()=>{
 const {s,bat,lamp}=lit(),e=s.d2.energy.charge;e[bat]=100;
 s.stage2=`d${s.day}night`;a.equal(S.apply(s,'light').ok,false);s.stage2=`d${s.day}day`;
 e[bat]=89;a.equal(S.apply(s,'light').ok,false);a.equal(e[bat],89);e[bat]=100;
 const wires=s.d2.wires;s.d2.wires=wires.filter(w=>w.b!=='lamp:'+lamp);a.equal(S.apply(s,'light').ok,false);s.d2.wires=wires;
 a.ok(S.apply(s,'light').ok);a.equal(e[bat],10);a.equal(s.d2.beacon.attempt.day,s.day);
 e[bat]=100;a.equal(S.apply(s,'light').ok,false);a.equal(e[bat],100);
});
test('sytá osada: signál dostane odpověď',()=>{
 const {s}=lit();S.apply(s,'light');a.equal(S.morning(s),null,'ne hned týž den');const r=nextDay(s);
 a.deepEqual(r,{ok:true,text:'Na východě třikrát bliklo světlo. Les odpověděl.'});a.equal(s.d2.beacon.doneDay,s.day);a.equal(S.morning(s),null);a.equal(S.apply(s,'light').ok,false);
});
test('hladové ráno: neúspěch a nový pokus; odchod hlady se počítá',()=>{
 const {s,bat}=lit();S.apply(s,'light');let r=nextDay(s,false);a.equal(r.ok,false);a.match(r.text,/hladová/);
 let b=s.d2.beacon;a.deepEqual([b.tries,b.attempt,b.doneDay,b.last.ok],[1,null,null,false]);
 s.d2.energy.charge[bat]=95;a.ok(S.apply(s,'light').ok);K.ensure(s).foodAbsent=['jirka'];a.equal(nextDay(s).ok,false);
 s.d2.energy.charge[bat]=95;a.ok(S.apply(s,'light').ok);a.equal(nextDay(s).ok,true,'dávno odešlý už nevadí');
});
test('JSON a migrace: idempotentní, ořízne nesmysly, nepřidá zásoby, starý save beze změny',()=>{
 const {s}=lit();S.apply(s,'light');const t=JSON.parse(JSON.stringify(s));S.migrate(t);a.deepEqual(t.d2.beacon,s.d2.beacon);
 const old=mk();const before=JSON.stringify(old);S.migrate(old);a.equal(JSON.stringify(old),before);
 for(const junk of [null,7,'x',[],{stage:99,calm:-3,attempt:{day:999},tries:'a',last:5,doneDay:999,seen:'ano'}]){
  const x=mk();x.d2.beacon=junk;const inv=JSON.stringify(x.inv);S.migrate(x);const once=JSON.stringify(x.d2.beacon);S.migrate(x);
  a.equal(JSON.stringify(x.d2.beacon),once);a.equal(JSON.stringify(x.inv),inv);a.equal(x.d2.beacon.attempt,null);a.equal(x.d2.beacon.doneDay,null);a.ok(x.d2.beacon.stage<=4);}
});

const havenState=()=>{const {s,bat}=lit();s.d2.energy.charge[bat]=120;a.ok(S.apply(s,'light').ok);a.ok(nextDay(s).ok);a.ok(s.d2.beacon.doneDay);return s;};
const fillPeople=s=>{const c=K.ensure(s);c.members=['jirka','vera','hruby','x'].map(id=>({id}));};
const feedAll=s=>{const c=K.ensure(s);c.foodServed=c.foodServed||{};for(const id of ['marta',...c.members.map(m=>m.id)])c.foodServed[id]=s.day;};
test('přístav: začíná až po epilogu, potřebuje lidi, lampy a tři klidná rána po sobě',()=>{
 a.equal(S.haven(mk()),null);const s=havenState();a.match(S.next(s).text,/2\/6 lidí/);a.ok(K.ensure(s).nextArrival<=s.day+1,'světlo přivede další lidi hned');
 fillPeople(s);a.match(S.next(s).text,/lamp/);for(let i=0;i<2;i++){const l=place(Object.assign(s,{inv:{...s.inv,prkna:9,hrebiky:9}}),'lamp');s.inv.kabel=99;const r=W.apply(s,{op:'connect',a:'wheel',b:'lamp:'+l});a.ok(r.ok,r.reason);}
 a.match(S.next(s).text,/klidná rána 0\/3/);
 const day=()=>{feedAll(s);s.day++;s.stage2=`d${s.day}day`;s.sytost=80;return S.morning(s);};
 day();day();a.equal(s.d2.beacon.haven.calm,2);s.day++;a.equal(S.morning(s).ok,false,'hlad řadu přeruší');a.equal(s.d2.beacon.haven.calm,0);
 day();const once=JSON.stringify(s.d2.beacon);a.equal(S.morning(s),null);a.equal(JSON.stringify(s.d2.beacon),once,'jednou za den');day();a.ok(day().ok);
 a.equal(s.d2.beacon.haven.doneDay,s.day);a.equal(S.next(s),null);
 const t=JSON.parse(JSON.stringify(s));S.migrate(t);a.deepEqual(t.d2.beacon,s.d2.beacon);
});
test('rada: finále má přednost před záhonkem, jen když je zásoba jídla; na stožár pošle pro prkna i klády',()=>{
 const s=mk({prkna:0,klady:0,brambory:5});Object.assign(s.d2,{garden:true,planted:true,harvested:false,grow:1,cans:true,collector:true,shelf1:true,piles:[6,6,6],store:{shelf1:{pecene:1}}});
 a.equal(C.next(s).key,'beaconPlan');s.inv.brambory=0;a.equal(C.next(s).key,'harvest','bez zásob napřed jídlo');
 s.inv.brambory=5;a.ok(S.apply(s,'plan').ok);a.match(C.next(s).text,/stožár chybí prkna/);
 s.inv.prkna=8;s.inv.klady=0;a.equal(C.next(s).key,'wood');s.inv.klady=4;a.equal(C.next(s).key,'beacon');});

test('chybí hřebíky: rada vede na dnes neprobraný šrot, po probrání dál a nakonec bez značky',()=>{
 const X=require('./scrap.js'),s=mk({hrebiky:2});a.ok(S.apply(s,'plan').ok);let t=S.next(s);a.equal(t.key,'scrap:near');a.equal(t.op,'mast');a.match(t.text,/Rezavý plot/);
 a.ok(X.apply(s,'near').ok);s.inv.hrebiky=2;a.equal(S.next(s).key,'scrap:mid');
 a.ok(X.apply(s,'mid').ok);a.ok(X.apply(s,'far').ok);s.inv.hrebiky=2;t=S.next(s);a.equal(t.key,null);a.match(t.text,/hřebíky 2\/6/);
 s.inv.hrebiky=6;a.equal(S.next(s).key,'beacon');
});
test('rada k reflektoru vede lampou a baterií krok po kroku a počítá i jejich materiál',()=>{
 const s=mk({prkna:8,klady:4,hrebiky:6,soucastky:0,plachty:0});S.apply(s,'plan');S.apply(s,'mast');s.inv.prkna=0;
 let t=S.next(s);a.match(t.text,/1 prkno \+ 2 hřebíky \+ 2 součástky/);a.match(t.text,/hřebíky 0\/4/);a.match(t.text,/součástky 0\/4/);a.equal(t.planks,2);a.equal(t.key,'salvage');
 s.d2.salvaged=true;a.notEqual(S.next(s).key,'salvage');
 Object.assign(s.inv,{prkna:2,hrebiky:4,soucastky:4,plachty:1});s.d2.queue=['make:lamp','make:battery'];a.match(S.next(s).text,/lampu Marta vyrábí.*baterii Marta vyrábí/);
 s.d2.queue=[];s.d2.furnishing.stock.lamp=1;a.match(S.next(s).text,/lampa je hotová: polož ji/);
 const lamp=place(s,'lamp');a.match(S.next(s).text,/nesvítí.*od dynama/);a.ok(W.apply(s,{op:'connect',a:'wheel',b:'lamp:'+lamp}).ok);
 const bat=place(s,'battery');a.match(S.next(s).text,/baterie stojí bez kabelu/);a.doesNotMatch(S.next(s).text,/lampa/);
 a.ok(W.apply(s,{op:'connect',a:'battery:'+bat,b:'lamp:'+lamp}).ok);a.equal(S.next(s).key,'beacon');
});
test('klidná rána říkají jménem, kdo nejedl, a kolik máš sytosti',()=>{
 const {s}=atStage(3);a.match(S.next(s).text,/Dnes ještě nejedli: Marta\./);K.foodServe(s,'marta');a.match(S.next(s).text,/Dnes už jedli všichni/);
 s.d2.community.foodServed={};s.sytost=40;const r=nextDay(s,false);a.match(r.text,/nedostali jídlo: Marta; tvoje sytost je 40 %/);
});
