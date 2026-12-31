// Materiál pro Martiny zakázky: batoh + regál u Marty (a jen on), transakčně, bez duplicity a ztráty.
// node --test spikes/prvni-noc/marta-materials.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),S=require('./stocks.js');
const mk=(inv={},extra={})=>({day:4,stage2:'d4day',zdravi:100,sytost:80,inv:{klady:0,prkna:0,konzervy:0,brambory:0,hrebiky:0,soucastky:0,...inv},
 d2:{...C.fresh(),clock:1,deck2:true,beds:true,saw:true,shelf1:true,shelf2:true,martaStool:true,martaChest:true,tarp:true,stock:0,planks:0,sawing:0,marta:{here:true,level:2},store:{},...extra}});
const clone=o=>JSON.parse(JSON.stringify(o));
// Marta bez grafiky: spustí zakázku a tikne hrou.
const run=(s,steps=400)=>{for(let i=0;i<steps;i++){if(!s.d2.job){const k=C.martaProject(s);if(k)C.beginMarta(s,k);}C.tick(s,.5,true);}};
const planks=s=>({inv:s.inv.prkna||0,shelf2:s.d2.store?.shelf2?.prkna||0,shelf1:s.d2.store?.shelf1?.prkna||0});
// Součet všeho, co se smí pohybovat: nesmí vzniknout ani zmizet nic mimo cenu stavby.
const total=(s,k)=>(s.inv[k]||0)+Object.values(s.d2.store||{}).reduce((t,st)=>t+(st?.[k]||0),0);

