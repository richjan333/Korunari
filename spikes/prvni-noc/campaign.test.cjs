const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js');
const TD=require('./tree-decks.js');
const setup=()=>({day:2,stage2:'d2day',zdravi:100,sytost:75,inv:{klady:0,prkna:0,konzervy:0,brambory:0},d2:{...C.fresh(),marta:{here:false,level:0},stock:0,planks:0,sawing:0}});
test('Stavba přijme jen jednu zakázku a dokončí ji až po animaci i při soumraku',()=>{const s=setup();s.d2.tarp=true;s.inv.klady=2;s.d2.clock=44.9;a.ok(C.begin(s,'roof'));a.equal(C.begin(s,'roof'),false);C.tick(s,.3,true);a.equal(s.d2.cover,false);C.tick(s,2,true);a.equal(s.stage2,'d2night');a.equal(s.d2.cover,true);a.equal(s.inv.klady,0);});
test('Oheň je volitelný, bez něj Marta nepřijde; noc a třetí den přesto nastanou',()=>{const s=setup();C.tick(s,120,true);a.equal(s.stage2,'d2night');a.equal(s.d2.marta.here,false);C.use(s,'sleep');C.tick(s,3,true);a.equal(s.day,3);a.ok(s.zdravi<100);a.ok(s.d2.fatigue>0);a.equal(s.d2.wet,true);});
test('Marta staví a řeže; střecha a postele ochrání druhou noc',()=>{const s=setup();a.equal(C.use(s,'fire'),false);C.use(s,'stones');C.use(s,'tarp');s.inv.klady=8;a.equal(C.use(s,'fire'),true);a.equal(s.d2.marta.here,true);a.equal(C.use(s,'roof'),true);s.d2.marta.level=1;C.tick(s,2,true);a.equal(s.d2.saw,true);C.use(s,'logs');C.tick(s,3,true);a.equal(s.d2.beds,true);C.tick(s,100,true);C.use(s,'sleep');C.tick(s,3,true);a.equal(s.zdravi,100);a.equal(s.d2.fatigue,0);a.equal(s.d2.wet,false);});
test('Třetí den: konzervy, dvě samostatné police, záhon pouze s plošinou a hlínou',()=>{const s=setup();s.day=3;s.stage2='d3day';s.inv.prkna=16;a.equal(C.use(s,'garden'),false);a.equal(C.use(s,'shelf2'),false);a.equal(C.use(s,'bridgeEast'),false);C.use(s,'cans');a.equal(s.inv.konzervy,3);a.equal(C.use(s,'cans'),false);s.d2.deck2=true;C.use(s,'shelf2');C.use(s,'shelf1');a.equal(C.use(s,'shelf1'),false);a.ok(C.use(s,'bridgeEast'));a.equal(C.use(s,'garden'),false);C.use(s,'soil');a.equal(C.use(s,'garden'),true);});
const withDeck=()=>{const s=setup();Object.assign(s,{day:3,stage2:'d3day'});Object.assign(s.d2,{deck2:true,beds:true,saw:true});Object.assign(s.d2.marta,{here:true,level:2});return s;};
test('Vlastní plošina stojí čtyři prkna, stávající postel není třeba vyrábět znovu',()=>{const s=withDeck();s.inv.prkna=4;a.ok(C.begin(s,'playerDeck'));C.tick(s,3,true);a.equal(s.d2.playerDeck,true);a.equal(s.d2.beds,true);a.equal(s.inv.prkna,0);a.equal(C.begin(s,'playerDeck'),false);});
test('Pěstební plošina má nástup z dílny a záhon nad zemí',()=>{a.equal(C.sites.bridgeEast[1],2.96);a.ok(C.sites.garden[1]>2.96);});
test('Zakázku lze zadat bez prken; má přednost a chrání prkna před vybavením',()=>{const s=withDeck();a.equal(C.assign(s,'garden'),false);a.ok(C.assign(s,'bridgeEast'));a.equal(C.assign(s,'bridgeEast'),false);s.inv.prkna=2;a.equal(C.martaProject(s),null);s.inv.prkna=8;a.equal(C.martaProject(s),'bridgeEast');a.ok(C.beginMarta(s,'bridgeEast'));a.equal(C.use(s,'bridgeEast'),false);C.tick(s,2.7,true);a.equal(s.d2.bridgeEast,true);a.equal(s.d2.gardenDeck,true);a.equal(s.inv.prkna,3);a.equal(C.martaProject(s),null);});
test('Marta staví jen odemčené vybavení ze skutečného přebytku a osobní stavbu lze přerušit',()=>{const s=withDeck();s.inv.prkna=6;a.equal(C.can(s,'martaStool'),false);a.equal(C.martaProject(s),'shelf2');a.ok(C.beginMarta(s,'shelf2'));a.ok(C.assign(s,'shelf1'));a.equal(s.d2.job,null);a.equal(s.inv.prkna,6);a.equal(C.martaProject(s),'shelf1');C.cancel(s,'shelf1');a.ok(C.beginMarta(s,'shelf2'));C.tick(s,2,true);a.equal(s.inv.prkna,4);a.equal(C.martaProject(s),null);s.inv.prkna=7;a.equal(C.martaProject(s),'martaStool');});
const toDay=(s,n)=>{s.day=n;s.stage2=`d${n}day`;s.d2.clock=0;return s;};
test('Volitelné příležitosti čtvrtého dne sledují skutečný stav a nic nevynucují',()=>{const s=toDay(setup(),4),before=JSON.stringify(s);
 const goals=C.opportunities(s);a.ok(goals.length>=3);a.ok(goals.every(g=>g.optional===true));
 a.equal(goals.find(g=>g.id==='water').done,false);a.equal(JSON.stringify(s),before);
 Object.assign(s.d2,{barrel:true,collector:true});a.equal(C.opportunities(s).find(g=>g.id==='water').done,true);
});
const sleepThrough=s=>{C.tick(s,C.dayLength(s.day,true)+1,true);a.equal(s.stage2,`d${s.day}night`);a.ok(C.use(s,'sleep'));C.tick(s,3,true);};
test('Třetí den končí nocí; stavby i prázdný inventář přejdou do 4. dne',()=>{const s=toDay(setup(),3);s.d2.deck2=true;s.d2.beds=true;a.equal(C.can(s,'brook'),false);sleepThrough(s);a.equal(s.day,4);a.equal(s.stage2,'d4day');a.equal(s.d2.deck2,true);a.equal(s.inv.prkna,0);a.equal(s.d2.clock,0);});
test('Den 4: sběrač jen se sudem z potoka, potok jako alternativa, zálivka spotřebuje vodu, noční déšť naplní sběrač',()=>{const s=toDay(setup(),4);s.d2.cover=true;s.inv.prkna=2;a.equal(C.can(s,'shed'),false);a.equal(C.begin(s,'collector'),false);a.equal(C.can(s,'fetchStream'),false);
 a.ok(C.use(s,'brook'));a.equal(s.d2.barrel,true);a.equal(C.use(s,'brook'),false);a.ok(C.begin(s,'collector'));C.tick(s,2.1,true);a.equal(s.d2.collector,true);a.equal(s.inv.prkna,0);a.equal(C.can(s,'drawTank'),false);
 a.ok(C.use(s,'fetchStream'));a.equal(s.inv.voda,1);a.equal(C.use(s,'fetchStream'),false);a.equal(C.use(s,'waterGarden'),false);Object.assign(s.d2,{garden:true,planted:true});a.ok(C.use(s,'waterGarden'));a.equal(s.inv.voda,0);a.equal(s.d2.watered,true);
 sleepThrough(s);a.equal(s.day,5);a.equal(s.d2.tank,3);a.equal(s.d2.watered,false);a.ok(C.use(s,'drawTank'));a.equal(s.d2.tank,2);a.equal(s.inv.voda,1);});
