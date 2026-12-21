// Trámový editor – první řez: kotvy na kmenech, náhled, délka/max délka, cena, zamítnutí, stavba, odebrání, uložení, staré savy.
// Trám NENÍ pochozí plošina (podlaha/zábradlí/střecha jsou další etapa); žádné výpočty nosnosti.
// node --test spikes/prvni-noc/beams.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),B=require('./base-layout.js'),T=require('./beams.js');
const mk=(extra={},inv={})=>({day:5,stage2:'d5day',inv:{klady:10,prkna:5,hrebiky:10,kabel:0,...inv},d2:{...C.fresh(),deck2:true,playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,...extra}});
const ids=s=>T.anchors(s).map(x=>x.id);
test('Kotvy: pevné, na kmenech skutečných plošin (osa z base-layout), jména česky; západní/daleký/pěstební až po lávce; odemčeno od 4. dne',()=>{
 const s=mk();a.ok(ids(s).includes('beam:main-low')&&ids(s).includes('beam:main-high')&&ids(s).includes('beam:west')&&ids(s).includes('beam:far')&&ids(s).includes('beam:garden'));
 for(const x of T.anchors(s)){const d=Math.hypot(x.pos[0]-x.tree[0],x.pos[2]-x.tree[1]);a.ok(d>.3&&d<1,`${x.id} u kmene ${d.toFixed(2)}`);a.match(x.label,/smrk|kmen/i);a.ok(Number.isFinite(x.pos[1]));
  const dk=Object.values(B.decks).find(q=>q.tree&&Math.hypot(q.tree[0]-x.tree[0],q.tree[1]-x.tree[1])<.05),mid=require('./tree-registry.js').fixed().find(q=>Math.hypot(q.x-x.tree[0],q.z-x.tree[1])<.05);a.ok(dk||mid,'strom musí skutečně růst v lese');}
 a.ok(!ids(mk({bridgeWest:false})).includes('beam:west'));a.ok(!ids(mk({bridgeFar:false})).includes('beam:far'));a.ok(!ids(mk({bridgeEast:false})).includes('beam:garden'));
 const early=mk();early.day=3;a.deepEqual(ids(early),[],'před 4. dnem nic');a.match(T.check(early,{op:'build',a:'beam:main-high',b:'beam:west'}).reason,/dn/i);
});
test('Náhled: délka, max délka, cena (klády podle délky + 2 hřebíky), nic se neutratí; příliš dlouhý i příliš krátký i stejná kotva jsou zamítnuty s důvodem',()=>{
 const s=mk();const r=T.check(s,{op:'build',a:'beam:main-high',b:'beam:west'});a.ok(r.ok,r.reason);a.ok(r.length>3&&r.length<=T.MAX_LEN);a.equal(r.maxLength,T.MAX_LEN);
 a.deepEqual(r.cost,{klady:Math.max(1,Math.ceil(r.length/2)),hrebiky:2});a.ok(r.points.length>=2);a.deepEqual([s.inv.klady,s.inv.hrebiky],[10,10]);a.deepEqual(s.d2.beams||[],[]);
 const far=T.check(s,{op:'build',a:'beam:main-high',b:'beam:garden'});a.equal(far.ok,false);a.match(far.reason,/delší než/);a.ok(far.length>T.MAX_LEN);
 a.equal(T.check(s,{op:'build',a:'beam:west',b:'beam:west'}).ok,false);a.equal(T.check(s,{op:'build',a:'beam:west',b:'beam:zzz'}).ok,false);
 a.ok(T.MAX_LEN>=6&&T.MAX_LEN<=12);
});
test('Zamítnutí kvůli průchodnosti: trám nesmí vést skrz žebřík/lávku ani v chodné výšce přes palubu',()=>{
 const s=mk();let blocked=0,ok=0;const A=T.anchors(s);for(const x of A)for(const y of A){if(x.id>=y.id)continue;const r=T.check(s,{op:'build',a:x.id,b:y.id});if(r.ok)ok++;else if(/žebřík|lávk|palub|průchod/i.test(r.reason))blocked++;}
 a.ok(ok>=3,'některé trámy jsou hratelné: '+ok);a.ok(blocked>=1,'aspoň jeden pár je zamítnut pro průchod');
 for(const x of A)for(const y of A){if(x.id>=y.id)continue;const r=T.check(s,{op:'build',a:x.id,b:y.id});if(r.ok){const dist=T.clearance(r.points);a.ok(dist>=T.CLEAR-1e-6,`${x.id}-${y.id} odstup ${dist}`);}}
});
test('Chybí materiál: důvod říká kolik; po doplnění jde; stavba spotřebuje přesně cenu a trám zůstane v d2.beams; žádný zdroj nejde do mínusu',()=>{
 const s=mk({},{klady:0,hrebiky:1});const r=T.check(s,{op:'build',a:'beam:main-high',b:'beam:west'});a.equal(r.ok,false);a.match(r.reason,/Chybí/);a.match(r.reason,/klád/);a.match(r.reason,/hřebík/);a.equal(T.apply(s,{op:'build',a:'beam:main-high',b:'beam:west'}).ok,false);a.deepEqual([s.inv.klady,s.inv.hrebiky,(s.d2.beams||[]).length],[0,1,0]);
 s.inv.klady=10;s.inv.hrebiky=10;const ok=T.check(s,{op:'build',a:'beam:main-high',b:'beam:west'});const b=T.apply(s,{op:'build',a:'beam:main-high',b:'beam:west'});a.ok(b.ok);
 a.deepEqual([s.inv.klady,s.inv.hrebiky],[10-ok.cost.klady,10-ok.cost.hrebiky]);a.equal(s.d2.beams.length,1);a.deepEqual(s.d2.beams[0].cost,ok.cost);a.match(s.d2.beams[0].id,/^t\d+$/);
 a.match(T.check(s,{op:'build',a:'beam:west',b:'beam:main-high'}).reason,/už|stejn/i,'duplicita (i v opačném pořadí)');
});
test('Odebrání: vrátí všechny klády, hřebíky ne (ohnou se); dvakrát nejde; zásoby nikdy nezdvojí; neznámý trám zamítnut',()=>{
 const s=mk();const r=T.apply(s,{op:'build',a:'beam:main-high',b:'beam:west'});const id=r.id,cost=s.d2.beams[0].cost;const k=s.inv.klady,h=s.inv.hrebiky;
 const pv=T.check(s,{op:'remove',id});a.ok(pv.ok);a.deepEqual(pv.refund,{klady:cost.klady,hrebiky:0});a.match(pv.text,/hřebíky se ohnou|hřebík/i);
 a.ok(T.apply(s,{op:'remove',id}).ok);a.deepEqual([s.inv.klady,s.inv.hrebiky,s.d2.beams.length],[k+cost.klady,h,0]);a.equal(T.apply(s,{op:'remove',id}).ok,false);a.equal(s.inv.klady,k+cost.klady);a.equal(T.check(s,{op:'remove',id:'t99'}).ok,false);
});
test('Limit počtu trámů a sériová čísla se neopakují po odebrání',()=>{
 const s=mk({},{klady:200,hrebiky:200});const A=T.anchors(s);let n=0;const ids2=[];for(const x of A)for(const y of A){if(x.id>=y.id)continue;if(T.apply(s,{op:'build',a:x.id,b:y.id}).ok){n++;}}
 a.ok(n>=1);const first=s.d2.beams[0].id;T.apply(s,{op:'remove',id:first});const r=T.apply(s,{op:'build',a:s.d2.beams[0]?s.d2.beams[0].a:'beam:west',b:'beam:far'});
 const all=s.d2.beams.map(b=>b.id);a.equal(new Set(all).size,all.length,'ID jsou jedinečná');a.ok(!all.includes(first)||r.id===first===false);a.ok(T.MAX_BEAMS>=4);
 const t=mk({},{klady:999,hrebiky:999});t.d2.beams=Array.from({length:T.MAX_BEAMS},(_,i)=>({id:'t'+(i+1),a:'beam:west',b:'beam:far',len:4,cost:{klady:2,hrebiky:2}}));t.d2.beamSerial=T.MAX_BEAMS;a.match(T.check(t,{op:'build',a:'beam:main-high',b:'beam:west'}).reason,/nejvýš|limit/i);
});
test('Uložení a migrace: JSON round-trip beze změny; starý save bez trámů nic nepřidá; poškozená data pryč bez NaN a záporných; osiřelý trám vrátí klády jednou; idempotence',()=>{
 const s=mk();T.apply(s,{op:'build',a:'beam:main-high',b:'beam:west'});const j=JSON.parse(JSON.stringify(s));T.migrate(j);T.migrate(j);a.deepEqual(j.d2.beams,s.d2.beams);a.equal(j.inv.klady,s.inv.klady);
 const old=mk();delete old.d2.beams;const before=JSON.stringify(old.inv);T.migrate(old);a.deepEqual(old.d2.beams,[]);a.equal(JSON.stringify(old.inv),before);
 const bad=mk({},{klady:1});bad.d2.beams=[null,{id:'t1',a:'beam:west',b:'beam:far',len:NaN,cost:{klady:-2,hrebiky:'x'}},{id:'t2',a:'beam:west',b:'beam:far',len:4.2,cost:{klady:2,hrebiky:2}},{id:'t2',a:'beam:west',b:'beam:far',len:4.2,cost:{klady:2,hrebiky:2}},{id:'t3',a:'beam:zzz',b:'beam:far',len:3,cost:{klady:3,hrebiky:2}},{id:'t4',a:'beam:far',b:'beam:far',len:3,cost:{klady:1,hrebiky:2}}];
 T.migrate(bad);a.deepEqual(bad.d2.beams.map(b=>b.id),['t2'],'platný zůstal jen jeden');a.equal(bad.inv.klady,1+3,'osiřelý t3 vrátil 3 klády, nikdy záporně');T.migrate(bad);a.equal(bad.inv.klady,4);
 for(const b of bad.d2.beams)for(const v of [b.len,b.cost.klady,b.cost.hrebiky])a.ok(Number.isFinite(v)&&v>=0);
 const lost=mk({},{klady:10});T.apply(lost,{op:'build',a:'beam:main-high',b:'beam:west'});lost.inv.klady=0;const paid=lost.d2.beams[0].cost.klady;lost.d2.bridgeWest=false;T.migrate(lost);a.equal(lost.d2.beams.length,0);a.equal(lost.inv.klady,paid);
});
test('Trám není plošina: nic v pravidlech nemění kolize, chůzi ani nábytek (žádné obstacles/rects), jen údaj pro scénu',()=>{
 const s=mk();const f=JSON.stringify(C.furnitureView(s,'workshop'));T.apply(s,{op:'build',a:'beam:main-high',b:'beam:west'});a.equal(JSON.stringify(C.furnitureView(s,'workshop')),f);a.equal(T.walkable,false);a.match(T.NOTE,/není pochozí/);
 const v=T.view(s);a.equal(v.length,1);a.ok(v[0].from.every(Number.isFinite)&&v[0].to.every(Number.isFinite)&&v[0].len>0);
});