test('Prkna v regálu u Marty stačí na její zakázku: spotřebují se z regálu, batoh zůstane',()=>{
 const s=mk({},{store:{shelf2:{prkna:5}},shelf1:false});a.ok(C.assign(s,'shelf1'));
 a.equal(C.martaProject(s),'shelf1','prkna jen v regálu u Marty zakázku odemknou');a.ok(C.beginMarta(s,'shelf1'));
 run(s,10);a.equal(s.d2.shelf1,true);a.deepEqual(planks(s),{inv:0,shelf2:3,shelf1:0});a.deepEqual(s.d2.queue,[]);
});
test('Smíšený zdroj: nejdřív regál u Marty, zbytek z batohu; nic navíc a nic méně',()=>{
 const s=mk({prkna:4},{store:{shelf2:{prkna:1}}});a.ok(C.assign(s,'bridgeEast'));a.equal(C.martaProject(s),'bridgeEast');
 const t0=total(s,'prkna');run(s,20);a.equal(s.d2.bridgeEast,true);a.deepEqual(planks(s),{inv:0,shelf2:0,shelf1:0});a.equal(t0-total(s,'prkna'),5);
 const u=mk({prkna:9},{store:{shelf2:{prkna:2}},shelf1:false});C.assign(u,'shelf1');run(u,10);a.deepEqual(planks(u),{inv:9,shelf2:0,shelf1:0},'regál u Marty se vybere první');
});
test('Oddělené sklady: regál v dílně (shelf1), přístavba ani cizí regál Martě materiál nedají',()=>{
 const s=mk({},{store:{shelf1:{prkna:9,klady:9},annexShelf:{prkna:9}},shelf2:true,shelf1:true});s.d2.shelf1=false;
 C.assign(s,'shelf1');a.equal(C.martaProject(s),null);a.equal(C.canMarta(s,'shelf1'),false);run(s,40);a.equal(s.d2.shelf1,false);a.deepEqual(planks(s),{inv:0,shelf2:0,shelf1:9});
 const m=C.martaNeeds(s);a.equal(m.ok,false);a.equal(m.rows[0].have,0);a.equal(m.rows[0].short,2);
});
test('Hráč si sám staví jen z batohu: prkna v regálu u Marty jeho stavbu neodemknou',()=>{
 const s=mk({},{store:{shelf2:{prkna:20}},shelf1:false});a.equal(C.can(s,'bridgeEast'),false);a.equal(C.begin(s,'bridgeEast'),false);a.equal(C.begin(s,'shelf1'),false);a.equal(s.d2.store.shelf2.prkna,20);
});
test('Vyrobený regál na Martině plošině se počítá, vyrobený regál na jiné plošině ne',()=>{
 const s=mk({},{playerDeck:true,shelf1:false});const f=s.d2.furnishing;
 const put=(deck)=>{f.stock.shelf=1;for(let c=0;c<8;c++)for(let r=0;r<8;r++){const x=C.checkFurniture(s,{op:'place',type:'shelf',deck,col:c,row:r,rot:0});if(x.ok)return C.applyFurniture(s,{op:'place',type:'shelf',deck,col:c,row:r,rot:0}).id;}return null;};
 const idP=put('player');a.ok(idP);s.d2.store={[idP]:{prkna:9}};a.equal(C.martaPool(s,'prkna').length,0,'regál na hráčově plošině není Martin');a.equal(C.canMarta(s,'shelf1'),false);
 s.d2.shelf2=false;const idM=put('marta');a.ok(idM);s.d2.store={[idM]:{prkna:3}};a.deepEqual(C.martaPool(s,'prkna').map(x=>[x.id,x.n]),[[idM,3]]);
 C.assign(s,'shelf1');run(s,10);a.equal(s.d2.shelf1,true);a.equal(s.d2.store[idM].prkna,1);
});
test('Nedostatek: nic se nespotřebuje, zakázka čeká, stav říká co chybí a odkud se bere',()=>{
 const s=mk({prkna:1},{store:{shelf2:{prkna:2}},shelf1:false});C.assign(s,'bridgeEast');a.equal(C.martaProject(s),null);const before=clone(s);run(s,60);a.deepEqual(s.inv,before.inv);a.deepEqual(s.d2.store,before.d2.store);a.equal(s.d2.bridgeEast,false);a.deepEqual(s.d2.queue,['bridgeEast']);
 const m=C.martaNeeds(s);a.equal(m.key,'bridgeEast');a.equal(m.ok,false);const r=m.rows[0];a.deepEqual([r.key,r.need,r.inv,r.shelf,r.have,r.short],['prkna',5,1,2,3,2]);a.deepEqual(r.shelves.map(x=>[x.id,x.n]),[['shelf2',2]]);a.match(m.text,/Marta potřebuje/);a.match(m.text,/5 prken/);a.match(m.text,/1 v batohu/);a.match(m.text,/2 v regálu u Marty/);a.match(m.text,/Chybí 2 prkna/);
 s.inv.prkna=3;a.equal(C.martaNeeds(s).ok,true);a.equal(C.martaProject(s),'bridgeEast');
});
test('Materiál zmizí uprostřed práce: stavba se nedokončí, nic nejde do záporu ani se nevytvoří',()=>{
 const s=mk({},{store:{shelf2:{prkna:2}},shelf1:false});C.assign(s,'shelf1');a.ok(C.beginMarta(s,'shelf1'));s.d2.store.shelf2.prkna=0;C.tick(s,5,true);
 a.equal(s.d2.job,null);a.equal(s.d2.shelf1,false);a.deepEqual(planks(s),{inv:0,shelf2:0,shelf1:0});a.deepEqual(s.d2.queue,['shelf1']);
});
test('Zrušení zakázky během práce: nic se neodečte; po zrušení nezůstane nic rozdělaného',()=>{
 const s=mk({prkna:1},{store:{shelf2:{prkna:2}},shelf1:false});C.assign(s,'shelf1');a.ok(C.beginMarta(s,'shelf1'));C.tick(s,.3,true);a.ok(s.d2.job);C.cancel(s,'shelf1');
 a.equal(s.d2.job,null);a.deepEqual(planks(s),{inv:1,shelf2:2,shelf1:0});a.deepEqual(s.d2.queue,[]);C.tick(s,5,true);a.equal(s.d2.shelf1,false);a.deepEqual(planks(s),{inv:1,shelf2:2,shelf1:0});
});
test('Klády a hřebíky z regálu u Marty (louč 1 prkno + 1 kláda; lampa 1 prkno + 2 hřebíky), součástky jen z batohu',()=>{
 const s=mk({},{store:{shelf2:{prkna:1,klady:1,hrebiky:2}},wheel:true});a.ok(C.assign(s,'make:torch'));run(s,40);a.equal(s.d2.furnishing.stock.torch,1);a.deepEqual(s.d2.store.shelf2,{prkna:0,klady:0,hrebiky:2});
 const t=mk({},{store:{shelf2:{prkna:2,hrebiky:2,soucastky:9}},wheel:true});a.ok(C.assign(t,'make:battery'));a.equal(C.martaProject(t),null,'součástky se z regálu nebrat (do regálu nejdou)');t.inv.soucastky=2;t.inv.hrebiky=0;
 run(t,40);a.equal(t.d2.furnishing.stock.battery,1);a.deepEqual([t.inv.soucastky,t.inv.hrebiky,t.d2.store.shelf2.hrebiky,t.d2.store.shelf2.prkna],[0,0,0,1]);
});
test('Objednávka nábytku (designér → výroba → instalace) čerpá z regálu u Marty právě jednou',()=>{
 const s=mk({},{store:{shelf2:{prkna:5}}});s.d2.furnishing.stock={};const spot=(()=>{for(let c=0;c<6;c++)for(let r=0;r<6;r++)if(C.checkFurniture(s,{op:'order',type:'chair',deck:'workshop',col:c,row:r,rot:0}).ok)return {col:c,row:r};})();a.ok(spot);
 a.ok(C.applyFurniture(s,{op:'order',type:'chair',deck:'workshop',...spot,rot:0}).ok);run(s,3000);
 a.equal(s.d2.furnishing.items.filter(i=>i.type==='chair').length,1,'jedna židle');a.deepEqual(planks(s),{inv:0,shelf2:3,shelf1:0});a.equal(s.d2.furnishing.orders.length,0);
});
test('Osobní stavby Marty (stolička, truhla) a automatické střechy sahají jen do batohu – regál u Marty zůstane hráči',()=>{
 const s=mk({prkna:3},{store:{shelf2:{prkna:50}},martaStool:false,martaChest:false});run(s,60);a.equal(s.d2.martaStool,false);a.equal(s.d2.store.shelf2.prkna,50);a.equal(s.inv.prkna,3);
});
test('Save/load uprostřed práce i po ní: stejný výsledek, žádná duplicita prken',()=>{
 const s=mk({prkna:1},{store:{shelf2:{prkna:2}},shelf1:false});C.assign(s,'shelf1');C.beginMarta(s,'shelf1');C.tick(s,.4,true);
 const t=clone(s);C.tick(s,5,true);C.tick(t,5,true);a.deepEqual(clone(t),clone(s));a.deepEqual(planks(s),{inv:1,shelf2:0,shelf1:0});
 const u=clone(s);run(u,100);a.deepEqual(planks(u),planks(s));a.equal(u.d2.shelf1,true);
});
test('Plný batoh (3 kg konzerv): prkna se do něj z regálu stejně vrátí (nejsou součástí váhy), konzervy jen kolik se vejde; Marta s plným batohem staví dál',()=>{
 const s=mk({konzervy:7},{store:{shelf2:{prkna:4,konzervy:6}},shelf1:false});a.equal(C.pack.over(s.inv),false);
 a.equal(C.unstash(s,'shelf2','konzervy'),0,'plný batoh nic nepřibere');a.equal(s.d2.store.shelf2.konzervy,6);
 C.assign(s,'shelf1');run(s,10);a.equal(s.d2.shelf1,true);a.equal(s.inv.konzervy,7);a.equal(s.d2.store.shelf2.konzervy,6);a.equal(s.d2.store.shelf2.prkna,2);
 a.equal(C.unstash(s,'shelf2','prkna'),2);a.equal(s.inv.prkna,2);
});
test('Cena v tabulce odpovídá skutečnému odečtu každého Martina projektu (žádný skrytý rozdíl)',()=>{
 for(const k of Object.keys(C.projects)){if(k==='install'||!C.projectCost)continue;
  const s=mk({prkna:50,klady:50,hrebiky:50,soucastky:50,plachty:5,srot:50},{wheel:true,shelf1:false,shelf2:false,bridgeEast:false,garden:false,cover:false,tarp:true,soil:true});s.d2.store={};if(k.startsWith('roofDeck:'))Object.assign(s.d2,{deck2:true,playerDeck:true,bridgeWest:true,bridgeFar:true}); // střecha jde jen na STOJÍCÍ plošinu (dřív se queued střecha nikdy nedokončila a nic neodečetla)
  const i0=clone(s.inv);if(k.startsWith('make:'))a.deepEqual(C.projectCost(k),C.catalog[k.slice(5)].cost);
  s.d2.queue=[k];s.d2.job={key:k,time:0,duration:1,actor:'marta',personal:false};
  C.tick(s,2,true);const used={};for(const key of Object.keys(i0))if(s.inv[key]!==i0[key])used[key]=i0[key]-s.inv[key];
  a.deepEqual(used,Object.fromEntries(Object.entries(C.projectCost(k)).filter(([,n])=>n>0)),k);}
 a.ok(C.projectCost);
});
test('Staré savy: bez obsahu regálu nebo bez d2.store se chová jako dřív a nic nepadá',()=>{
 for(const store of [undefined,null,{},{shelf2:null},{shelf2:{prkna:'x',klady:-3}}]){const s=mk({prkna:2},{store,shelf1:false});if(store===undefined)delete s.d2.store;C.assign(s,'shelf1');a.equal(C.martaProject(s),'shelf1');run(s,10);a.equal(s.d2.shelf1,true);a.equal(s.inv.prkna,0);}
 const u=mk({},{shelf1:false});delete u.d2.store;C.assign(u,'shelf1');a.equal(C.martaProject(u),null);a.equal(C.martaNeeds(u).ok,false);
});
test('Přehled zásob: prkna v regálech jsou použitelná pro Martu, pro tvé stavby jen ta u tebe',()=>{
 const s=mk({prkna:1},{store:{shelf1:{prkna:4},shelf2:{prkna:3,klady:2,konzervy:5}}});s.world=require('./platforms.js').fresh();C.syncFixtures(s);a.equal(C.shelves(s).length,2);const o=S.overview(s),r=o.rows.find(x=>x.key==='prkna');
 a.equal(r.usable,1,'pro tvé stavby');a.equal(r.martaUsable,8,'pro Martu: batoh + všechny dosažitelné regály');a.equal(r.total,8);a.match(o.note,/Marta/);a.match(o.note,/všech regálů/i);
});
test('martaNeeds: bez zakázky null; s aktivní prací popisuje právě ji; fronta jen první položku; bez prken v ceně (instalace) nic nechybí',()=>{
 const s=mk({prkna:9},{shelf1:false});a.equal(C.martaNeeds(s),null);C.assign(s,'shelf1');const m=C.martaNeeds(s);a.equal(m.state,'queue');a.equal(m.key,'shelf1');a.equal(m.ok,true);
 C.beginMarta(s,'shelf1');a.equal(C.martaNeeds(s).state,'job');
});