test('Den 5: kůlna nevyžaduje vybavení dne 4, nález je jednorázový a spánek pokračuje do 6. dne',()=>{const s=toDay(setup(),5);a.ok(C.use(s,'shed'));a.deepEqual([s.inv.osivo,s.inv.hrebiky,s.d2.shed],[4,12,true]);a.equal(C.use(s,'shed'),false);sleepThrough(s);a.equal(s.stage2,'d6day');a.deepEqual([s.inv.osivo,s.inv.hrebiky],[4,12]);});
test('Deštivá noc promočí bez střechy i při okamžitém usnutí; suchá 3. noc ne',()=>{const s=toDay(setup(),2);C.tick(s,C.dayLength(2,true)+.01,true);a.ok(C.use(s,'sleep'));C.tick(s,3,true);a.equal(s.d2.wet,true);sleepThrough(s);a.equal(s.day,4);a.equal(s.d2.wet,false);});
test('Západní lávku nelze postavit starou zakázkou; daleká potřebuje dokončenou západní a hřebíky',()=>{const s=withDeck();s.day=2;s.stage2='d2day';s.inv.prkna=20;a.equal(C.can(s,'bridgeWest'),false);s.day=3;s.stage2='d3day';
 a.equal(C.can(s,'bridgeFar'),false);a.equal(C.begin(s,'bridgeWest'),false);a.equal(C.use(s,'bridgeWest'),false);a.equal(s.inv.prkna,20);s.d2.bridgeWest=true;a.equal(C.can(s,'bridgeFar'),false);s.inv.hrebiky=4;a.ok(C.begin(s,'bridgeFar'));C.tick(s,4,true);a.deepEqual([s.d2.bridgeFar,s.inv.prkna,s.inv.hrebiky],[true,14,0]);a.ok(C.begin(s,'bridgeEast'));});
