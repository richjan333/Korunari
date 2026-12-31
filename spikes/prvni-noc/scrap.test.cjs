// Šrot u cesty ke kůlně (opakovatelný dobrovolný zdroj hřebíků/součástek/plachet) a večerní světlušky. Čistá pravidla, deterministická simulace dní.
// FIXTURE v simulaci: stav se skládá ručně a dny se přepínají zápisem s.day (nejde o přirozený průchod hrou).
// node --test spikes/prvni-noc/scrap.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),S=require('./scrap.js');
const mk=(day=5,extra={},inv={})=>({day,stage2:`d${day}day`,sytost:100,zdravi:60,inv:{klady:0,prkna:0,konzervy:0,brambory:0,voda:0,osivo:0,hrebiky:0,...inv},d2:{...C.fresh(),shed:true,shedCanvas:true,...extra}});
const ids=s=>S.status(s).map(x=>x.id);
test('Místa leží na trase ke kůlně (bez stromů v okolí 2,3 m), rostou do vzdálenosti, jména česky',()=>{
 a.equal(S.SITES.length,3);let last=0;const R=C.routes.shed;
 for(const x of S.SITES){a.match(x.name,/\S+ \S+/);const dist=Math.hypot(x.pos[0],x.pos[2]);a.ok(dist>last,'vzdálenější místo');last=dist;
  const dd=Math.min(...R.map(p=>Math.hypot(p[0]-x.pos[0],p[1]-x.pos[2])));a.ok(dd<.2,`${x.id} na trase (${dd.toFixed(2)})`);a.equal(x.pos[1],0);}
});
test('Blízké místo od 3. dne, ostatní po nalezení kůlny od 5. dne; starý stav funguje',()=>{
 a.deepEqual(ids(mk(2)),[]);a.deepEqual(ids(mk(4)),['near']);a.deepEqual(ids(mk(5,{shed:false})),['near']);a.equal(ids(mk()).length,3);
 const s=mk();a.equal(s.d2.scrap,undefined);a.equal(S.check(s,'near').ok,true);a.equal(s.d2.scrap,undefined,'kontrola nic nezapisuje');
 a.equal(S.check(mk(2),'near').ok,false);a.match(S.check(mk(5,{shed:false}),'mid').reason,/kůln/i);a.equal(S.check(s,'xx').ok,false);
});
test('Přesná ekonomika: žádný zdroj mimo tabulku, cena = sytost, denní limit 1× za místo, uložení v d2.scrap',()=>{
 const s=mk();const t0=JSON.stringify(s.inv);const r=S.apply(s,'near');a.ok(r.ok);
 const L=S.lootFor('near',5);a.equal(s.inv.hrebiky,L.hrebiky||0);a.equal(s.inv.soucastky||0,L.soucastky||0);a.equal(s.inv.plachty||0,L.plachty||0);
 for(const k of ['klady','prkna','konzervy','brambory','voda','osivo'])a.equal(s.inv[k],0,k+' beze změny');a.ok(L.hrebiky>=2);
 a.equal(s.sytost,100-S.HUNGER_COST);a.deepEqual(s.d2.scrap,{day:5,found:{near:true}});
 const again=S.apply(s,'near');a.equal(again.ok,false);a.match(again.reason,/dnes|zítra|prohled/i);a.equal(s.inv.hrebiky,L.hrebiky,'podruhé nic');
 a.equal(S.status(s).find(x=>x.id==='near').done,true);a.equal(S.status(s).find(x=>x.id==='mid').done,false);
});
test('Denní obnova: nový den = všechna místa znovu, předchozí den nic nenasčítá; 20 dní deterministicky, součty odpovídají tabulce',()=>{
 const s=mk(5);let total={hrebiky:0,soucastky:0,plachty:0},banked=0; // FIXTURE: hřebíky se každý den odloží do regálu (batoh má strop 3 kg)
 for(let day=5;day<25;day++){s.day=day;s.stage2=`d${day}day`;s.sytost=100;for(const x of S.SITES){const r=S.apply(s,x.id);a.ok(r.ok,`${day}/${x.id}`);const L=S.lootFor(x.id,day);for(const k of Object.keys(total))total[k]+=L[k]||0;}
  a.ok(S.status(s).every(x=>x.done));a.equal(S.apply(s,'far').ok,false);banked+=s.inv.hrebiky;s.inv.hrebiky=0;s.inv.srot=0;}
 a.equal(banked,total.hrebiky);a.equal(s.inv.soucastky||0,total.soucastky);a.equal(s.inv.plachty||0,total.plachty);
 a.ok(total.hrebiky>=20*7&&total.hrebiky<=20*12,'hřebíky '+total.hrebiky);a.ok(total.soucastky>=3&&total.soucastky<=10,'součástky '+total.soucastky);a.ok(total.plachty>=22&&total.plachty<=25,'plachty '+total.plachty);
 const x=mk(7),y=mk(7);S.apply(x,'far');S.apply(y,'far');a.deepEqual(x.inv,y.inv,'deterministické podle dne');
});
test('Zamítnutí: hlad, plný batoh, noc, odpočinek, mrtvý hráč; zamítnutí nic nestrhne ani nezapíše',()=>{
 const hungry=mk();hungry.sytost=S.HUNGER_COST+S.MIN_SYTOST-1;const r1=S.apply(hungry,'mid');a.equal(r1.ok,false);a.match(r1.reason,/hlad/i);a.equal(hungry.d2.scrap,undefined);
 const full=mk(5,{},{konzervy:7,hrebiky:3});const r2=S.apply(full,'near');a.equal(r2.ok,false);a.match(r2.reason,/batoh/i);a.equal(full.inv.hrebiky,3);
 const night=mk();night.stage2='d5night';a.equal(S.check(night,'near').ok,false);a.match(S.check(night,'near').reason,/den|noc/i);
 const rest=mk();rest.stage2='d5rest';a.equal(S.check(rest,'near').ok,false);const dead=mk();dead.d2dead=3;a.equal(S.check(dead,'near').ok,false);
});
test('Hranice a poškozená data: migrate vyčistí nesmysly, nepřepíše platné, neztratí zdroje; nafouklé hodnoty nic nepřipíšou',()=>{
 for(const bad of [null,5,'x',[],{day:'a',found:1},{day:5,found:[]},{day:-3,found:{near:true}},{day:5.5,found:{near:true}},{day:5,found:{evil:true,near:'ano'}}]){const s=mk(5,{scrap:bad},{hrebiky:3});S.migrate(s);const sc=s.d2.scrap;a.ok(sc===undefined||(Number.isInteger(sc.day)&&sc.day>=0&&sc.found&&!Array.isArray(sc.found)&&Object.keys(sc.found).every(k=>S.SITES.some(x=>x.id===k)&&sc.found[k]===true)),JSON.stringify(bad));a.equal(s.inv.hrebiky,3);}
 const ok=mk(5,{scrap:{day:5,found:{near:true}}});S.migrate(ok);a.deepEqual(ok.d2.scrap,{day:5,found:{near:true}});
 const old=mk(6,{scrap:{day:5,found:{near:true,mid:true,far:true}}});S.migrate(old);a.equal(S.status(old).every(x=>!x.done),true,'zítřejší stav z minulého dne = nové místo');
 const future=mk(5,{scrap:{day:9,found:{near:true}}});S.migrate(future);a.equal(future.d2.scrap,undefined,'den z budoucnosti se zahodí (jinak by blokoval)');
 const none={day:5,inv:{},d2:null};S.migrate(none);a.deepEqual(S.status(none),[]);a.equal(S.apply(none,'near').ok,false);a.equal(S.apply(mk(),'near'+'').ok,true);
 const nan=mk();nan.inv.hrebiky=NaN;a.equal(S.apply(nan,'near').ok,true);a.ok(Number.isFinite(nan.inv.hrebiky));
});
test('Save/load: JSON round trip zachová denní stav; po načtení stejný den = bez dalšího nálezu (žádný reload exploit)',()=>{
 const s=mk();S.apply(s,'near');const l=JSON.parse(JSON.stringify(s));S.migrate(l);a.equal(S.apply(l,'near').ok,false);a.equal(l.inv.hrebiky,s.inv.hrebiky);a.equal(S.apply(l,'mid').ok,true);
});
test('Světlušky: jen večer (noc) každý 3. den od 5., jednou za noc, léčí zdraví ke stropu, nic nemaže; stará data bez pole fine',()=>{
 const n=(day)=>({...mk(day),stage2:`d${day}night`});
 a.equal(S.glow(n(5)).available,true);a.equal(S.glow(n(6)).available,false);a.equal(S.glow(n(8)).available,true);a.equal(S.glow(mk(5)).available,false,'ve dne ne');a.equal(S.glow(n(4)).available,false);
 const s=n(5);s.zdravi=40;const inv0=JSON.stringify(s.inv),r=S.watch(s);a.ok(r.ok);a.equal(s.zdravi,S.GLOW_HEAL+40>100?100:40+S.GLOW_HEAL);a.equal(JSON.stringify(s.inv),inv0);a.deepEqual(s.d2.glow,{day:5,seen:1});
 a.equal(S.watch(s).ok,false);a.equal(S.glow(s).available,false);
 s.day=8;s.stage2='d8night';s.zdravi=99;a.ok(S.watch(s).ok);a.equal(s.zdravi,100);a.deepEqual(s.d2.glow,{day:8,seen:2});
 const bad=n(11);bad.d2.glow={day:'x',seen:-4};S.migrate(bad);a.equal(bad.d2.glow,undefined);const huge=n(11);huge.d2.glow={day:11,seen:1e12};S.migrate(huge);a.ok(huge.d2.glow.seen<=9999);
});
test('Příležitost v menu (Campaign.opportunities): šrot a světlušky se objeví až po odemčení a ukazují zbývající místa',()=>{
 a.ok(!C.opportunities(mk(2)).some(o=>o.id==='scrap'));a.ok(C.opportunities(mk(3)).some(o=>o.id==='scrap'));const s=mk();const o=C.opportunities(s).find(x=>x.id==='scrap');a.ok(o&&o.optional);a.match(o.detail,/3 ze 3|zbývá 3|3 místa/i);
 S.apply(s,'near');a.match(C.opportunities(s).find(x=>x.id==='scrap').detail,/2/);
});
