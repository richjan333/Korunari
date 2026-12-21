// Marta nesmí stát na přední zakázce bez materiálu (plachta): přeskočí ji, vysvětlí co chybí, udělá dosažitelnou a vrátí se.
// node --test spikes/prvni-noc/marta-blocked.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),Com=require('./community.js');
const mk=(inv={},extra={})=>({day:5,stage2:'d5day',zdravi:100,sytost:80,inv:{klady:0,prkna:0,konzervy:0,brambory:0,hrebiky:0,soucastky:0,plachty:0,...inv},
 d2:{...C.fresh(),clock:1,deck2:true,beds:true,saw:true,shelf1:true,shelf2:true,martaStool:true,martaChest:true,tarp:true,stock:0,planks:0,sawing:0,playerDeck:true,marta:{here:true,level:2},store:{},...extra}});
const run=(s,steps=400,dt=.5)=>{for(let i=0;i<steps;i++){if(!s.d2.job){const k=C.martaProject(s);if(k)C.beginMarta(s,k);}C.tick(s,dt,true);}};
const sum=(s,k)=>(s.inv[k]||0)+Object.values(s.d2.store||{}).reduce((t,x)=>t+(x?.[k]||0),0);
const clone=o=>JSON.parse(JSON.stringify(o));

test('Přední zakázka čeká na plachtu: Marta neblokuje, udělá židli, střecha zůstane první ve frontě',()=>{
 const s=mk({klady:4,prkna:8});a.ok(C.assign(s,'roofDeck:player'));a.ok(C.assign(s,'make:chair'));
 a.equal(C.martaProject(s),'make:chair','přeskočí zakázku bez plachty');
 run(s,60);a.equal(s.d2.furnishing.stock.chair,1,'židle hotová');a.equal(s.d2.roofs?.player,undefined);a.deepEqual(s.d2.queue,['roofDeck:player'],'čekající zůstala vpředu');
 a.equal(s.inv.klady,4,'klády nespotřebovány');
});
test('Vysvětlení: čeho a kolik chybí a odkud ho vzít (karta, i když Marta mezitím pracuje)',()=>{
 const s=mk({klady:4,prkna:8});C.assign(s,'roofDeck:player');C.assign(s,'make:chair');
 let n=C.martaNeeds(s);a.equal(n.key,'roofDeck:player');a.equal(n.ok,false);const r=n.rows.find(x=>x.key==='plachty');a.deepEqual([r.need,r.have,r.short],[1,0,1]);
 a.match(n.text,/Chybí 1 plachta/);a.match(n.text,/kůln|šrot/i,'řekne odkud');a.doesNotMatch(n.text,/nepotřebuje/);
 C.beginMarta(s,C.martaProject(s));n=C.martaNeeds(s);a.equal(n.state,'job');a.equal(n.waiting.length,1);a.equal(n.waiting[0].key,'roofDeck:player');a.match(n.waiting[0].text,/Chybí 1 plachta/);a.match(n.text,/čeká/i);
 const q=C.queueStatus(s);a.equal(q[0].key,'roofDeck:player');a.equal(q[0].blocked,true);a.match(q[0].status,/plachta/);a.equal(q[1].status,'Marta staví');
});
test('Po doplnění plachty se Marta vrátí k čekající střeše a spotřebuje přesně cenu (1× plachta, 2 klády, 2 prkna)',()=>{
 const s=mk({klady:4,prkna:8});C.assign(s,'roofDeck:player');C.assign(s,'make:chair');run(s,60);
 const before={klady:sum(s,'klady'),prkna:sum(s,'prkna'),plachty:sum(s,'plachty')};s.inv.plachty=1;
 a.equal(C.martaProject(s),'roofDeck:player');run(s,60);
 a.equal(s.d2.roofs.player,true);a.deepEqual(s.d2.queue,[]);a.deepEqual([before.klady-sum(s,'klady'),before.prkna-sum(s,'prkna'),1-sum(s,'plachty')],[2,2,1+0],'bez zdvojení');
 const t=clone(s);run(s,60);a.deepEqual([s.inv,s.d2.store,s.d2.roofs,s.d2.queue,s.d2.furnishing.stock],[t.inv,t.d2.store,t.d2.roofs,t.d2.queue,t.d2.furnishing.stock],'po dokončení se nic dalšího nespotřebuje (idempotence)');
});
test('Pořadí = preference hráče: když je materiál na obě, jde první zakázka první',()=>{
 const s=mk({klady:4,prkna:8,plachty:1});C.assign(s,'roofDeck:player');C.assign(s,'make:chair');a.equal(C.martaProject(s),'roofDeck:player');
});
test('Čekající zakázka nerezervuje materiál: Marta udělá další, a pak se vrátí ke střeše',()=>{
 const s=mk({klady:2,prkna:3});C.assign(s,'roofDeck:player');C.assign(s,'make:table');// střecha 2 klády+2 prkna+plachta; stůl 3 prkna
 a.equal(C.martaProject(s),'make:table','stůl má k dispozici přesně tři prkna');a.match(C.martaNeeds(s).text,/Chybí 1 plachta/);
 run(s,60);a.equal(s.d2.furnishing.stock.table,1);a.equal(s.inv.prkna,0);a.deepEqual(s.d2.queue,['roofDeck:player']);
 s.inv.plachty=1;a.equal(C.martaProject(s),null,'střecha nyní čeká na nová prkna');s.inv.prkna=2;a.equal(C.martaProject(s),'roofDeck:player');run(s,60);a.equal(s.d2.roofs.player,true);a.equal(s.inv.plachty,0);
});
test('Nedostatek všeho: Marta nic nezačne, nic se nespotřebuje, karta vypíše všechny chybějící položky',()=>{
 const s=mk({klady:0,prkna:1});C.assign(s,'roofDeck:player');C.assign(s,'make:chair');const b=clone(s);
 a.equal(C.martaProject(s),null);run(s,60);a.deepEqual(s.inv,b.inv);a.deepEqual(s.d2.queue,b.d2.queue);
 const n=C.martaNeeds(s);a.match(n.text,/plachta/);a.match(n.text,/klády|klád/);
});
test('Materiál z regálu u Marty se počítá i pro střechu; plachta jen z batohu',()=>{
 const s=mk({},{store:{shelf2:{klady:2,prkna:2}}});C.assign(s,'roofDeck:player');a.equal(C.martaProject(s),null);s.inv.plachty=1;a.equal(C.martaProject(s),'roofDeck:player');
 run(s,60);a.equal(s.d2.roofs.player,true);a.deepEqual(s.d2.store.shelf2,{klady:0,prkna:0});a.equal(s.inv.plachty,0);
});
test('Zrušení čekající zakázky a nepřípustná střecha (žebřík) nezablokují frontu a důvod je v kartě',()=>{
 const s=mk({klady:4,prkna:8,plachty:1},{upperBuild:{ladder:true}});C.assign(s,'roofDeck:player');C.assign(s,'make:chair');
 const pr=C.martaProject(s);a.equal(pr,'make:chair');a.match(C.martaNeeds(s).text,/žebřík/,'bez práce: karta říká proč první nejde');C.beginMarta(s,pr);a.match(C.martaNeeds(s).waiting[0].text,/žebřík/);
 const u=mk({klady:4,prkna:8});C.assign(u,'roofDeck:player');C.cancel(u,'roofDeck:player');a.deepEqual(u.d2.queue,[]);
});
test('Starý save: rozdělaná fronta bez nových polí funguje; hra do savu nic nového nepřidá',()=>{
 const s=mk({klady:4,prkna:8});s.d2.queue=['roofDeck:player','make:chair'];const keys=Object.keys(s.d2).sort().join();C.martaProject(s);C.martaNeeds(s);C.queueStatus(s);a.equal(Object.keys(s.d2).sort().join(),keys);
 const m=C.migrate?JSON.parse(JSON.stringify(s)):s;a.deepEqual(m.d2.queue,['roofDeck:player','make:chair']);
});
test('Jirka (komunita) + nosič: ranní bonus se nezapočítá dvakrát a čekající zakázka nespotřebuje nic navíc',()=>{
 const s=mk({klady:2,prkna:8});C.assign(s,'roofDeck:player');C.assign(s,'make:chair');
 const t0={klady:sum(s,'klady'),prkna:sum(s,'prkna')};run(s,60);
 a.equal(t0.prkna-sum(s,'prkna'),2,'jen židle');a.equal(t0.klady,sum(s,'klady'));
 Com.ensure(s).members.push({id:'jirka',bed:null});const k0=sum(s,'klady');if(Com.morning)Com.morning(s);const gain=sum(s,'klady')-k0;a.ok(gain<=1,'Jirka přidá max. 1 kládu');
 s.inv.plachty=1;const k1=sum(s,'klady'),p1=sum(s,'prkna');run(s,60);a.equal(s.d2.roofs.player,true);a.equal(k1-sum(s,'klady'),2);a.equal(p1-sum(s,'prkna'),2);
});