test('Plachta a konzervy jsou daleko od žebříku (≥ 13 m)',()=>{for(const k of ['tarp','cans'])a.ok(Math.hypot(C.sites[k][0]+1.42,C.sites[k][2]-1.66)>=13,k);});
test('Batoh: drobné věci mají váhu, nad nosnost je hráč přetížený',()=>{const s=withDeck();Object.assign(s.inv,{konzervy:3,brambory:4,osivo:4,hrebiky:12,prkna:20,klady:5});
 a.equal(C.pack.load(s.inv).toFixed(2),'3.00');a.equal(C.pack.over(s.inv),false);s.inv.konzervy=5;a.equal(C.pack.over(s.inv),true);});
test('Regál: uložit z batohu a vzít zpět jen do nosnosti; bez postaveného regálu nic',()=>{const s=withDeck();Object.assign(s.inv,{konzervy:6,brambory:4});
 a.equal(C.stash(s,'shelf1','konzervy'),0);s.d2.shelf1=true;a.equal(C.stash(s,'shelf1','konzervy'),6);a.deepEqual([s.inv.konzervy,s.d2.store.shelf1.konzervy],[0,6]);
 a.equal(C.stash(s,'shelf1','prkna'),0,'prkna se do regálu nedávají');a.equal(C.stash(s,'shelf1','brambory'),4);
 s.inv.hrebiky=40;const got=C.unstash(s,'shelf1','konzervy');a.ok(got>=1&&got<6,'vezme jen co se vejde');a.equal(C.pack.over(s.inv),false);a.equal(s.d2.store.shelf1.konzervy,6-got);
 s.inv.hrebiky=0;C.unstash(s,'shelf1','konzervy');a.equal(s.d2.store.shelf1.konzervy,0);a.equal(s.inv.konzervy,6);});
test('Jídlo dokola: po sklizni jde záhonek znovu osázet (osivo, jinak brambora)',()=>{const s=withDeck();Object.assign(s.d2,{bridgeEast:true,garden:true,planted:true,grow:1,harvested:true});
 a.equal(C.can(s,'plant'),false,'bez sadby nic');s.inv.brambory=4;s.inv.osivo=1;a.ok(C.use(s,'plant'));a.deepEqual([s.inv.osivo,s.inv.brambory,s.d2.harvested,s.d2.grow],[0,4,false,0]);
 s.d2.harvested=true;a.ok(C.use(s,'plant'));a.equal(s.inv.brambory,3);});
test('Přes noc se hromady klád znovu naplní; když dojdou, průvodce neposílá k prázdné hromadě',()=>{const s=toDay(setup(),3);s.d2.piles=[0,0,0];s.d2.stones=true;a.equal(C.next(s).key,null);a.match(C.next(s).text,/došly/);sleepThrough(s);a.deepEqual(s.d2.piles,[6,6,6]);});
test('Průvodce: každý den dává další krok, nikdy nezůstane bez rady',()=>{
 const s=setup();a.equal(C.next(s).key,'stones');a.match(C.next(s).text,/nepovinné/);s.d2.stones=true;a.equal(C.next(s).key,'wood');s.inv.klady=1;a.equal(C.next(s).key,'fire');
 C.use(s,'fire');a.equal(C.next(s).key,'tarp','napřed sucho');C.use(s,'tarp');a.equal(C.next(s).key,'wood');s.inv.klady=2;a.equal(C.next(s).key,'roof');a.ok(C.use(s,'roof'));
 a.match(C.next(s).text,/kozlík/,'pak postele');s.inv.prkna=4;a.match(C.next(s).text,/staví postele/);s.d2.beds=true;s.inv.prkna=0;a.equal(C.next(s).key,'deck','teprve potom Martina plošina');s.d2.beds=false;
 const [x,y,z]=C.sites.deck;Object.assign(s,{x,y,z,level:1});
 a.ok(TD.applyMarta(s,{op:'rope'}).ok);a.ok(TD.applyMarta(s,{op:'plan',mode:'center',side:0,w:2.5,d:3}).ok);
 a.match(C.next(s).text,/kozlík/);s.d2.saw=true;s.d2.marta.level=1;a.equal(C.next(s).key,'wood');s.inv.klady=2;a.equal(C.next(s).key,'logs');
 s.sytost=20;s.inv.konzervy=1;a.match(C.next(s).text,/konzerv/);s.sytost=80;
 C.tick(s,200,true);a.equal(C.next(s).key,'sleep');
 const t=withDeck();Object.assign(t.d2,{firePit:true,stones:true,tarp:true,cover:true,cans:true});t.inv.klady=0;t.inv.prkna=0;
 a.equal(C.next(t).key,'wood');t.inv.klady=1;a.equal(C.next(t).key,'logs');t.inv.prkna=5;t.inv.klady=0;a.equal(C.next(t).key,'bridgeEast');
 toDay(t,4);a.equal(C.next(t).key,'brook');toDay(t,5);a.equal(C.next(t).key,'shed');
 t.zdravi=20;t.level=0;a.equal(C.next(t).key,'up');});
test('Smrt hladem nevrací hráče do nekonečné smyčky: průvodce ví o jídle ze záhonu i regálu',()=>{const s=withDeck();Object.assign(s.d2,{firePit:true,stones:true,cans:true,shelf1:true,store:{shelf1:{konzervy:2}}});s.sytost=10;
 a.equal(C.next(s).key,'shelf1');s.d2.store.shelf1.konzervy=0;Object.assign(s.d2,{garden:true,planted:true,grow:1});a.equal(C.next(s).key,'harvest');});
test('Průvodce: přetížený batoh pošle k regálu, jen když regál stojí',()=>{const s=withDeck();Object.assign(s.d2,{firePit:true,stones:true,tarp:true,cover:true,cans:true});s.inv.brambory=20;
 a.notEqual(C.next(s).key,'shelf1');s.d2.shelf1=true;a.equal(C.next(s).key,'shelf1');C.stash(s,'shelf1','brambory');a.notEqual(C.next(s).key,'shelf1');});
test('Průvodce: prázdný záhonek bez sadby v batohu pošle pro sadbu do regálu',()=>{const s=withDeck();Object.assign(s.d2,{firePit:true,stones:true,tarp:true,cover:true,cans:true,bridgeEast:true,garden:true,harvested:true,shelf1:true,store:{shelf1:{brambory:6}}});
 a.equal(C.next(s).key,'shelf1');a.match(C.next(s).text,/sadbu/);C.unstash(s,'shelf1','brambory');a.equal(C.next(s).key,'plant');});

const B=require('./base-layout.js');
test('Katalog: názvy, ceny, půdorysy, povolené plošiny a účinky',()=>{
 a.deepEqual(Object.values(C.catalog).filter(v=>!C.extraItems.includes(v.type)).map(({type,name,cost,cells,allowed,effect})=>[type,name,cost,cells,allowed,effect]),[
  ['cauldron','Kotlík',{},[1,1],['workshop','player','marta','west','far'],'cooking'],
  ['chair','Židle',{prkna:2},[1,1],['workshop','player','marta','west','far'],'rest'],
  ['table','Stůl',{prkna:3},[2,2],['workshop','player','marta','west','far'],'meal'],
  ['shelf','Regál',{prkna:2},[2,1],['workshop','player','marta','west','far'],'storage'],
  ['torch','Louč',{prkna:1,klady:1},[1,1],['workshop','garden','player','marta','west','far'],'light'],
  ['bed','Palanda',{prkna:5},[1,3],['workshop','player','marta','west','far'],'sleep'],
  ['arcbench','Lavice kolem kmene',{prkna:4},[3,3],['west','far'],'rest'],
  ['lamp','Elektrická lampa',{prkna:1,hrebiky:2},[1,1],['workshop','player','marta','west','far'],'light'],
  ['solar','Solární panel',{prkna:1,soucastky:2},[2,1],['workshop','player','marta','west','far'],'power'],
  ['turbine','Větrná turbína',{prkna:2,hrebiky:3,soucastky:3},[1,1],['workshop','player','marta','west','far'],'power'],
  ['battery','Baterie',{prkna:1,hrebiky:2,soucastky:2},[1,1],['workshop','player','marta','west','far'],'power'],
  ['planter','Záhonek',{prkna:2},[2,2],['garden'],'crop']]);
});
test('Přesunuté stavby mají cíle z layoutu a vlastní plošina potřebuje Martinu',()=>{const s=toDay(setup(),3);s.inv.prkna=5;
 a.equal(C.can(s,'playerDeck'),false);s.d2.deck2=true;a.equal(C.can(s,'playerDeck'),true);
 a.equal(C.labels.bridgeEast,'Postavit visutou lávku k pěstební plošině (5 prken)');
 a.deepEqual(C.sites.playerDeck,B.decks.player.ladder[0]);a.deepEqual(C.sites.bridgeEast,B.decks.garden.ladder[0]);
 for(const k of ['garden','plant','waterGarden'])a.deepEqual(C.sites[k],B.decks.garden.planterSite);
 toDay(s,2);a.equal(C.can(s,'bridgeEast'),false);
});
test('Výroba u Marty: denní podmínky, FIFO, jedna zakázka na druh a odečet až při dokončení',()=>{const s=withDeck(),f=s.d2.furnishing;
 toDay(s,2);a.equal(C.assign(s,'make:torch'),false);toDay(s,3);
 s.d2.deck2=false;a.equal(C.assign(s,'make:torch'),false);s.d2.deck2=true;
 s.d2.marta.here=false;a.equal(C.assign(s,'make:torch'),false);s.d2.marta.here=true;
 a.ok(C.assign(s,'make:torch'));a.ok(C.assign(s,'make:chair'));a.equal(C.assign(s,'make:torch'),false);
 a.deepEqual(s.d2.queue,['make:torch','make:chair']);s.inv.prkna=3;a.equal(C.martaProject(s),'make:chair','louč čeká na kládu (a rezervuje si prkno), Marta nestojí a dělá židli – viz marta-blocked.test.cjs');s.inv.prkna=1;a.equal(C.martaProject(s),null,'nic dosažitelného');s.inv.prkna=3;
 s.inv.klady=1;a.equal(C.martaProject(s),'make:torch');a.equal(C.begin(s,'make:torch'),false);a.equal(C.use(s,'make:torch'),false);
 a.equal(C.beginMarta(s,'make:chair'),false);a.ok(C.beginMarta(s,'make:torch'));C.tick(s,.5,true);
 a.deepEqual([s.inv.prkna,s.inv.klady,f.stock],[3,1,{}]);a.equal(C.assign(s,'make:torch'),false);
 C.tick(s,3,true);C.tick(s,3,true);a.deepEqual([s.inv.prkna,s.inv.klady,f.stock],[2,0,{torch:1}]);
 a.deepEqual(s.d2.queue,['make:chair']);a.ok(C.assign(s,'make:torch'));a.ok(C.beginMarta(s,'make:chair'));C.tick(s,3,true);
 a.deepEqual([s.inv.prkna,f.stock],[0,{torch:1,chair:1}]);
});
test('Zrušení, soumrak ani chybějící materiál nevytvoří kus a nic nestojí',()=>{const s=withDeck();s.inv.prkna=1;s.inv.klady=1;
 a.ok(C.assign(s,'make:torch'));a.ok(C.beginMarta(s,'make:torch'));C.cancel(s,'make:torch');C.tick(s,3,true);
 a.equal(s.d2.job,null);a.deepEqual(s.d2.queue,[]);a.ok(C.assign(s,'make:torch'));a.ok(C.beginMarta(s,'make:torch'));
 s.d2.clock=C.dayLength(s.day,true)-.2;C.tick(s,3,true);a.equal(s.stage2,'d3night');a.equal(s.d2.job,null);a.equal(C.assign(s,'make:chair'),false);
 a.deepEqual([s.inv.prkna,s.inv.klady,s.d2.furnishing.stock,s.d2.queue],[1,1,{},['make:torch']]);
 toDay(s,4);a.ok(C.beginMarta(s,'make:torch'));s.inv.klady=0;C.tick(s,3,true);
 a.deepEqual([s.inv.prkna,s.inv.klady,s.d2.furnishing.stock,s.d2.queue],[1,0,{},['make:torch']]);
});
test('Objednávka záhonku používá pevný projekt, hlínu a prkna, nikoli sklad',()=>{const s=withDeck();s.inv.prkna=2;
 a.equal(C.assign(s,'make:planter'),false);s.d2.bridgeEast=true;a.ok(C.assign(s,'make:planter'));a.equal(C.assign(s,'garden'),false);
 a.deepEqual(s.d2.queue,['garden']);a.equal(C.martaProject(s),null);s.d2.soil=true;
 a.equal(C.martaProject(s),'garden');a.ok(C.beginMarta(s,'make:planter'));C.tick(s,3,true);
 a.deepEqual([s.inv.prkna,s.d2.soil,s.d2.garden,s.d2.planted,s.d2.furnishing.stock],[0,false,true,true,{}]);
});
const withFurniture=()=>{const s=withDeck();Object.assign(s.d2,{playerDeck:true,bridgeEast:true,gardenDeck:true});return s;};
const place=(type,col,row,rot=0,deck='player')=>({op:'place',type,deck,col,row,rot});
test('Návrh odmítá mřížku, pevné rezervy, špatnou plošinu a chybějící sklad bez mutace',()=>{const s=withFurniture();s.d2.furnishing.stock.torch=1;
 for(const [cmd,reason] of [[place('torch',5,0),/mřížky/],[place('torch',1,-1),/mřížky/],[place('torch',1,0,4),/otočení/],
  [place('torch',0,1),/pevné/],[place('torch',4,0,0,'workshop'),/pevné/],[place('chair',0,0,0,'garden'),/nepatří/],
  [place('chair',1,0),/skladu/],[place('planter',4,0,0,'garden'),/volně/]]){
  const before=JSON.stringify(s),r=C.checkFurniture(s,cmd);a.equal(r.ok,false);a.match(r.reason,reason);
  a.deepEqual(C.applyFurniture(s,cmd),r);a.equal(JSON.stringify(s),before);
 }
 s.d2.playerDeck=false;a.match(C.checkFurniture(s,place('torch',1,0)).reason,/ještě nestojí/);
});
test('Přesun a rotace zohlední půdorys, vlastní kus a překryv; úklid vrátí kus do skladu',()=>{const s=withFurniture(),f=s.d2.furnishing;Object.assign(f.stock,{shelf:1,chair:1});
 const cmd=place('shelf',1,0,1);a.ok(C.checkFurniture(s,cmd).ok);a.deepEqual([f.serial,f.stock.shelf,f.items],[0,1,[]]);
 const sh=C.applyFurniture(s,cmd),ch=C.applyFurniture(s,place('chair',2,0));a.ok(sh.ok);a.ok(ch.ok);a.notEqual(sh.id,ch.id);
 a.match(C.checkFurniture(s,place('shelf',1,0,1)).reason,/jiný kus/);
 const move={op:'move',id:sh.id,col:1,row:0,rot:3};a.ok(C.applyFurniture(s,move).ok);
 a.match(C.applyFurniture(s,{...move,rot:0}).reason,/jiný kus/);a.equal(f.items[0].rot,3);
 a.ok(C.applyFurniture(s,{op:'remove',id:ch.id}).ok);a.ok(C.applyFurniture(s,{...move,rot:2}).ok);
 a.deepEqual([f.serial,f.stock,f.items[0].rot],[2,{shelf:0,chair:1},2]);
});
test('Pohled vrací natočený půdorys, střed a přístupový bod na správné plošině',()=>{const s=withFurniture();s.d2.furnishing.stock.shelf=1;
 const {id}=C.applyFurniture(s,place('shelf',1,0,1));const [v]=C.furnitureView(s,'player');
 a.deepEqual([v.id,v.type,v.y,v.rot],[id,'shelf',6.35,1]);
 a.deepEqual(v.aabb.map(n=>n.toFixed(2)),['-2.72','-4.55','-2.22','-3.55']);a.equal(v.x,-2.47);a.equal(v.z,-4.05);
 a.equal(v.site[0],v.x);a.equal(v.site[1],v.y);a.ok(v.site[2]>v.aabb[3]&&v.site[2]<B.decks.player.rect[3]);
 a.deepEqual(C.furnitureView(s,'garden'),[]);a.deepEqual(C.furnitureView(s,'neznámá'),[]);
});
test('Použití nábytku: denní odpočinek, bonus jídla, světlo bez účinku a regál s vlastním ID',()=>{const s=withFurniture(),f=s.d2.furnishing;
 Object.assign(f.stock,{chair:1,table:1,shelf:1,torch:1});
 const chair=C.applyFurniture(s,place('chair',1,0)),torch=C.applyFurniture(s,place('torch',0,0,0,'garden'));
 s.d2.fatigue=.25;a.ok(C.useFurniture(s,chair.id).ok);a.equal(s.d2.fatigue,.15);a.equal(C.useFurniture(s,chair.id).ok,false);
 toDay(s,4);a.ok(C.useFurniture(s,chair.id).ok);C.applyFurniture(s,{op:'remove',id:chair.id});a.equal(C.useFurniture(s,chair.id).ok,false);
 const before=JSON.stringify(s);a.ok(torch.ok);a.ok(C.useFurniture(s,torch.id).ok);a.equal(JSON.stringify(s),before);
 const table=C.applyFurniture(s,place('table',1,0));a.ok(table.ok);a.equal(C.useFurniture(s,table.id).ok,false);
 Object.assign(s.inv,{konzervy:1,brambory:4});s.sytost=10;a.ok(C.useFurniture(s,table.id).ok);
 a.deepEqual([s.inv.konzervy,s.sytost],[0,65]);a.ok(C.useFurniture(s,table.id).ok);a.deepEqual([s.inv.brambory,s.sytost],[3,90]);
 a.ok(C.useFurniture(s,table.id).ok);a.equal(s.sytost,100);C.applyFurniture(s,{op:'remove',id:table.id});
 const shelf=C.applyFurniture(s,place('shelf',1,0));a.ok(C.useFurniture(s,shelf.id).ok);a.equal(s.d2.shelfOpen,shelf.id);
 a.equal(C.stash(s,shelf.id,'brambory'),2);const remove={op:'remove',id:shelf.id};
 a.match(C.checkFurniture(s,remove).reason,/vyprázdni/);a.equal(C.applyFurniture(s,remove).ok,false);
 a.equal(C.unstash(s,shelf.id,'brambory'),2);a.ok(C.applyFurniture(s,remove).ok);a.equal(s.d2.shelfOpen,null);
 a.equal(s.d2.store[shelf.id],undefined);a.equal(C.stash(s,shelf.id,'brambory'),0);a.equal(f.stock.shelf,1);
});
test('Migrace doplní nábytek, přemapuje staré křídlo i frontu a zachová rozehraný stav',()=>{
 const first={day:1,d2:null};a.equal(C.migrate(first),first);a.equal(first.d2,null);
 const s=withDeck();delete s.d2.furnishing;Object.assign(s.d2,{gardenDeck:true,garden:true,grow:.4,queue:['gardenDeck','shelf1']});
 a.equal(C.migrate(s),s);a.deepEqual([s.d2.bridgeEast,s.d2.gardenDeck,s.d2.grow,s.d2.queue,s.d2.furnishing],[true,true,.4,['shelf1'],{stock:{},items:[],serial:0}]);
 const t=withDeck();t.d2.queue=['gardenDeck','bridgeEast'];t.d2.job={key:'gardenDeck'};
 C.migrate(t);a.deepEqual(t.d2.queue,['bridgeEast']);a.equal(t.d2.job,null);a.equal(t.d2.bridgeEast,false);
 t.d2.bridgeEast=true;t.d2.furnishing.stock.chair=2;C.migrate(t);a.equal(t.d2.gardenDeck,true);
 const before=JSON.stringify(t);C.migrate(t);a.equal(JSON.stringify(t),before);
});
test('Průvodce nabízí nové pořadí rozvoje bez návrhu a výroby nábytku',()=>{const s=withDeck();
 Object.assign(s.d2,{deck2:false,firePit:true,stones:true,tarp:true,cover:true,cans:true});Object.assign(s.inv,{prkna:40,hrebiky:4});
 for(const key of ['deck','bridgeEast','soil','garden','shelf1','playerDeck']){
  a.equal(C.next(s).key,key);
  if(key==='deck'){
   const [x,y,z]=C.sites.deck;Object.assign(s,{x,y,z,level:1});
   a.equal(C.use(s,key),false);a.equal(C.begin(s,key),false);a.equal(C.assign(s,key),false);
   for(const op of ['rope','plan','construct','link'])a.ok(TD.applyMarta(s,{op,mode:'corner',side:1,w:2.5,d:3}).ok);
   a.ok(C.assign(s,'make:table'));
  }else a.ok(C.use(s,key));
 }
 a.equal(C.next(s).key,'bridgeWest');a.match(C.next(s).text,/navrhni lano/);s.d2.westBuild={rope:true,deck:false};a.match(C.next(s).text,/Přejdi po laně/);s.d2.westBuild.deck=true;a.match(C.next(s).text,/postav lávku/);s.d2.bridgeWest=true;a.equal(C.next(s).key,'bridgeFar');a.ok(C.use(s,'bridgeFar'));
 a.equal(C.next(s).key,null);a.match(C.next(s).text,/Základna stojí/);a.deepEqual(s.d2.queue,['make:table']);a.deepEqual(s.d2.furnishing.items,[]);
});
test('Campaign a BaseLayout fungují i jako klasické skripty v prohlížeči',()=>{
 const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');const ctx={window:{}};
 for(const file of ['base-layout.js','campaign.js'])runInNewContext(readFileSync(`${__dirname}/${file}`,'utf8'),ctx);
 a.equal(ctx.window.Campaign.sites.garden,ctx.window.BaseLayout.decks.garden.planterSite);
 a.equal(ctx.window.Campaign.fresh().furnishing.serial,0);
});
test('Déšť se od 7. dne vrací každý třetí den a ráno je ohlášený; přenesená postel promokne, pod střechou je sucho',()=>{
 a.deepEqual(Array.from({length:14},(_,i)=>i+1).filter(C.rainyNight),[2,4,7,10,13]);
 const s=toDay(setup(),3);s.day=7;s.stage2='d7day';Object.assign(s.d2,{cover:true,beds:true,collector:true,tank:0});a.match(C.rainForecast(s),/sběrač/);
 s.day=8;a.equal(C.rainForecast(s),'');s.day=7;
 const sleep=t=>{t.stage2='d7rest';t.d2.rest=2.39;C.tick(t,.1,true);return t.d2;};
 const dry=structuredClone(s);a.equal(sleep(dry).wet,false);a.equal(dry.d2.tank,3);
 s.d2.ownBed={id:'p1',rot:0,pos:[0,3.2,0]};a.match(C.rainForecast(s),/přenes ji/);a.equal(sleep(s).wet,true);});
test('Rada včas řekne nakrmit osadu a sehnat prkna na vodní kolo',()=>{const a=require('node:assert/strict'),s=withDeck();
 Object.assign(s,{day:4,stage2:'d4day',sytost:90,zdravi:100,level:1});Object.assign(s.inv,{klady:0,prkna:0,brambory:3,hrebiky:12,konzervy:0});
 Object.assign(s.d2,{stones:true,firePit:true,fuel:.8,tarp:true,cover:true,beds:true,deck2:true,saw:true,shelf1:true,cans:true,barrel:true,dynamo:true,collector:true,garden:true,planted:true,watered:true,harvested:false,grow:.2,piles:[6,6,6],store:{shelf1:{}}});s.d2.marta.here=true;
 let n=C.next(s);a.equal(n.key,'fire');a.match(n.text,/nejedla/);
 s.d2.fuel=0;n=C.next(s);a.equal(n.key,'wood');a.match(n.text,/vyhasl/);s.d2.fuel=.8;
 s.d2.fuel=0;s.d2.roast={progress:3};n=C.next(s);a.equal(n.key,'wood');s.inv.klady=1;n=C.next(s);a.equal(n.key,'fuel','hlavní tlačítko má být Přiložit, ne Předat Martě');
 s.sytost=20;s.inv.klady=0;a.equal(C.next(s).key,'wood');s.inv.klady=1;a.equal(C.next(s).key,'fuel');s.inv.klady=0;s.sytost=90;s.d2.roast=null;s.d2.fuel=.8;
 s.inv.pecene=1;n=C.next(s);a.equal(n.key,'shelf1');
 s.inv.pecene=0;s.d2.store.shelf1.pecene=1;n=C.next(s);a.match(n.text,/vodní kolo/);
 s.d2.store.shelf1.pecene=0;s.d2.marta.here=false;s.d2.community={members:[],foodAbsent:['marta']};n=C.next(s);a.match(n.text,/Marta odešla hladová/);
 s.inv.brambory=0;n=C.next(s);a.match(n.text,/Marta odešla hladová/);a.doesNotMatch(n.text,/kouř/);
 s.day=3;s.stage2='d3day';s.d2.marta.here=true;a.equal(C.mealNeed(s),null);});

test('vyhaslý oheň: Marta nechá hráči kládu na topení a rada bez klády posílá pro dřevo',()=>{
 const base=()=>({day:6,stage2:'d6day',sytost:90,zdravi:90,level:1,inv:{klady:3,prkna:0,konzervy:0,brambory:0,osivo:0,hrebiky:0,voda:0},
  d2:{...C.fresh(),marta:{here:true,level:1},clock:20,tarp:true,stones:true,firePit:true,fuel:0,saw:true,cover:true,beds:true,deck2:true,shelf1:true,stock:0,planks:0,roast:{progress:1}}});
 let s=base();a.ok(C.use(s,'logs'));a.deepEqual([s.inv.klady,s.d2.stock],[1,2]);
 s=base();s.d2.fuel=.8;a.ok(C.use(s,'logs'));a.deepEqual([s.inv.klady,s.d2.stock],[0,3],'když hoří, vezme všechny');
 s=base();s.inv.klady=1;a.equal(C.next(s).key,'fuel');s.inv.klady=0;const t=C.next(s);a.equal(t.key,'wood');s.d2.piles=[0,0,0];a.notEqual(C.next(s)?.key,'fuel','klády pro dnešek došly');
});
