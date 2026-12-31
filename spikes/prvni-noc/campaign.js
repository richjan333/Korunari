'use strict';
(() => {
 const BaseLayoutRef=typeof module!=='undefined'?require('./base-layout.js'):window.BaseLayout,{decks,cellSize,roofPosts}=BaseLayoutRef;
 const Com=typeof module!=='undefined'?require('./community.js'):window.Community;
 // Nový svět (přestavba plošin, etapa 4): plošiny, nábytek, objednávky a střechy drží s.world (platforms.js, world-game.js).
 const WGx=()=>typeof module!=='undefined'?require('./world-game.js'):window.WorldGame,PLx=()=>typeof module!=='undefined'?require('./platforms.js'):window.Platforms,isWorldId=id=>typeof id==='string'&&/^pl\d+$/.test(id);
 // Indices are persistent: append new sites, never reorder the original three.
 const logPiles=[[5.2,0,3],[-5.2,0,7.3],[1,0,7.4],[-8.1,0,6.8],[3.1,0,11.6],[9.4,0,8.5]];
 const validPiles=p=>Array.isArray(p)&&p.length<=logPiles.length&&Array.from(p).every(n=>Number.isInteger(n)&&n>=0&&n<=6);
 const emptyFurnishing=()=>({stock:{},items:[],serial:0});
 const fresh=()=>({clock:0,stones:false,tarp:false,soil:false,cans:false,cover:false,beds:false,shelf1:false,shelf2:false,bridgeEast:false,gardenDeck:false,fatigue:0,wet:false,rest:0,buildSaw:0,queue:[],furnishing:emptyFurnishing(),roofs:{},fixtures:{},layout:2});
 // Každý kus nábytku smí na každou upravitelnou plošinu (i na lesní plošiny p1, p2, …); jen záhonek je pevný projekt pěstební plošiny.
 const everywhere=['workshop','garden','player','marta','west','far'];
 const catalog={
   cauldron:{type:'cauldron',name:'Kotlík',cost:{},cells:[1,1],allowed:everywhere,discovery:true,effect:'cooking'},
   chair:{type:'chair',name:'Židle',cost:{prkna:2},cells:[1,1],allowed:everywhere,effect:'rest'},
   table:{type:'table',name:'Stůl',cost:{prkna:3},cells:[2,2],allowed:everywhere,effect:'meal'},
   shelf:{type:'shelf',name:'Regál',cost:{prkna:2},cells:[2,1],allowed:everywhere,effect:'storage'},
   torch:{type:'torch',name:'Louč',cost:{prkna:1,klady:1},cells:[1,1],allowed:everywhere,effect:'light'},
   bed:{type:'bed',name:'Palanda',cost:{prkna:5},cells:[1,3],allowed:everywhere,effect:'sleep'},
   arcbench:{type:'arcbench',name:'Lavice kolem kmene',cost:{prkna:4},cells:[3,3],shape:[[2,0],[2,1],[2,2],[0,2],[1,2]],hugsTrunk:true,allowed:everywhere,effect:'rest'},
   lamp:{type:'lamp',name:'Elektrická lampa',cost:{prkna:1,hrebiky:2},cells:[1,1],allowed:everywhere,effect:'light',requires:'wheel'},
   solar:{type:'solar',name:'Solární panel',cost:{prkna:1,srot:1,soucastky:2},cells:[2,1],allowed:everywhere,effect:'power',requires:'wheel'},
   turbine:{type:'turbine',name:'Větrná turbína',cost:{prkna:2,srot:2,hrebiky:3,soucastky:3},cells:[1,1],allowed:everywhere,effect:'power',requires:'wheel'},
   battery:{type:'battery',name:'Baterie',cost:{prkna:1,hrebiky:2,soucastky:2},cells:[1,1],allowed:everywhere,effect:'power',requires:'wheel'},
   fire:{type:'fire',name:'Ohniště',cost:{srot:3},cells:[2,2],allowed:everywhere,effect:'fire'}, // ze šrotu z lesa (forest-junk.js)
   planter:{type:'planter',name:'Záhonek',cost:{prkna:2},cells:[2,1],allowed:['garden'],effect:'crop'}
 };
 // Drobnosti pro obytné plošiny; nalezené kusy nejsou v nabídce výroby.
 const homes=everywhere;
 const extras={
  crate:['Dřevěná bedýnka','Prohlédnout bedýnku',2], stool:['Nízká stolička','Posadit se na stoličku',2],
  rack:['Věšák na oblečení','Upravit věšák',2], boxseat:['Truhla na sezení','Odpočinout si na truhle',3],
  footrest:['Podnožka','Natáhnout nohy',1], frame:['Dřevěný rámeček','Podívat se na rámeček',1],
  birdbox:['Ptačí budka','Pozorovat budku',2], book:['Nalezená knížka','Prolistovat knížku',0],
  lantern:['Stará lucerna','Prohlédnout lucernu',0], blanket:['Nalezená deka','Zabalit se do deky',0]};
 const extraItems=Object.keys(extras);
 for(const [type,[name,action,price]] of Object.entries(extras))catalog[type]={type,name,action,cost:price?{prkna:price}:{},cells:[1,1],allowed:homes,discovery:!price,effect:'home'};
 const fitsDeck=(type,deckId)=>Object.hasOwn(catalog,type)&&(isWorldId(deckId)||type==='planter'?deckId==='garden'||isWorldId(deckId):Object.hasOwn(decks,deckId)||/^p[1-9]\d*$/.test(deckId));
 const fixedPlatformJobs=new Set(['deck','playerDeck','bridgeWest','bridgeEast','bridgeFar']);
 // Starý (už postavený) záhonek u Marty zůstává; nový záhonek stojí tam, kam ho hráč umístí v designéru (d.gardenSpot).
 const gardenOnMarta=d=>!d.gardenSpot&&(d.gardenHome==='marta'||d.freePlatforms&&!d.bridgeEast&&d.deck2&&!!d.garden);
 const gardenReady=d=>!!(d.bridgeEast||gardenOnMarta(d)||d.gardenSpot);
 function gardenSpotPlace(s){if(s?.world){const W=WGx(),Pl=PLx(),q=W.fixture(s,'garden')||W.orders(s).find(x=>x.garden),v=q&&Pl.get(s,q.pl);if(!v)return null;const b=W.box(v,q);
   return {deck:v.id,level:v.n,at:[(b[0]+b[2])/2,v.y,(b[1]+b[3])/2],site:W.site(v,q),box:b,rot:q.rot|0};}
  const g=s.d2?.gardenSpot,dk=g&&deckFor(s,g.deck);if(!dk)return null;const [L,B,R,F]=dk.rect,[l,b,r,f]=footprint({type:'planter',deck:g.deck,col:g.col,row:g.row,rot:0},dk),x=(l+r)/2,z=(b+f)/2,y=dk.y;
  const site=f+.3<F?[x,y,f+.3]:b-.3>B?[x,y,b-.3]:r+.3<R?[r+.3,y,z]:l-.3>L?[l-.3,y,z]:[x,y,z];
  return {deck:g.deck,level:dk.level,at:[x,y,z],site,box:[l,b,r,f]};}
 const gardenPlace=s=>{const g=gardenSpotPlace(s);if(g)return {deck:g.deck,level:g.level,at:g.at,site:g.site,rot:g.rot|0};
  if(s?.world){const h=PLx().all(s)[0],c=h?[(h.rect[0]+h.rect[2])/2,h.y,(h.rect[1]+h.rect[3])/2]:[0,0,0];return {deck:h?.id,level:h?.n||0,at:c,site:c,rot:0};}return oldGardenPlace(s);};
 const oldGardenPlace=s=>s.d2.martaHome?{deck:'marta',level:s.d2.martaHome.level,at:s.d2.martaHome.garden,site:s.d2.martaHome.garden}:gardenOnMarta(s.d2)?{deck:'marta',level:2,at:[-6.25,4.55,-4.18],site:[-6.25,4.55,-3.45]}:{deck:'garden',level:6,at:decks.garden.planter,site:decks.garden.planterSite};
 const orderKey=k=>k==='gardenDeck'?'bridgeEast':k==='make:planter'?'garden':k;
 const makes={ 'make:fire':catalog.fire,'make:chair':catalog.chair,'make:table':catalog.table,'make:shelf':catalog.shelf,'make:torch':catalog.torch,'make:bed':catalog.bed,'make:arcbench':catalog.arcbench,'make:lamp':catalog.lamp,'make:solar':catalog.solar,'make:turbine':catalog.turbine,'make:battery':catalog.battery };
 for(const t of extraItems)if(!catalog[t].discovery)makes['make:'+t]=catalog[t];
 const costOk=(i,cost)=>Object.entries(cost).every(([k,n])=>i[k]>=n);
 // Plachta a konzervy leží daleko na krajích lesa (mapa je od verze lavky1 výrazně větší).
 const sites={stones:[1,0,3.8],tarp:[13.2,0,16.6],cans:[-13.4,0,13.2],soil:[3.8,0,5.8],deck:decks.marta.ladder[0],garden:decks.garden.planterSite,playerDeck:decks.player.ladder[0],shelf1:[-.65,2.96,-2.62],shelf2:[-4.4,4.55,-2.75],roof:[-2.8,2.96,-1]};
 const labels={stones:'Sebrat kameny',tarp:'Sebrat plachtu',fire:'Postavit a zapálit ohniště (kameny + kláda)',fuel:'Přiložit kládu',roof:'Postavit střechu (plachta + 2 klády)',logs:'Předat Martě klády',sleep:'Jít spát',cans:'Sebrat konzervy',soil:'Nabrat hlínu',deck:'Navrhnout Martinu plošinu',shelf1:'Postavit regál (2 prkna)',shelf2:'Postavit regál (2 prkna)',garden:'Postavit vyvýšený záhonek (2 prkna + hlína)'};
 const checks={stones:(d)=>!d.stones,tarp:d=>!d.tarp,fire:(d,i)=>d.stones&&!d.firePit&&i.klady>=1,fuel:(d,i,s)=>d.firePit&&d.fuel<.65&&i.klady>=1&&(!s?.world||!!WGx().fixture(s,'fire')),roof:(d,i)=>d.tarp&&!d.cover&&i.klady>=2,logs:(d,i)=>d.saw&&d.marta.level>0&&i.klady>0,sleep:(d,i,s)=>!d.carryOwnBed&&/night$/.test(s.stage2||''),cans:d=>!d.cans,soil:d=>!d.soil,deck:(d,i)=>!d.deck2&&i.prkna>=4,shelf1:(d,i)=>!d.shelf1&&i.prkna>=2,shelf2:(d,i)=>d.deck2&&!d.shelf2&&i.prkna>=2,garden:(d,i)=>gardenReady(d)&&d.soil&&!d.garden&&costOk(i,catalog.planter.cost)};
 Object.assign(sites,{beacon:[-2.4,3.2,-.75],storyRadio:[-2.4,3.2,-.75],radioFind:[-24,0,37],storyDrop:[-14.6,0,25.2],depotRoad:[14.2,0,-2.6],infirmary:[-1.9,3.2,-.7]}); // nástup k signálnímu stožáru u předního okraje dílny
 labels.playerDeck='Postavit vlastní spací plošinu (4 prkna)';
 checks.playerDeck=(d,i)=>d.deck2&&!d.playerDeck&&i.prkna>=4;
 // Visuté lávky: místo stavby je nástup na rodičovské plošině.
 Object.assign(sites,{bridgeWest:decks.west.ladder[0],bridgeEast:decks.garden.ladder[0],bridgeFar:decks.far.ladder[0]});
 Object.assign(labels,{bridgeWest:'Postavit visutou lávku na západní smrk (5 prken)',bridgeEast:'Postavit visutou lávku k pěstební plošině (5 prken)',bridgeFar:'Postavit dlouhou lávku na daleký smrk (6 prken + 4 hřebíky)'});
 Object.assign(checks,{bridgeWest:()=>false,bridgeEast:(d,i)=>d.deck2&&!d.bridgeEast&&i.prkna>=5,bridgeFar:(d,i)=>d.bridgeWest&&!d.bridgeFar&&i.prkna>=6&&(i.hrebiky||0)>=4});
 // Fáze dne: stage2 = d<číslo dne><day|night|rest>, např. d4night.
 const phase=s=>/(day|night|rest)$/.exec(s.stage2||'')?.[1];
 const isDay=s=>phase(s)==='day',isNight=s=>phase(s)==='night',isRest=s=>phase(s)==='rest';
 // Tichá pozorování u skutečného potoka. Žádné předměty ani náhodný los: den určuje příběh,
 // poslední návštěva v save omezuje odpočinek na jednou za tři herní dny.
 const brookStories=[
  {id:'stopy',text:'Na vlhkém břehu jsou drobné stopy. Mizí v trávě dřív, než poznáš, komu patří. Chvíli posloucháš vodu.'},
  {id:'list',text:'V tůni se otáčí list zachycený o větev. Na okamžik zapomeneš počítat, kolik práce ještě zbývá.'},
  {id:'hlas',text:'Za šumem potoka zaslechneš krátké ptačí zavolání. Odpověď přijde z druhého břehu; nikam nepospícháš.'}
 ];
 function brookMoment(s){if(!s?.d2||!Number.isInteger(s.day)||s.day<5)return null;const story=brookStories[Math.floor((s.day-5)/3)%brookStories.length],last=s.d2.brookMoment?.day;
  return {...story,available:!Number.isInteger(last)||s.day-last>=3,nextDay:Number.isInteger(last)?last+3:s.day};}
 function watchBrook(s){const m=brookMoment(s);if(!m||!m.available||!isDay(s)||s.d2dead)return {ok:false,reason:'Teď tu není nová příležitost.'};
  if(s.level!==0||![s.x,s.z].every(Number.isFinite)||Math.hypot(s.x-sites.brook[0],s.z-sites.brook[2])>1.5)return {ok:false,reason:'Musíš být na břehu potoka.'};
  if(!Number.isFinite(s.sytost)||s.sytost<=2)return {ok:false,reason:'Nejdřív se najez; zastavení stojí 2 % sytosti.'};
  s.sytost-=2;s.d2.fatigue=Math.max(0,(Number.isFinite(s.d2.fatigue)?s.d2.fatigue:0)-.05);s.d2.brookMoment={day:s.day};return {ok:true,id:m.id,text:m.text+' Únava až −5 %, sytost −2 %.'};}
 const dayLength=(n,fast)=>n===2?(fast?45:310):(fast?170:520);
 // Déšť: 2. a 4. noc, od 7. dne každá třetí (7, 10, 13…). Ráno ho hra ohlásí, ať jde včas zastřešit nebo přenést postel.
 const rainyNight=n=>n===2||n===4||n>=7&&n%3===1;
 const rainForecast=s=>{if(!s?.d2||s.day<7||!rainyNight(s.day))return '';const d=s.d2,dry=!d.ownBed&&(d.cover||roofBuilt(d,d.playerDeck&&d.beds?'player':'workshop'));
  return 'Od západu se zatahuje, v noci bude pršet. '+(d.ownBed?'Tvoje postel stojí pod širým nebem: přenes ji na dnešek zpátky do dílny.':dry?(d.collector?'Pod střechou bude sucho a sběrač se naplní.':'Pod střechou bude sucho.'):'Nad postelí ti chybí střecha.');};
 // Den 4: voda u základny. Den 5: výprava ke kůlně.
 // shed = místo před dveřmi kůlny (stavení stojí o kus dál v lese), collector = přední pravý roh dílny u sloupku plachty
 Object.assign(sites,{brook:[6.45,0,4.6],fetchStream:[6.45,0,4.6],collector:[-.82,3.2,-.68],drawTank:[-.82,3.2,-.68],shed:[-24,0,37],dynamo:[6.1,0,9.2],wheel:[6.1,0,7.2],salvage:[12.2,0,-2.2]});
 // Svět (hranice pochozí plochy) a trasa výpravy ke kůlně (koridor bez stromů, použije ho scéna, značka i testy). Kůlna je ~42 m od žebříku.
 /* pochozí svět; HOME_WORLD je jeho původní část, kde chodí lidé z osady; východní část viz forest-layout.js */ const HOME_WORLD=[-30,-7.5,16.5,44],WORLD=[-30,-7.5,44,44],routes={shed:[[-2.4,4.6],[-3.5,9],[-7.5,13],[-10,18],[-12.5,23.5],[-15.5,28.5],[-19.5,33],[-23,36.2]]};
 Object.defineProperty(sites,'waterGarden',{enumerable:true,get:()=>sites.garden});
 Object.assign(labels,{brook:'Prohledat břeh potoka',collector:'Postavit sběrač dešťové vody (sud + 2 prkna)',drawTank:'Nabrat vodu ze sběrače',fetchStream:'Nabrat vědro vody z potoka',waterGarden:'Zalít záhonek',shed:'Prohledat lesní kůlnu',dynamo:'Prohledat naplavené dřevo u potoka (dynamo)',salvage:'Prohledat rozbitou dodávku (součástky)',wheel:'Postavit vodní kolo s dynamem (4 prkna + 3 hřebíky + dynamo)'});
 const discoveries={findBook:'book',findLantern:'lantern',findBlanket:'blanket'};
 Object.assign(sites,{findBook:sites.shed,findLantern:sites.cans,findBlanket:sites.tarp});
 Object.assign(labels,{findBook:'Prohledat kout u kůlny (knížka)',findLantern:'Prozkoumat místo u konzerv (lucerna)',findBlanket:'Prozkoumat místo u plachty (deka)'});
 for(const k of Object.keys(discoveries))checks[k]=d=>!d.discoveries?.[k];
 Object.assign(checks,{brook:d=>!d.barrel,collector:(d,i)=>d.barrel&&!d.collector&&i.prkna>=2,drawTank:(d,i)=>d.collector&&d.bucket&&d.tank>0&&!(i.voda>0),
  fetchStream:(d,i)=>d.bucket&&!(i.voda>0),waterGarden:(d,i)=>d.planted&&!d.harvested&&!d.watered&&i.voda>0,shed:d=>!d.shed,dynamo:d=>d.barrel&&!d.dynamo,salvage:d=>d.wheel&&!d.salvaged,wheel:(d,i)=>d.dynamo&&!d.wheel&&i.dynamo>=1&&i.prkna>=4&&(i.hrebiky||0)>=3});
 // Jídlo se musí pěstovat dál: po sklizni se záhonek znovu osází (osivo z kůlny, jinak jedna brambora jako sadba).
 Object.defineProperty(sites,'plant',{enumerable:true,get:()=>sites.garden});
 labels.plant='Znovu osázet záhonek';
 // Nouzové jídlo a sadba u potoka (seedFind): Hlad ubývá HUNGER_RATE %/s, brambory rostou GROW_TIME s (platform.js; test to ověřuje proti zdroji).
 // Kdo nemá osivo ani bramboru (ani v regálech) a záhonek je prázdný, najde divoké osivo (nejde sníst). Kdo nemá žádné jídlo (konzervy, brambory – ani v regálech) a je hladový (<FORAGE_BELOW %),
 // sní na místě divoké kořínky (+FORAGE_FOOD % sytosti, jako konzerva); jen když existuje pěstební smyčka (záhonek), jinak jednou za hru (early). 1× za herní den. Ostatní zásoby se nikdy nemění.
 const HUNGER_RATE=.06,HUNGER_RATE_FAST=.32,GROW_TIME=240,GROW_TIME_FAST=60,FORAGE_FOOD=45,FORAGE_BELOW=50;
 const stored=(d,k)=>Object.values(d.store||{}).some(st=>st&&(st[k]|0)>0),seedStored=d=>stored(d,'osivo')||stored(d,'brambory'),foodStored=d=>stored(d,'konzervy')||stored(d,'brambory')||stored(d,'pecene');
 const seedNeeded=(d,i)=>!!(d.garden&&d.harvested&&!(i.osivo>0)&&!(i.brambory>0)&&!seedStored(d));
 const foodNeeded=(d,i,s)=>!!(!(i.konzervy>0)&&!(i.brambory>0)&&!(i.pecene>0)&&!d.roast&&!foodStored(d)&&s.sytost<FORAGE_BELOW&&!(d.garden&&d.grow>=1&&!d.harvested)&&(d.garden||!d.seedFind?.early));
 // Naplavená konzerva: od 3. dne jednou denně v potoce u břehu (spolehlivé jídlo i bez záhonku; dá se dát do regálu, osada ji sní).
 sites.creekCan=[6.15,0,5.15];labels.creekCan='Vylovit naplavenou konzervu z potoka (1× denně)';
 checks.creekCan=(d,i,s)=>d.creekCan!==s.day&&pack.load({...i,konzervy:(i.konzervy||0)+1})<=pack.cap+1e-9;
 sites.seedFind=sites.brook;labels.seedFind='Nasbírat divoké kořínky a osivo u potoka (nouzové jídlo, 1× denně)';
 checks.seedFind=(d,i,s)=>!!((seedNeeded(d,i)||foodNeeded(d,i,s))&&d.seedFind?.day!==s.day&&pack.load({...i,osivo:(i.osivo||0)+(seedNeeded(d,i)?1:0)})<=pack.cap+1e-9);
 checks.plant=(d,i)=>d.garden&&d.harvested&&((i.osivo||0)>0||i.brambory>0);
 checks.deck=()=>false; // nové Martiny plošiny vznikají výhradně v editoru
 const day3=new Set(['creekCan','seedFind','cans','soil','deck','shelf1','shelf2','garden','playerDeck','bridgeWest','bridgeEast','bridgeFar']),day4=new Set(['brook','collector','drawTank','fetchStream','dynamo','wheel','salvage']),day5=new Set(['shed']);
 day5.add('findBook');
 const unlocked=(s,k)=>day5.has(k)?s.day>=5:day4.has(k)?s.day>=4:day3.has(k)?s.day>=3:true;
 function can(s,k){k=orderKey(k);prepRoofKey(s,k);if(s.d2?.freePlatforms&&fixedPlatformJobs.has(k))return false;if(k==='install')return !!(active(s)&&readyOrder(s));if(Object.hasOwn(makes,k))return !!(active(s)&&(!makes[k].requires||s.d2[makes[k].requires])&&costOk(s.inv,makes[k].cost));
  return !!(Object.hasOwn(checks,k)&&(k==='sleep'?isNight(s):isDay(s)&&unlocked(s,k))&&checks[k](s.d2,s.inv,s));}
 const builds={install:2.4,fire:1.55,roof:2.05,deck:2.1,shelf1:1.55,shelf2:1.55,garden:1.7,martaStool:1.8,martaChest:2.4,playerDeck:2.1,collector:1.8,wheel:2.4,bridgeWest:2.6,bridgeEast:2.6,bridgeFar:3.2};
 const furniture={shelf2:2,martaStool:2,martaChest:3},reserve=4;
 Object.assign(sites,{martaStool:[-4.52,4.55,-2.16],martaChest:[-3.78,4.55,-2.92]});
 const madeNames={'make:fire':'ohniště ze šrotu','make:chair':'židli','make:table':'stůl','make:shelf':'regál','make:torch':'louč','make:bed':'palandu (2 lůžka)','make:arcbench':'obloukovou lavici ke kmeni','make:lamp':'elektrickou lampu','make:solar':'solární panel','make:turbine':'větrnou turbínu','make:battery':'baterii'};
 for(const t of extraItems)if(!catalog[t].discovery)madeNames['make:'+t]=catalog[t].name.toLowerCase();
 const projects={install:'instalaci objednaného nábytku',roof:'střechu',shelf1:'regál na hlavní plošině',shelf2:'regál u Marty',bridgeEast:'visutou lávku k pěstební plošině',garden:'záhonek',...madeNames};
 const martaNames={...projects,martaStool:'stoličku',martaChest:'truhlu'};
 const saw=decks.workshop.pinned.find(p=>p.id==='saw').at;
 sites.install=[saw[0],decks.workshop.y,saw[1]];labels.install='Instalovat objednaný nábytek';
 for(const [k,item] of Object.entries(makes)){
  builds[k]=1.7;sites[k]=[saw[0],decks.workshop.y,saw[1]];
  labels[k]=`Vyrobit: ${item.name} (${[item.cost.prkna&&`${item.cost.prkna} ${item.cost.prkna===1?'prkno':'prkna'}`,item.cost.klady&&'1 kláda',item.cost.srot&&`${item.cost.srot} ${item.cost.srot===1?'kus':'kusy'} šrotu`,item.cost.hrebiky&&`${item.cost.hrebiky} hřebíky`,item.cost.soucastky&&`${item.cost.soucastky} součástky`].filter(Boolean).join(' + ')})`;
 }
 // Aliasy nejsou další projekty; sites musí starý cíl zachovat i při kopii přes {...C.sites}.
 for(const [old,k] of [['gardenDeck','bridgeEast'],['make:planter','garden']])for(const map of [sites,labels,builds,projects,martaNames])
  Object.defineProperty(map,old,{value:map[k],enumerable:map===sites&&old==='gardenDeck'});
 const active=s=>s.day>=3&&isDay(s)&&(s.world||s.d2?.deck2)&&s.d2?.marta?.here; // nový svět: Marta pracuje i bez vlastní plošiny (domov řeší etapa 4)
 function assignable(s,k){k=orderKey(k);prepRoofKey(s,k);const d=s.d2;if(d?.freePlatforms&&fixedPlatformJobs.has(k)||k==='shelf2'&&s.world&&!d?.deck2)return false;/* regál na staré Martině plošině; nový svět má obyčejný regál */return !!(k!=='install'&&active(s)&&Object.hasOwn(projects,k)&&(!Object.hasOwn(makes,k)||!makes[k].requires||d[makes[k].requires])&&!d[k==='roof'?'cover':k]&&d.job?.key!==k&&
  (!Object.hasOwn(makes,k)||!d.queue.includes(k))&&(k!=='roof'||!d.tarp||d.ownBed)&&(k!=='garden'||gardenReady(d)));}
 function assign(s,k){k=orderKey(k);const d=s.d2;if(!assignable(s,k)||d.queue.includes(k))return false;{const h=crewHolder(s,k);if(h)crewCancel(s,h,k);}
  if(d.job?.personal)d.job=null;d.queue.push(k);return true;}
 function cancel(s,k){k=orderKey(k);const d=s.d2;d.queue=d.queue.filter(x=>x!==k);if(d.job?.actor==='marta'&&d.job.key===k&&!d.job.personal)d.job=null;}
 // Marta může mít zakázku i na zemi (level 0). Cestu na správné patro řeší martaGo.
 function martaProject(s){const d=s.d2;if(!active(s)||d.job)return null;
  // Fronta = pořadí hráčových preferencí. Zakázku, které chybí materiál (plachta…), Marta PŘESKOČÍ a udělá první dosažitelnou za ní;
  // Čekající zůstane ve frontě vpředu. Co teď skutečně má, může využít další práce; po doplnění materiálu má opět přednost.
  let pending=false;
  for(const k of d.queue){
   if(k==='install'){if(can(s,k)){pending=true;prepInstallSite(s);return k;}continue;}
   pending=true;const b=blockInfo(s,k);
   if(b.ok)return k;}
  if(pending)return null;
  // střechy pro obytné plošiny členů: až když nečeká žádná zakázka hráče a jsou volné zdroje nad rezervou
  const rp=roofPlan(s).find(x=>!x.built);if(rp?.ready)return 'roofDeck:'+rp.deck;
  if(!d.beds)return null;
  const next=Object.keys(furniture).find(k=>(!d.martaHome||k==='shelf2')&&!d[k]&&!marthaBlocked(s,k));
  return next&&s.inv.prkna>=reserve+furniture[next]?next:null;}
 function beginMarta(s,k){k=orderKey(k);prepRoofKey(s,k);if(!k||martaProject(s)!==k)return false;s.d2.job={key:k,time:0,duration:builds[k],actor:'marta',personal:!s.d2.queue.includes(k),...(k==='install'?{order:readyOrder(s).id}:{})};return true;}
 function begin(s,k){k=orderKey(k);if(Object.hasOwn(makes,k)||!builds[k]||s.d2.job||!can(s,k))return false;s.d2.job={key:k,time:0,duration:builds[k]};return true;}
 function use(s,k){k=orderKey(k);const j=s.d2.job;if(Object.hasOwn(makes,k)||(j&&(!j.actor||builds[k]||k==='sleep'||((k==='logs'||k==='fuel')&&j.key==='roof')))||!can(s,k))return false;commit(s,k);return true;}
 function recordMade(d,type,s){if(s?.world){s.world.stock[type]=(s.world.stock[type]||0)+1;s.world.rev=(s.world.rev|0)+1;return;}const st=(d.furnishing||=emptyFurnishing()).stock;st[type]=(st[type]||0)+1;}
 function finishProject(d,k){if(d.queue.includes(k))d.queue=d.queue.filter(x=>x!==k);}
 function commit(s,k){const d=s.d2,i=s.inv;if(d.freePlatforms&&fixedPlatformJobs.has(orderKey(k)))return;
  if(k==='install'){installCommit(s);}
  else if(Object.hasOwn(makes,k)){const {type,cost}=makes[k];
   for(const [key,n] of Object.entries(cost))i[key]-=n;
   recordMade(d,type,s);
  }else if(discoveries[k]){(d.discoveries||={})[k]=true;const st=(d.furnishing||=emptyFurnishing()).stock;st[discoveries[k]]=(st[discoveries[k]]||0)+1;
  }else switch(k){
   case 'fire':i.klady--;d.firePit=true;d.fuel=1;if(!d.marta.here&&!d.marta.arrival)d.marta.arrival='approaching';ensureCauldron(s);break;
   case 'fuel':i.klady--;d.fuel=1;break;
   case 'roof':i.klady-=2;d.cover=true;break;
   case 'logs':{const keep=d.firePit&&!(d.fuel>.05)&&i.klady>1?1:0;d.stock+=i.klady-keep;i.klady=keep;Com?.collaborate(s);break;} // na vyhaslý oheň si hráč jednu kládu nechá
   case 'sleep':s.stage2=`d${s.day}rest`;d.rest=0;break;
   case 'brook':d.barrel=d.bucket=true;break;
   case 'dynamo':i.dynamo=(i.dynamo||0)+1;i.kabel=(i.kabel||0)+30;d.dynamo=true;break;
   case 'salvage':i.soucastky=(i.soucastky||0)+8;d.salvaged=true;break;
   case 'wheel':i.dynamo--;i.prkna-=4;i.hrebiky-=3;d.wheel=true;break;
   case 'collector':i.prkna-=2;d.collector=true;d.tank=d.tank||0;break;
   case 'drawTank':d.tank--;i.voda=1;break;
   case 'fetchStream':i.voda=1;break;
   case 'creekCan':i.konzervy=(i.konzervy||0)+1;d.creekCan=s.day;break;
   case 'waterGarden':i.voda--;d.watered=true;break;
   case 'seedFind':{const sn=seedNeeded(d,i),fn=foodNeeded(d,i,s);if(sn)i.osivo=(i.osivo||0)+1;if(fn)s.sytost=Math.min(100,(Number.isFinite(s.sytost)?s.sytost:0)+FORAGE_FOOD);d.seedFind={day:s.day,...(fn&&!d.garden?{early:true}:{})};break;}
   case 'plant':if(i.osivo>0)i.osivo--;else i.brambory--;Object.assign(d,{harvested:false,planted:true,grow:0,watered:false});break;
   case 'shed':i.osivo=(i.osivo||0)+4;i.hrebiky=(i.hrebiky||0)+12;i.plachty=(i.plachty||0)+2;d.shed=d.shedCanvas=true;d.radio={stage:1,heard:false};break;
   case 'cans':i.konzervy+=3;d.cans=true;break;
   case 'deck':break; // historická nedokončená zakázka nesmí obejít editor
   case 'playerDeck':i.prkna-=4;d.playerDeck=true;break;
   case 'bridgeWest':break; // stará rozpracovaná zakázka nesmí obejít lanovou stavbu
   case 'bridgeEast':i.prkna-=5;d.bridgeEast=d.gardenDeck=true;break;
   case 'bridgeFar':i.prkna-=6;i.hrebiky-=4;d[k]=true;break;
   case 'garden':if(!d.gardenSpot&&gardenOnMarta(d))d.gardenHome='marta';i.prkna-=catalog.planter.cost.prkna;d.soil=false;d.garden=true;d.planted=true;break;
   case 'shelf1':case 'shelf2':i.prkna-=2;d[k]=true;break;
   case 'martaStool':case 'martaChest':i.prkna-=furniture[k];d[k]=true;break;
   default:if(isWorldBuild(k)){const b=PLx().build(s,k.slice(7));if(b.ok&&b.bonus)d.branchLog=k;break;}/* kláda z uřezaných větví jde do společných zásob */if(isRoofDeck(k)){const id=k.slice(9);for(const [key,n] of Object.entries(roofCost(id)))i[key]=(i[key]||0)-n;(d.roofs||={})[id]=true;break;}d[k]=true;
  }
  finishProject(d,k);
 }
 // Jedna brambora u ohně; je součástí savu, nikoli dočasná animace hráče.
 const ROAST_TIME=10;
 const validRoast=r=>r==null||(typeof r==='object'&&!Array.isArray(r)&&Number.isFinite(r.progress)&&r.progress>=0&&r.progress<=ROAST_TIME);
 function roastStart(s){const d=s.d2;if(!d?.firePit||!(d.fuel>0)||d.roast||!(s.inv.brambory>0))return {ok:false};s.inv.brambory--;d.roast={progress:0};return {ok:true};}
 function roastTake(s){const d=s.d2,n=s.inv.pecene??0;if(!d?.roast||!validRoast(d.roast)||d.roast.progress<ROAST_TIME||!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(n+1))return {ok:false};s.inv.pecene=n+1;d.roast=null;return {ok:true};}
 // Lov přináší již připravenou porci masa; není potřeba další vaření.
 const FOOD_ENERGY=Object.freeze({korinky:25,maso:40});
 function eatFood(s,k){if(!Object.hasOwn(FOOD_ENERGY,k)||!s?.inv||!Number.isSafeInteger(s.inv[k])||s.inv[k]<1||!Number.isFinite(s.sytost)||s.sytost>=95)return {ok:false};s.inv[k]--;s.sytost=Math.min(100,s.sytost+FOOD_ENERGY[k]);return {ok:true};}
 function eatRoasted(s){if(!(s.inv.pecene>0)||s.sytost>=95)return {ok:false};s.inv.pecene--;s.sytost=Math.min(100,s.sytost+35);return {ok:true};}
 function inviteMarta(s){const m=s.d2?.marta;if(!m||m.here||!['approaching','waiting'].includes(m.arrival))return false;m.here=true;delete m.arrival;delete m.returnDay;return true;}
 function deferMarta(s){const m=s.d2?.marta;if(!m||m.here||!['approaching','waiting'].includes(m.arrival))return false;m.arrival='away';m.returnDay=s.day+1;m.moving=false;return true;}
 // Přeskočí jen zbývající čas na hodinách; vlastní přechod a jeho následky proběhnou v ticku.
 function endDayEarly(s,fast){if(!s||!Number.isSafeInteger(s.day)||s.day<2||s.stage2!==`d${s.day}day`||!s.d2||!Number.isFinite(s.d2.clock)||s.d2.carryOwnBed||s.d2.job)return false;s.d2.clock=Math.max(s.d2.clock,dayLength(s.day,fast));return true;}
 function tick(s,dt,fast){const d=s.d2;
  // A saved or interrupted landing invalidates the old work location. Keep
  // the order, but restart it only after Marta can physically reach its site.
  if(d.job?.actor==='marta'&&d.marta?.ladderLanding)d.job=null;
  if(d.marta?.arrival==='away'&&isDay(s)&&s.day>=d.marta.returnDay){d.marta.arrival='approaching';delete d.marta.returnDay;}
  if(d.job?.actor==='marta'&&!active(s))d.job=null;
  if(d.furnishing?.orders?.length||d.queue.includes('install')){syncOrders(s);
   if(haulerOn)for(const o of d.furnishing.orders||[])if(!o.haul&&!o.noHaul&&(d.furnishing.stock[o.type]||0)>0){o.wait=(o.wait||0)+dt;if(o.wait>HOLD)o.noHaul=1;}} // čekání na pomocníka je omezené
  if(d.job){const j=d.job,making=Object.hasOwn(makes,j.key);
   const work=making?Math.min(dt,Math.max(0,dayLength(s.day,fast)-d.clock)):dt;
   j.time+=work;if(j.time>=j.duration){const roofReady=!isRoofDeck(j.key)||!j.personal||(!d.queue.length&&roofPlan(s).some(p=>p.deck===j.key.slice(9)&&p.ready));const pooled=pooledJob(j),allowed=pooled?(making||isRoofDeck(j.key)?canMarta(s,j.key):hasMaterials(s,projectCost(j.key,s))):((!making&&!isRoofDeck(j.key))||can(s,j.key));if(roofReady&&allowed){if(pooled)commitMarta(s,j.key);else commit(s,j.key);}d.job=null;}
   else if(making&&d.clock+dt>=dayLength(s.day,fast))d.job=null;
  }
  if(d.firePit&&d.roast&&validRoast(d.roast)&&d.fuel>0)d.roast.progress=Math.min(ROAST_TIME,d.roast.progress+Math.min(dt,d.fuel*(fast?18:90)));
  d.fuel=Math.max(0,(d.fuel||0)-dt/(fast?18:90));
  d.cauldronFuel=Math.max(0,(Number.isFinite(d.cauldronFuel)?d.cauldronFuel:0)-dt/(fast?18:90));
  if(isRest(s)){
   d.rest+=dt;if(d.rest>=2.4){const rained=rainyNight(s.day);d.wet=rained&&(!!d.ownBed||!(d.cover||roofBuilt(d,d.playerDeck&&d.beds?'player':'workshop')));d.fatigue=(d.beds?0:.3)+(d.wet?.2:0);s.zdravi=Math.max(1,s.zdravi-(d.beds?0:8)-(d.wet?12:0));
    if(rained&&d.collector)d.tank=Math.min(3,(d.tank||0)+(d.cover?3:2));
    // Přes noc vítr shodí další suché větve: hromady klád se znovu naplní, dřevo nikdy úplně nedojde.
    if(Array.isArray(d.piles))d.piles=d.piles.map(()=>6);
    d.watered=false;d.rain=0;d.zombies=[];d.clock=0;d.duskWarned=false;s.day++;s.stage2=`d${s.day}day`;if(Com)Com.ensure(s).morningMsg=Com.morning(s);{const t=traderRef()?.morning(s);if(t&&Com)Com.ensure(s).morningMsg=[t,...(Com.ensure(s).morningMsg||[])];}{const b=beaconRef()?.morning(s);if(b?.text&&Com)Com.ensure(s).morningMsg=[b.text,...(Com.ensure(s).morningMsg||[])];const t=storyRef()?.morning(s);if(t?.text&&Com)Com.ensure(s).morningMsg=[...(Com.ensure(s).morningMsg||[]),t.text];const v=voiceRef()?.morning(s);if(v?.text&&Com)Com.ensure(s).morningMsg=[...(Com.ensure(s).morningMsg||[]),v.text];}
    {const r=missionRef()?.morning(s);if(r?.text&&Com)Com.ensure(s).morningMsg=[r.text,...(Com.ensure(s).morningMsg||[])];} // velký nájezd z mise se vyhodnotí dřív, než zábrany opotřebí běžný nájezd
    {const r=defenseRef()?.morning(s);if(r?.text&&Com)Com.ensure(s).morningMsg=[r.text,...(Com.ensure(s).morningMsg||[])];}
    {const r=depotRef()?.morning(s);if(r?.text&&Com)Com.ensure(s).morningMsg=[...(Com.ensure(s).morningMsg||[]),r.text];}
    {const r=rolesRef()?.morning(s);if(r?.text&&Com)Com.ensure(s).morningMsg=[...(Com.ensure(s).morningMsg||[]),r.text];}}return; // noční nájezd (defense.js), pak práce lidí (roles.js)
  }
  if(isDay(s)){
   d.clock+=dt;if(d.clock>=dayLength(s.day,fast)){s.stage2=`d${s.day}night`;Com?.nightfall(s);}
  }
  if(isNight(s)){if(rainyNight(s.day))d.rain=Math.min(1,(d.rain||0)+dt/3);return;}
  if(d.marta.here&&d.marta.level>0){
   const sawSite=fixturePos(s,'sawWork');
   if(!d.saw&&d.marta.pose==='buildSaw'&&d.marta.level===1&&!d.marta.link&&!d.marta.climbing&&sawSite&&Math.hypot(d.marta.x-sawSite[0],d.marta.z-sawSite[1])<.1){d.buildSaw+=dt;if(d.buildSaw>=(fast?1:3))d.saw=true;}
   if(d.saw&&d.stock>0&&(d.marta.pose==='saw'||d.marta.pose===undefined)){const step=fast?.8:3;d.sawing=(d.sawing||0)+dt;
    while(d.sawing>=step&&d.stock>0){d.sawing-=step;d.stock--;d.planks+=2;s.inv.prkna+=2;}
    if(!d.stock)d.sawing=0;
   }
   if(canBuildBeds(s)&&(d.marta.pose==='bedwork'||d.marta.pose===undefined)){d.buildBeds=(d.buildBeds||0)+dt;if(d.buildBeds>=(fast?1:3)){s.inv.prkna-=4;d.beds=true;}}
  }
 }
 // Prkna pro rozpracovanou plošinu Marta neutratí za postele.
 function canBuildBeds(s){const d=s.d2;return !d.beds&&!d.job&&(d.deck2||!d.treeDeckDraft)&&s.inv.prkna>=4+(d.martaBuild&&!d.deck2?(d.martaBuild.built?2:6):0);}
 // Batoh nese drobné věci (váha v kg); prkna, klády a vědro se nosí v rukou. Nad nosnost je hráč přetížený (pomalejší chůze).
 const pack={cap:3,w:{konzervy:.4,brambory:.25,pecene:.25,korinky:.25,maso:.4,osivo:.05,hrebiky:.05,srot:.5},names:{srot:'Šrot',konzervy:'Konzervy',brambory:'Brambory',pecene:'Pečené brambory',korinky:'Kořínky',maso:'Připravené maso',osivo:'Osivo',hrebiky:'Hřebíky'},
  load:i=>Object.entries(pack.w).reduce((t,[k,w])=>t+(i[k]||0)*w,0),over:i=>pack.load(i)>pack.cap+1e-9};
 const placed=(s,id)=>s?.world?WGx().item(s,id):s.d2?.furnishing?.items.find(i=>i.id===id);
 const shelfOk=(s,sh)=>sh==='shelf1'||sh==='shelf2'?!!s.d2[sh]:placed(s,sh)?.type==='shelf';
 // Regál: uloží všechny kusy dané věci; vybrat jde jen tolik, kolik se do batohu vejde.
 // Do regálu jdou drobnosti z batohu i prkna a klády (nosí se v rukou, váhu batohu neovlivňují – pack.w je jen pro batoh).
 const shelfItems=[...Object.keys(pack.w),'prkna','klady'],shelfNames={...pack.names,prkna:'Prkna',klady:'Klády'};
 // Rezervace je závazek ve zdrojovém regálu, ne další zásoba. Po pickup už zdroj nedrží nic.
 function reservedPlanks(s,id){const r=s.d2?.plankDelivery;
  return r?.status==='reserved'&&r.sourceId===id&&r.item==='prkna'&&(r.count===1||r.count===2)?r.count:0;}
 function stash(s,sh,k){if(!shelfOk(s,sh)||!shelfItems.includes(k))return 0;const n=countOf(s.inv[k]);if(!n)return 0;const st=(s.d2.store||={})[sh]||={};st[k]=countOf(st[k])+n;s.inv[k]=0;return n;}
 function unstash(s,sh,k){if(!shelfOk(s,sh)||!shelfItems.includes(k))return 0;const st=s.d2.store?.[sh],have=countOf(st?.[k]);
  const free=have-(k==='prkna'?reservedPlanks(s,sh):0);if(free<=0)return 0;
  const n=pack.w[k]?Math.min(free,Math.max(0,Math.floor((pack.cap-pack.load(s.inv)+1e-9)/pack.w[k]))):free;st[k]=have-n;s.inv[k]=(s.inv[k]||0)+n;return n;}
 // ---------- materiál pro Martiny zakázky: batoh + regál(y) na Martině plošině ----------
 // Pravidla: Marta z regálu čerpá JEN na zakázky, které jí zadal hráč (fronta, objednávky nábytku); vlastní osobní stavby a automatické střechy sahají jen do batohu.
 // Patří jí regál u Marty (shelf2) a vyrobené regály stojící na Martině plošině. Regál v dílně je mimo tento obecný fond.
 // Pořadí odečtu: nejdřív regál u Marty, zbytek z batohu. Hráč staví vlastní stavby pořád jen z toho, co nese.
 const POOL=['prkna','klady','hrebiky','srot'];
 // Nový svět: Martina stará plošina neexistuje, proto Marta (i Jirka) bere ze všech stojících regálů, ke kterým se dá dojít.
 const martaShelves=s=>{const d=s?.d2,out=[];if(!d)return out;
  if(s.world){for(const q of shelves(s))if(Object.values(d.store?.[q.id]||{}).some(n=>n>0)&&PLx().reachable(s,q.deck))out.push({id:q.id,name:q.id==='shelf1'?'regálu v dílně':q.id==='shelf2'?'regálu u Marty':`regálu (${PLx().get(s,q.deck)?.name||'plošina'})`});return out;}
  if(d.shelf2)out.push({id:'shelf2',name:'regálu u Marty'});
  for(const it of d.furnishing?.items||[])if(it?.type==='shelf'&&it.deck==='marta'&&shelfOk(s,it.id))out.push({id:it.id,name:'regálu na Martině plošině'});return out;};
 function martaPool(s,k){const out=[];if(!POOL.includes(k))return out;for(const sh of martaShelves(s)){const n=countOf(s.d2.store?.[sh.id]?.[k]);if(n>0)out.push({id:sh.id,name:sh.name,n});}return out;}
 function martaStock(s,k){const shelves=martaPool(s,k),shelf=shelves.reduce((t,x)=>t+x.n,0),inv=countOf(s.inv?.[k]);return {inv,shelf,shelves,have:inv+shelf};}
 // Pouze hráčem zadaná výroba židle může použít prkna v dílně, až po všech původních zdrojích.
 const workshopChair=k=>k==='make:chair';
 function projectStock(s,project,k){
  const st=martaStock(s,k),n=!s.world&&workshopChair(project)&&k==='prkna'&&s.d2.shelf1?countOf(s.d2.store?.shelf1?.prkna):0;
  if(n){st.shelves.push({id:'shelf1',name:'regálu v dílně',n});st.shelf+=n;st.have+=n;}
  return st;
 }
 function chairPayment(s){
  const k='make:chair',st=projectStock(s,k,'prkna');let left=makes[k].cost.prkna;
  if(!active(s)||st.have<left)return null;
  const reg=sh=>({slot:s.d2.store[sh.id],n:sh.n});
  const slots=s.world?[...st.shelves.map(reg),{slot:s.inv,n:st.inv}]:[...st.shelves.filter(sh=>sh.id!=='shelf1').map(reg),{slot:s.inv,n:st.inv},...st.shelves.filter(sh=>sh.id==='shelf1').map(reg)];
  const payment=[];
  for(const {slot,n} of slots){const take=Math.min(n,left);if(take){payment.push({slot,after:n-take});left-=take;}}
  return payment;
 }
 // Cena Martina projektu (zdroj pravdy pro obrazovku i kontrolu před stavbou; test ji porovnává se skutečným odečtem v commit).
 function projectCost(k,s){k=orderKey(k);if(isWorldBuild(k)){const rec=(s||wbState)?.world?.platforms.find(p=>p.id===k.slice(7));return rec?{...rec.cost}:{};}if(Object.hasOwn(makes,k))return {...makes[k].cost};if(isRoofDeck(k)&&(Object.hasOwn(decks,k.slice(9))||isTreeDeckId(k.slice(9))||isWorldId(k.slice(9))))return roofCost(k.slice(9));
  switch(k){case 'roof':return {klady:2};case 'shelf1':case 'shelf2':return {prkna:2};case 'bridgeEast':return {prkna:5};case 'garden':return {prkna:catalog.planter.cost.prkna};default:return {};}}
 const hasMaterials=(s,cost)=>Object.entries(cost).every(([k,n])=>martaStock(s,k).have>=n);
 // ---------- proč zakázka nejde a odkud vzít materiál (jen čtení; nic se neukládá) ----------
 const LABEL={srot:'Šrot',prkna:'Prkna',klady:'Klády',hrebiky:'Hřebíky',soucastky:'Součástky',plachty:'Plachty'};
 // Zdroje pro doplnění; plachty/hřebíky/součástky jsou konečné nebo vzácné, takže hráč musí vědět, kde je hledat.
 function sourceHint(s,k){const d=s.d2||{};
  switch(k){
   case 'srot':return 'šrot leží každý den na dvou místech v lese (od 3. dne), vyhazují ho tam zahrádkáři, další je na vracích u cesty; v nabídce Ukázat cestu vyber „Šrot v lese“';
   case 'plachty':return s.day>=3?'plachtu najdeš u rezavého plotu u cesty jihozápadně od základny (1× denně), další jsou v lesní kůlně'+(d.shed?'':' (výprava od 5. dne)'):'plachty se dají hledat od 3. dne u rezavého plotu u cesty';
   case 'hrebiky':return s.day>=3?'hřebíky najdeš u rezavého plotu po cestě jihozápadně od základny':'hřebíky najdeš od 3. dne u rezavého plotu po cestě jihozápadně od základny';
   case 'soucastky':return d.salvaged?'součástky padají na šrotu u cesty ke kůlně':'součástky jsou v rozbité dodávce nebo na šrotu u cesty';
   case 'prkna':return 'prkna dělá Marta z klád u pily; ulož je do '+(s.world?'regálu':'regálu u Marty')+' nebo je nes v batohu';
   case 'klady':return 'klády nasekáš v lese; ulož je do '+(s.world?'regálu':'regálu u Marty')+' nebo je nes v batohu';
   default:return '';}}
 // Důvod mimo materiál (stavba už stojí, žebřík, nábytek v cestě…); null = dá se postavit, pokud je materiál.
 function otherReason(s,k){const d=s.d2;if(isWorldBuild(k)){const r=PLx().checkBuild(s,k.slice(7));return r.ok||r.missing?null:r.reason;}if(isRoofDeck(k)){const id=k.slice(9),dk=roofDeckOf(s,id);if(!dk)return 'Tahle plošina neexistuje.';
   if(roofBuilt(d,id))return 'Střecha už stojí.';if(dk.key&&!d[dk.key])return 'Plošina ještě nestojí.';const p=checkRoofPosts(s,id);return p.ok?null:p.reason;}
  if(k==='roof'&&!d.tarp)return 'Chybí plachta z kraje lesa.';if(k==='garden'&&!d.garden&&!gardenReady(d))return 'Nejdřív v designéru plošiny vyber místo pro záhonek.';return null;}
 let wbState=null; // projectCost(k,s) nemá stav; zakázka stavby plošiny čte cenu ze záznamu světa
 function blockInfo(s,k){wbState=s;k=orderKey(k);const cost=projectCost(k,s);
  const rows=Object.entries(cost).filter(([,n])=>n>0).map(([r,need])=>{const st=projectStock(s,k,r);return {key:r,label:LABEL[r]||r,need,have:st.have,short:Math.max(0,need-st.have),source:sourceHint(s,r)};});
  const miss=rows.filter(r=>r.short>0),other=otherReason(s,k),ok=!miss.length&&!other&&canMarta(s,k);
  const parts=[];if(other)parts.push(other);if(miss.length)parts.push(`Chybí ${miss.map(r=>amount(r.key,r.short)).join(', ')} (${miss.map(r=>r.source).filter(Boolean).join('; ')})`);
  return {key:k,name:martaNames[k]||k,rows,miss,other,ok,text:ok?'Materiál stačí.':(parts.join('. ')||'Zatím to nejde postavit.')+'.'};}

 // Stav všech zakázek ve frontě pro panel „Martiny zakázky“ a pro testy.
 function queueStatus(s){const d=s.d2,j=d.job;return d.queue.map((k,i)=>{const working=j?.actor==='marta'&&j.key===k;
  if(d.marta?.ladderLanding)return {key:k,name:projects[k]||k,status:'Marta čeká u žebříku na bezpečný průchod',blocked:true};
  if(working&&(!workshopChair(k)||canMarta(s,k)))return {key:k,name:projects[k]||k,status:'Marta staví',blocked:false};
  if(k==='install')return {key:k,name:projects[k]||k,status:can(s,k)?'Připraveno ke stavbě':'Čeká na hotový kus',blocked:!can(s,k)};
  const b=blockInfo(s,k);
  if(!b.ok)return {key:k,name:projects[k]||k,status:b.other?`Nejde: ${b.other.replace(/\.$/,'')}`:`Čeká na materiál: chybí ${b.miss.map(r=>amount(r.key,r.short)).join(', ')}`,blocked:true,text:b.text};
  return {key:k,name:projects[k]||k,status:i>0?'Ve frontě':'Připraveno ke stavbě',blocked:false};});}
 // Běží fn nad "virtuálním batohem" = batoh + regály Marty. Po skončení se rozdíl rozdělí zpět: nejdřív regály, pak batoh. Bez zápisu (write=false) se nic nemění.
 function asMarta(s,fn,write){const real=s.inv,virt={...real},pool={};
  for(const k of POOL){const n=martaPool(s,k).reduce((t,x)=>t+x.n,0);pool[k]=n;virt[k]=countOf(real[k])+n;}
  s.inv=virt;let r;try{r=fn();}finally{s.inv=real;}
  if(!write)return r;
  for(const k of POOL){const total=countOf(real[k])+pool[k],now=virt[k];
   if(!Number.isSafeInteger(now)||now<0||now>total+1e9)continue;
   if(now>=total){if(now>total)real[k]=countOf(real[k])+(now-total);continue;} // vzniklo (nenastává při stavbě), jde do batohu
   let used=total-now;for(const sh of martaShelves(s)){if(used<=0)break;const st=s.d2.store?.[sh.id],have=countOf(st?.[k]),take=Math.min(have,used);if(take){st[k]=have-take;used-=take;}}
   real[k]=countOf(real[k])-used;}
  for(const k of Object.keys(virt))if(!POOL.includes(k)&&virt[k]!==real[k])real[k]=virt[k];
  return r;}
 const canMarta=(s,k)=>workshopChair(k)?!!chairPayment(s):asMarta(s,()=>can(s,k),false);
 function commitMarta(s,k){
  if(!workshopChair(k))return asMarta(s,()=>commit(s,k),true);
  if(!s.d2.queue.includes(k))return;
  const payment=chairPayment(s);if(!payment)return;
  for(const {slot,after} of payment)slot.prkna=after;
  recordMade(s.d2,makes[k].type,s);finishProject(s.d2,k);
 }
 const pooledJob=j=>!!j&&j.actor==='marta'&&!j.personal;
 const wordsOf={srot:['kus šrotu','kusy šrotu','kusů šrotu'],prkna:['prkno','prkna','prken'],klady:['kláda','klády','klád'],hrebiky:['hřebík','hřebíky','hřebíků'],soucastky:['součástka','součástky','součástek'],plachty:['plachta','plachty','plachet']};
 const amount=(k,n)=>`${n} ${(wordsOf[k]||[k,k,k])[n===1?0:n<5&&n>0?1:2]}`;
 // Co Marta právě žádá a kolik toho je k dispozici (a odkud). Jen čtení.
 function martaNeeds(s){const n=martaNeedsMain(s);if(!n)return n;const d=s.d2;
  // zakázky, které čekají (a Marta mezitím dělá jinou): říct proč a co chybí, ne jen mlčet
  n.waiting=(d.queue||[]).filter(k=>k!=='install'&&k!==n.key&&!(d.job?.actor==='marta'&&d.job.key===k)).map(k=>blockInfo(s,k)).filter(b=>!b.ok).map(b=>({key:b.key,name:b.name,rows:b.rows,text:`${b.name}: ${b.text}`}));
  if(n.waiting.length&&n.state==='job')n.text+=` Čeká: ${n.waiting.map(w=>w.text).join(' ')}`;
  if(n.state==='queue'){const b=blockInfo(s,n.key);if(b.other){n.text=`Marta nemůže začít „${n.name}“: ${b.text}`;n.rows=b.rows.map(r=>({...r,ok:r.short===0,shortText:amount(r.key,r.short),inv:martaStock(s,r.key).inv,shelf:martaStock(s,r.key).shelf,shelves:martaStock(s,r.key).shelves}));}else if(!n.ok)n.text+=' '+b.rows.filter(r=>r.short>0).map(r=>`${r.label}: ${r.source}.`).join(' ');}
  if(d.marta?.ladderLanding)n.text='Marta čeká u žebříku na bezpečný průchod. Zakázka zůstává ve frontě.';
  n.where=n.rows.filter(r=>!r.ok&&r.short>0).map(r=>`${r.label}: ${sourceHint(s,r.key)}`);
  return n;}
 function martaNeedsMain(s){const d=s?.d2;if(!d)return null;const j=d.job;let key=null,state=null;
  if(pooledJob(j)){key=orderKey(j.key);state='job';}else if(d.queue?.length){const q=d.queue.find(k=>k!=='install')||d.queue[0];key=orderKey(q);state='queue';}
  if(!key)return null;const name=martaNames[key]||key,cost=projectCost(key,s);
  const rows=Object.entries(cost).filter(([,n])=>n>0).map(([k,need])=>{const st=projectStock(s,key,k);return {key:k,label:{srot:'Šrot',prkna:'Prkna',klady:'Klády',hrebiky:'Hřebíky',soucastky:'Součástky',plachty:'Plachty'}[k]||k,shortText:amount(k,Math.max(0,need-st.have)),need,inv:st.inv,shelf:st.shelf,shelves:st.shelves,have:st.have,short:Math.max(0,need-st.have),ok:st.have>=need};});
  const ok=rows.every(r=>r.ok),parts=r=>[`${r.inv} v batohu`,...r.shelves.map(x=>`${x.n} v ${x.name}`)];
  const text=rows.length?`Marta potřebuje: ${rows.map(r=>amount(r.key,r.need)).join(', ')}. K dispozici: ${rows.map(r=>`${amount(r.key,r.have)} (${parts(r).join(' + ')})`).join('; ')}. ${ok?(state==='job'?'Materiál stačí.':'Materiál stačí, jakmile Marta začne.'):'Chybí '+rows.filter(r=>!r.ok).map(r=>amount(r.key,r.short)).join(', ')+'.'}`:`Marta pracuje na zakázce „${name}“, materiál nepotřebuje.`;
  return {key,name,state,rows,ok,text};}
 // Levý zadní roh je stejný pro náhled, uložení i kolize; při liché rotaci se mění jen rozměry.
function deckFor(s,id){
  if(s?.world&&isWorldId(id))return WGx().deck(s,id);
  if(Object.hasOwn(decks,id))return decks[id];
  if(!/^p[1-9]\d*$/.test(id))return null;
  return null;
 }
 const footprint=({type,deck,col,row,rot},dk=decks[deck])=>{const [l,b]=dk.rect,[w,d]=cells(type,rot);
  return [l+col*cellSize,b+row*cellSize,l+(col+w)*cellSize,b+(row+d)*cellSize];};
 const cells=(type,rot)=>{const [w,d]=catalog[type].cells;return catalog[type].shape?[w,d]:rot%2?[d,w]:[w,d];};
 // Tvarované kusy (oblouková lavice): buňky tvaru v rámečku w×d, otočené o rot×90° stejně jako model ve scéně (x,z)->(-z,x) kolem středu.
 const shapeCells=(type,rot)=>{const sh=catalog[type].shape;if(!sh)return null;const [w,d]=catalog[type].cells;
  return sh.map(([c,r])=>{let x=c-(w-1)/2,z=r-(d-1)/2;for(let k=0;k<(rot||0)%4;k++)[x,z]=[-z,x];return [Math.round(x+(w-1)/2),Math.round(z+(d-1)/2)];});};
 // Skutečné obdélníky kusu ve světě (kolize, překryvy, náhled); obyčejný kus = jeden obdélník, tvarovaný = po buňkách.
 const rectsOf=(i,dk=decks[i.deck])=>{const sc=shapeCells(i.type,i.rot);if(!sc)return [footprint(i,dk)];const [l,b]=dk.rect;return sc.map(([c,r])=>[l+(i.col+c)*cellSize,b+(i.row+r)*cellSize,l+(i.col+c+1)*cellSize,b+(i.row+r+1)*cellSize]);};
 const anyOverlap=(A,B)=>A.some(a=>B.some(b=>overlaps(a,b)));
 const overlaps=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
 const pinnedBox=({at:[x,z],size:[w,d]})=>[x-w/2,z-d/2,x+w/2,z+d/2];
 const reject=reason=>({ok:false,reason});
 // ----- nový svět: nábytek, objednávky a střechy jdou přes platforms.js (cmd.deck = id plošiny 'plN') -----
 function worldCheck(s,cmd){const W=WGx(),Pl=PLx(),d=s.d2,op=cmd?.op,it=cmd?.id!=null?W.item(s,cmd.id):null,pl=cmd?.deck??it?.pl;
  if(op==='roof')return checkRoof(s,pl);
  if(op==='cancelOrder')return W.orders(s).some(o=>o.id===cmd.id)?{ok:true,id:cmd.id}:reject('Tato objednávka už neexistuje.');
  if(op==='order'){
   if(cmd.type==='planter'){if(!d||s.day<3)return reject('Záhonek půjde založit od třetího dne.');if(d.garden)return reject('Záhonek už stojí – v designéru ho přesuneš jako jiný kus nábytku.');
    if(!Pl.get(s,pl)||!Pl.reachable(s,pl))return reject('Na tuto plošinu se nedostaneš (chybí žebřík nebo lávka).');const g=W.orders(s).find(o=>o.garden);
    const r=Pl.checkItem(s,{op:'place',type:'planter',pl,col:cmd.col,row:cmd.row,rot:cmd.rot|0,ignoreOrder:g?.id,force:true});return r.ok||r.reason==='Tento kus nemáš ve skladu.'?{ok:true,type:'planter'}:r;}
   if(!d||s.day<3||!d.marta?.here)return reject('Marta tu ještě není, nemá kdo nábytek vyrobit.');
   if(!orderable(cmd.type))return reject('Tohle Marta vyrobit neumí.');
   const need=makes['make:'+cmd.type].requires;if(need&&!d[need])return reject('Tenhle kus Marta vyrobí až po postavení vodního kola.');
   if(!Pl.get(s,pl)||!Pl.reachable(s,pl))return reject('Na tuto plošinu se Marta nedostane (chybí žebřík nebo lávka).');
   return Pl.checkItem(s,{op:'order',type:cmd.type,pl,col:cmd.col,row:cmd.row,rot:cmd.rot|0});}
  if((op==='remove'||op==='move')&&it&&(d?.wires||[]).some(w=>w.a===it.type+':'+it.id||w.b===it.type+':'+it.id))return reject('Nejdřív odpoj kabel.');
  if(op==='remove'&&it){if(it.fix&&it.fix!=='fire')return reject(`${W.FIX_NAME[it.fix]} jde jen přesunout, ne uklidit do skladu.`);
   if(it.type==='shelf'&&shelfContents(s,it.id).total>0)return reject('Nejdřív regál vyprázdni.');}
  return Pl.checkItem(s,{op,type:cmd.type,id:cmd.id,pl,col:cmd.col,row:cmd.row,rot:cmd.rot??it?.rot??0,ignoreOrder:cmd.ignoreOrder});}
 function worldApply(s,cmd){const r=worldCheck(s,cmd);if(!r.ok)return r;const Pl=PLx(),d=s.d2,w=s.world;
  if(cmd.op==='cancelOrder')return cancelOrder(s,cmd.id);
  if(cmd.op==='roof'){const id=cmd.deck,home=Pl.all(s)[0]?.id===id&&!d.cover,cost=home?{klady:2}:roofCost(id);
   for(const [k,n] of Object.entries(cost))s.inv[k]=(s.inv[k]||0)-n;if(home)d.cover=true;else (d.roofs||={})[id]=true;
   const rec=w.platforms.find(p=>p.id===id);if(rec)rec.roof=true;w.rev=(w.rev|0)+1;return {ok:true,roof:true};}
  if(cmd.op==='order'&&cmd.type==='planter'){w.orders=w.orders.filter(o=>!o.garden);w.orders.push({id:'og'+(w.serial.or=(w.serial.or|0)+1),type:'planter',pl:cmd.deck,col:cmd.col,row:cmd.row,rot:cmd.rot|0,garden:true});w.rev=(w.rev|0)+1;
   const had=!!d.gardenSpot;d.gardenSpot={deck:cmd.deck,col:cmd.col,row:cmd.row};if(!d.queue.includes('garden')&&d.marta?.here&&assignable(s,'garden'))d.queue.push('garden');return {ok:true,garden:true,moved:had};}
  const it=cmd.id!=null?WGx().item(s,cmd.id):null;
  const res=Pl.applyItem(s,{op:cmd.op,type:cmd.type,id:cmd.id,pl:cmd.deck??it?.pl,col:cmd.col,row:cmd.row,rot:cmd.rot??it?.rot??0});
  if(res.ok&&cmd.op==='order'){if(cmd.maker&&cmd.maker!=='marta'&&CREW.includes(cmd.maker))(d.makers||={})[res.id]=cmd.maker;syncOrders(s);}
  syncFixtures(s);return res;}
 function checkFurniture(s,cmd){if(s?.world)return worldCheck(s,cmd);const f=s.d2?.furnishing,op=cmd?.op;
  if(op==='roof')return checkRoof(s,cmd.deck);
  if(op==='order'&&cmd.type==='planter')return checkGardenSpot(s,cmd);
  if(op==='order')return checkOrder(s,cmd);
  if(op==='cancelOrder')return orderOf(s,cmd.id)?{ok:true,id:cmd.id}:reject('Tato objednávka už neexistuje.');
  if(op==='move'&&typeof cmd.id==='string'&&cmd.id.startsWith('fix:'))return checkFixture(s,cmd);
  if(!['place','move','remove'].includes(op))return reject('Tuto úpravu nábytku nelze provést.');
  const old=op==='place'?null:placed(s,cmd.id);
  if(op!=='place'&&!old)return reject('Tento kus nábytku už na plošině není.');
  if(old?.type==='shelf'&&reservedPlanks(s,old.id))return {...reject('V regálu jsou prkna rezervovaná pro dovoz.'),reasonCode:'RESERVED'};
  if((op==='remove'||op==='move')&&['lamp','solar','turbine','battery'].includes(old?.type)&&(s.d2.wires||[]).some(w=>w.a===old.type+':'+old.id||w.b===old.type+':'+old.id))return reject('Nejdřív odpoj kabel.');
  if(op==='remove'){
   if(old.type==='shelf'&&shelfContents(s,old.id).total>0)return reject('Nejdřív regál vyprázdni.');
   if(old.type==='bed'){const h=Com?.holderOfItem(s,old.id);if(h)return reject(`Palanda je přiřazená (${Com.byId(h.id).name} tu spí). Nejdřív ji uvolni.`);}
   return {ok:true,id:old.id};
  }
  const {type,deck}=old||cmd,{col,row,rot}=cmd,gardenCmd=!!cmd.gardenSpot;
  if(!Object.hasOwn(catalog,type)||type==='planter'&&!gardenCmd)return reject('Tento druh nábytku nelze volně umístit.');
  const target=deckFor(s,deck);
  if(!target?.editable||!gardenCmd&&!fitsDeck(type,deck))return reject('Tento nábytek na tuto plošinu nepatří.');
  if(!s.d2||(target.key&&!s.d2[target.key]))return reject('Plošina ještě nestojí.');
  if(![col,row,rot].every(Number.isInteger)||rot<0||rot>3)return reject('Vyber platnou buňku a otočení od 0 do 3.');
  const [l,b,r,front]=target.rect,[w,d]=cells(type,rot);
  if(col<0||row<0||col+w>Math.floor((r-l)/cellSize+1e-8)||row+d>Math.floor((front-b)/cellSize+1e-8))return reject('Nábytek se nevejde do mřížky plošiny.');
  const box=footprint({type,deck,col,row,rot},target),mine=rectsOf({type,deck,col,row,rot},target);
  if(catalog[type].hugsTrunk){const tr=deckPinRaw(deck,'trunk')||(target.pinned||[]).find(p=>p.id==='trunk');if(!tr||!(tr.at[0]>box[0]&&tr.at[0]<box[2]&&tr.at[1]>box[1]&&tr.at[1]<box[3]))return reject('Lavice se staví kolem kmene: přisuň ji tak, aby kmen stál v jejím oblouku.');}
  const fireAt=type==='cauldron'&&deck==='workshop'&&s.d2.firePit?fixturePos(s,'fire'):null;
  const onHearth=fireAt&&col===Math.floor((fireAt[0]-l)/cellSize)&&row===Math.floor((fireAt[1]-b)/cellSize);
  if(!onHearth&&pinnedView(s,deck).some(p=>!(p.until&&s.d2[p.until])&&!(gardenCmd&&p.garden)&&anyOverlap(mine,[pinnedBox(p)])))return reject('Tady stojí nebo je vyhrazené pevné vybavení (u kmene nebo na průchodu).');
  if(f?.items.some(i=>i!==old&&i.deck===deck&&anyOverlap(catalog[type].hugsTrunk?[box]:mine,rectsOf(i,target))))return reject('Tady už stojí jiný kus nábytku (oblouk kolem kmene musí zůstat celý volný).');
  if((f?.orders||[]).some(o=>o.id!==cmd.ignoreOrder&&o.deck===deck&&anyOverlap(mine,rectsOf(o,target))))return reject('Tady je vyhrazené místo pro kus, který Marta právě vyrábí nebo instaluje.');
  if(target.treeHousing){
   const boxes=[...f.items.filter(i=>i.deck===deck&&i!==old),...(f.orders||[]).filter(o=>o.deck===deck&&o.id!==cmd.ignoreOrder&&o.id!==cmd.id)].map(i=>footprint(i,target)); // i místa rezervovaná objednávkami
   boxes.push(box);
   if(!bunkAccess(target,boxes))return reject('Nech volnou cestu od lávky ke každému kusu nábytku.');
  }
  if(gardenCmd&&mine.some(r=>r[0]<target.rect[0]+.3&&r[2]>target.rect[2]-.3&&r[1]<target.rect[1]+.3&&r[3]>target.rect[3]-.3))return reject('Záhonek by zabral celou plošinu.');
  if(op==='place'&&!cmd.order&&!(f?.stock[type]>0))return reject('Tento nábytek nemáš ve skladu.');
  return old?{ok:true,id:old.id,...(onHearth?{hearth:true}:{})}:{ok:true,...(onHearth?{hearth:true}:{})};
 }
 function applyFurniture(s,cmd){if(s?.world)return worldApply(s,cmd);const result=checkFurniture(s,cmd);if(!result.ok)return result;
  const d=s.d2,f=d.furnishing,{op,type,deck,col,row,rot}=cmd;
  if(op==='order'&&type==='planter'){const had=!!d.gardenSpot;d.gardenSpot={deck,col,row};if(!d.garden&&!d.queue.includes('garden')&&d.marta?.here&&assignable(s,'garden'))d.queue.push('garden');return {ok:true,garden:true,moved:had||!!d.garden};}
  if(op==='order')return placeOrder(s,cmd);
  if(op==='cancelOrder')return cancelOrder(s,cmd.id);
  if(op==='roof'){const i=s.inv,c=roofCost(cmd.deck);for(const [k,n] of Object.entries(c))i[k]-=n;
   if(cmd.deck==='workshop')d.cover=true;else (d.roofs||={})[cmd.deck]=true;return result;}
  if(op==='move'&&result.fixture){const r=cmd.rot===1?1:0;(d.fixtures||={})[result.fixture]=r?{at:[cmd.x,cmd.z],rot:1}:{at:[cmd.x,cmd.z]};
   if(result.fixture==='fire'){const pot=f.items.find(i=>i.type==='cauldron'&&i.hearth);if(pot){const [l,b]=decks.workshop.rect;pot.col=Math.floor((cmd.x-l)/cellSize);pot.row=Math.floor((cmd.z-b)/cellSize);}}
   syncFixtures(s);return result;}
  if(op==='place'){const id='f'+(++f.serial);f.stock[type]--;f.items.push({id,type,deck,col,row,rot,...(result.hearth?{hearth:true}:{})});return {ok:true,id};}
  const old=placed(s,result.id);
  if(old.type==='cauldron')d.cauldronFuel=0;
  if(op==='move'){Object.assign(old,{col,row,rot});if(result.hearth)old.hearth=true;else delete old.hearth;}
  else{f.items=f.items.filter(i=>i!==old);f.stock[old.type]=(f.stock[old.type]||0)+1;
   if(old.type==='shelf'&&d.store)delete d.store[old.id];if(d.shelfOpen===old.id)d.shelfOpen=null;}
  return result;
 }

 // ---------- objednávky nábytku u Marty (s.d2.furnishing.orders) ----------
 // Hráč v designéru vybere druh a místo; objednávka jen REZERVUJE místo. Skutečně: Marta vyrobí kus (make:<typ> → sklad, suroviny se odečtou při dokončení výroby),
 // pak dojde na plošinu a nainstaluje ho zakázkou 'install' (sklad −1, kus se objeví až při dokončení práce). Nic se nezapisuje okamžitě.
 const ORDER_MAX=4,orderOf=(s,id)=>(s.d2?.furnishing?.orders||[]).find(o=>o.id===id);
 const orderable=type=>Object.hasOwn(catalog,type)&&type!=='planter'&&Object.hasOwn(makes,'make:'+type);
 const levelReachable=(s,level)=>BaseLayoutRef.path(decks.workshop.level,level).every(l=>{const dk=BaseLayoutRef.byLevel[l];return l===0||!dk||!dk.key||!!s.d2[dk.key];});
 // Lesní plošina (p1, p2, …) je dosažitelná, když stojí ona i všechny plošiny pod ní a jejich kořen na základně.
 function reachable(s,deckId){
  if(s?.world)return isWorldId(deckId)&&PLx().reachable(s,deckId);
  const tg=Object.hasOwn(decks,deckId)?decks[deckId]:null;if(!tg||!tg.editable)return false;
  return levelReachable(s,tg.level);}
 function checkOrder(s,cmd){const d=s.d2,{type,deck,col,row,rot}=cmd;
  if(!d||s.day<3||!d.deck2||!d.marta?.here)return reject('Marta tu ještě není, nemá kdo nábytek vyrobit.');
  if(!orderable(type))return reject('Tohle Marta vyrobit neumí.');
  const need=makes['make:'+type].requires;if(need&&!d[need])return reject('Tenhle kus Marta vyrobí až po postavení vodního kola.');
  if((d.furnishing?.orders||[]).length>=ORDER_MAX)return reject(`Marta má nejvýš ${ORDER_MAX} objednávky najednou. Počkej, až některou dokončí.`);
  if(!deckFor(s,deck)||!reachable(s,deck))return reject('Na tuto plošinu se Marta nedostane (chybí žebřík nebo lávka).');
  return checkFurniture(s,{op:'place',type,deck,col,row,rot,order:true});}
 // Místo pro záhonek (2×2 buňky) na kterékoli dosažitelné plošině; postavený záhonek se tím přestěhuje i se zasazenými bramborami.
 function checkGardenSpot(s,cmd){const d=s.d2,{deck,col,row}=cmd;if(!d||s.day<3)return reject('Záhonek půjde založit od třetího dne.');
  if(!deckFor(s,deck)||!reachable(s,deck))return reject('Na tuto plošinu se nedostaneš (chybí žebřík nebo lávka).');
  return checkFurniture(s,{op:'place',type:'planter',deck,col,row,rot:0,order:true,gardenSpot:true});}
 function placeOrder(s,cmd){const r=checkOrder(s,cmd);if(!r.ok)return r;const f=s.d2.furnishing,id='o'+((f.orderSerial=(f.orderSerial|0)+1));
  (f.orders||=[]).push({id,type:cmd.type,deck:cmd.deck,col:cmd.col,row:cmd.row,rot:cmd.rot});syncOrders(s);return {ok:true,id};}
 function cancelOrder(s,id){if(s.world){const o=WGx().orders(s).find(x=>x.id===id);if(o?.garden){s.d2.gardenSpot=null;cancel(s,'garden');}
   const short=()=>o&&!o.garden&&WGx().orders(s).filter(x=>!x.garden&&x.type===o.type).length>(s.world.stock[o.type]||0),was=short();PLx().cancelOrder(s,id);
   if(s.d2.job?.key==='install'&&s.d2.job.order===id)s.d2.job=null;
   if(was&&!short()){const k='make:'+o.type,h=crewHolder(s,k);cancel(s,k);if(h)crewCancel(s,h,k);} // kus už nikdo nechce: nevyrábět (suroviny se odečítají až při dokončení)
   syncOrders(s);return {ok:true,id};}const f=s.d2.furnishing,o=orderOf(s,id);if(o&&o.haul>0)f.stock[o.type]=(f.stock[o.type]||0)+1; // kus, který nese Jirka nebo leží na místě, se vrací do skladu
  f.orders=(f.orders||[]).filter(o=>o.id!==id);syncOrders(s);return {ok:true,id};}
 const orderSpace=(s,o)=>checkFurniture(s,{op:'place',type:o.type,deck:o.deck,col:o.col,row:o.row,rot:o.rot,order:true,ignoreOrder:o.id});
 // První objednávka, kterou může Marta teď instalovat: kus je ve skladu, místo je pořád volné a plošina dosažitelná.
 const orderOk=(s,o)=>orderSpace(s,o).ok&&reachable(s,o.deck);
 // Marta instaluje kus, který Jirka donesl na místo (haul 2), nebo kus ze skladu, pokud ho nikdo nenese (haul 0) a pomocník je nedostupný/čekání vypršelo.
 let haulerOn=false;const HOLD=45,setHauler=v=>{haulerOn=!!v;};
 const readyOrder=s=>s?.world?WGx().orders(s).find(o=>!o.garden&&(s.world.stock[o.type]||0)>0&&PLx().reachable(s,o.pl)&&WGx().spaceOk(s,o))||null:(s.d2?.furnishing?.orders||[]).find(o=>o.haul===2?orderOk(s,o):!o.haul&&(s.d2.furnishing.stock[o.type]||0)>0&&(!haulerOn||o.noHaul||!Object.hasOwn(decks,o.deck))&&orderOk(s,o))||null;
 // ----- roznášení (Jirka, member-work.js): kus se odečte ze skladu při vzetí (haul 1, nese ho m.haul), předáním leží na místě (haul 2), instalací zmizí objednávka i kus -----
 const haulCandidate=s=>{if(!active(s)||s.world)return null;const f=s.d2.furnishing;return (f?.orders||[]).find(o=>!o.haul&&!o.noHaul&&Object.hasOwn(decks,o.deck)&&(f.stock[o.type]||0)>0&&s.d2.job?.order!==o.id&&orderOk(s,o))||null;}; // na lesní plošiny nosí kus rovnou Marta
 function haulTake(s,id){const o=orderOf(s,id),f=s.d2.furnishing;if(!o||o.haul||o.noHaul||!Object.hasOwn(decks,o.deck)||!(f.stock[o.type]>0)||!active(s)||s.d2.job?.order===id||!orderOk(s,o))return null;f.stock[o.type]--;o.haul=1;delete o.wait;return {id:o.id,type:o.type};}
 const haulHolds=(s,id)=>orderOf(s,id)?.haul===1;
 function haulDeliver(s,id){const o=orderOf(s,id);if(!o||o.haul!==1)return false;o.haul=2;return true;}
 function haulGiveBack(s,id,refuse){const o=orderOf(s,id),f=s.d2.furnishing;if(!o||o.haul!==1)return false;o.haul=0;f.stock[o.type]=(f.stock[o.type]||0)+1;if(refuse)o.noHaul=1;return true;}
 function haulSite(s,id){const o=orderOf(s,id),dk=o&&deckFor(s,o.deck);if(!dk)return null;const [l,b,r,fr]=footprint(o,dk);return {deck:o.deck,level:dk.level,x:(l+r)/2,y:dk.y,z:(b+fr)/2};}
 // Po načtení: nosič musí odpovídat objednávce se stavem haul 1 (jednou, bez nákladu klád); jinak se kus vrátí do skladu (nikdy se nepřipisuje nic navíc).
 function haulReconcile(s){const d=s?.d2,f=d?.furnishing;if(!d)return;const held=new Set();
  for(const m of d.community?.members||[]){if(!m||m.haul==null)continue;const h=m.haul,o=h&&typeof h==='object'?orderOf(s,h.id):null;
   if(o&&o.haul===1&&!held.has(o.id)&&!(m.carry>0)){held.add(o.id);m.haul={id:o.id,type:o.type};}else delete m.haul;}
  for(const o of f?.orders||[])if(o.haul===1&&!held.has(o.id)){o.haul=0;f.stock[o.type]=(f.stock[o.type]||0)+1;}}
 const haul={candidate:haulCandidate,take:haulTake,holds:haulHolds,deliver:haulDeliver,giveBack:haulGiveBack,site:haulSite,refuse:(s,id)=>{const o=orderOf(s,id);if(o&&!o.haul)o.noHaul=1;}};
 // Udržuje frontu Marty konzistentní s objednávkami: chybějící výroba (po jednom kuse na druh) a jediný záznam 'install'.
 // Když se místo objednávky mezitím zablokuje (jiný kus, postel, průchod), Marta kus postaví na nejbližší volné místo téže plošiny.
 const relocTried=new WeakMap();
 function relocateOrder(s,o){if(o.haul===1||!reachable(s,o.deck)||orderSpace(s,o).ok)return false;const now=s.d2.clock||0,last=relocTried.get(o);if(last!=null&&Math.abs(now-last)<5)return false;relocTried.set(o,now);
  const dk=deckFor(s,o.deck);if(!dk)return false;const [l,b,r,f]=dk.rect,cols=Math.floor((r-l)/cellSize+1e-8),rows=Math.floor((f-b)/cellSize+1e-8),old=footprint(o,dk),cx=(old[0]+old[2])/2,cz=(old[1]+old[3])/2;let best=null,bd=1e9;
  for(let rot=0;rot<4;rot++)for(let col=0;col<cols;col++)for(let row=0;row<rows;row++){const q={...o,col,row,rot},bx=footprint(q,dk),dd=Math.hypot((bx[0]+bx[2])/2-cx,(bx[1]+bx[3])/2-cz)+rot*.01;if(dd>=bd)continue;if(orderSpace(s,q).ok){best=q;bd=dd;}}
  if(!best)return false;Object.assign(o,{col:best.col,row:best.row,rot:best.rot,moved:1});relocTried.delete(o);return true;}
 function syncOrders(s){const d=s.d2,f=d?.furnishing;if(!d||!Array.isArray(d.queue))return;
  if(s.world){const W=WGx(),Pl=PLx(),os=W.orders(s).filter(o=>!o.garden),now=d.clock||0;
   for(const o of os){if(W.spaceOk(s,o)||!Pl.reachable(s,o.pl))continue;const last=relocTried.get(o);if(last!=null&&Math.abs(now-last)<5)continue;relocTried.set(o,now);Pl.relocate(s,o.id);}
   if(!os.length){if(d.queue.includes('install'))d.queue=d.queue.filter(k=>k!=='install');if(d.job?.key==='install'&&d.job.actor==='marta')d.job=null;return;}
   for(const t of new Set(os.map(o=>o.type))){const k='make:'+t,mine=os.filter(o=>o.type===t),short=mine.length>(s.world.stock[t]||0);
    const by=mine.map(o=>d.makers?.[o.id]).find(x=>x&&crewHere(s,x)); // objednávka s výrobcem (Jirka) jde do jeho fronty
    if(!short||crewHolder(s,k)||d.job?.key===k)continue;if(by){d.queue=d.queue.filter(x=>x!==k);crewAssign(s,by,k);continue;}
    if(!d.queue.includes(k)&&assignable(s,k))d.queue.push(k);}
   if(d.makers)for(const id of Object.keys(d.makers))if(!os.some(o=>o.id===id))delete d.makers[id];
   if(!d.queue.includes('install')&&d.job?.key!=='install')d.queue.push('install');return;}
  if(!f)return;const os=f.orders||[];
  for(const o of os)relocateOrder(s,o);
  if(!os.length){if(d.queue.includes('install'))d.queue=d.queue.filter(k=>k!=='install');if(d.job?.key==='install'&&d.job.actor==='marta')d.job=null;return;}
  for(const t of new Set(os.map(o=>o.type))){const k='make:'+t,short=os.filter(o=>o.type===t&&!o.haul).length>(f.stock[t]||0);
   if(short&&!d.queue.includes(k)&&d.job?.key!==k&&assignable(s,k))d.queue.push(k);}
  if(!d.queue.includes('install')&&d.job?.key!=='install')d.queue.push('install');}
 // Stav pro hráče: co s objednávkou je (a proč čeká).
 function orderStatus(s,o){const d=s.d2,f=d.furnishing,k='make:'+o.type;
  if(s.world&&o.garden)return d.garden?'Záhonek stojí':!d.soil?'Záhonek: čeká na hlínu (naber ji v lese)':(s.inv.prkna|0)<catalog.planter.cost.prkna?'Záhonek: čeká na 2 prkna':'Záhonek postaví Marta (nebo ty)';
  if(s.world){if(!PLx().reachable(s,o.pl))return 'Plošina je nedostupná';{const sp=WGx().orderSpace(s,o);if(!sp.ok&&sp.reason!=='Tento kus nemáš ve skladu.')return 'Místo už není volné ani jinde na plošině ('+String(sp.reason||'').replace(/\.$/,'')+'). Uvolni kus místa, nebo objednávku zruš';}
   if(d.job?.key==='install'&&d.job.order===o.id)return 'Marta instaluje';if((s.world.stock[o.type]||0)>0)return 'Vyrobeno, čeká na instalaci';
   {const h=crewHolder(s,k);if(h){const it=crewList(s,h).find(x=>x.key===k),nm=Com?.byId?.(h)?.name||h;return it?.working?nm+' vyrábí':it?.why?nm+' čeká: '+it.why.replace(/\.$/,''):'Ve frontě u '+(h==='jirka'?'Jirky':nm);}}}
  else{
  if(!reachable(s,o.deck))return 'Plošina je nedostupná';{const sp=orderSpace(s,o);if(!sp.ok)return 'Místo už není volné ani jinde na plošině ('+String(sp.reason||'').replace(/\.$/,'')+'). Uvolni kus místa, nebo objednávku zruš';}
  if(d.job?.key==='install'&&d.job.order===o.id)return 'Marta instaluje';
  if(o.haul===1)return `${Com?.byId((s.d2.community?.members||[]).find(m=>m.haul?.id===o.id)?.id)?.name||'Jirka'} nese hotový kus na plošinu`;if(o.haul===2)return 'Kus je na místě, čeká na Martu';
  if((f.stock[o.type]||0)>0)return 'Vyrobeno, čeká na instalaci';}
  if(d.job?.key===k&&(!workshopChair(k)||canMarta(s,k)))return 'Marta vyrábí';
  const need=makes[k].cost,miss=Object.entries(need).flatMap(([r,n])=>{const short=n-projectStock(s,k,r).have;return short>0?[`${short}× ${r}`]:[];});
  return miss.length?'Čeká na materiál (chybí '+miss.join(', ')+')':'Ve frontě u Marty';}
 const installCommit=s=>{if(s.world){const r=PLx().install(s,s.d2.job?.order);if(r.ok)syncFixtures(s);return r.ok;}const d=s.d2,f=d.furnishing,o=(f.orders||[]).find(x=>x.id===d.job?.order);if(!o||o.haul===1)return false;
  const held=o.haul===2;if(held)f.stock[o.type]=(f.stock[o.type]||0)+1; // kus donesený Jirkou se na okamžik vrátí do skladu, place ho zase odečte (jedna cesta pro oba způsoby)
  const undo=()=>{if(held)f.stock[o.type]--;};
  if(!checkFurniture(s,{op:'place',type:o.type,deck:o.deck,col:o.col,row:o.row,rot:o.rot,ignoreOrder:o.id}).ok||!reachable(s,o.deck)){undo();return false;} // nic se nespotřebuje; objednávka čeká dál
  f.orders=f.orders.filter(x=>x!==o);const r=applyFurniture(s,{op:'place',type:o.type,deck:o.deck,col:o.col,row:o.row,rot:o.rot});
  if(!r.ok){f.orders.push(o);undo();return false;}return true;};
 function prepInstallSite(s){if(s.world){const o=readyOrder(s),st=o&&WGx().orderSite(s,o);if(!st)return null;sites.install[0]=st.x;sites.install[1]=st.y;sites.install[2]=st.z;return o;}const o=readyOrder(s),dk=o&&deckFor(s,o.deck);if(!dk)return null;const [l,b,r,fr]=footprint(o,dk),y=dk.y;sites.install[0]=(l+r)/2;sites.install[1]=y;sites.install[2]=(b+fr)/2;return o;}
 // ---------- přesun pevného vybavení (ohniště, kozlík, původní regály) ----------
 // Výchozí poloha = rezerva v base-layout (staré savy); přesun je s.d2.fixtures[klíč]={at:[x,z],rot?} na čtvrtmetrové mřížce.
 // Regály smí i otočit o 90° (rot 1 prohodí rozměry rezervy).
 const fixDefs={};for(const dk of Object.values(decks))for(const [k,def] of Object.entries(dk.fixtures||{}))fixDefs[k]={...def,deck:dk.id};
 const deckPin=(deckId,id)=>decks[deckId].pinned.find(p=>p.id===id);
 const deckPinRaw=(deckId,id)=>Object.hasOwn(decks,deckId)?(decks[deckId].pinned||[]).find(p=>p.id===id):null;
 const finite2=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite);
 const r6=v=>Math.round(v*1e6)/1e6;
 const fixtureRot=(s,key)=>fixDefs[key]?.rotatable&&s?.d2?.fixtures?.[key]?.rot===1?1:0;
 // Poloha kusu: 'fire' | 'saw' | 'sawWork' (pracovní místo Marty u kozlíku) | 'shelf1' | 'shelf2'.
 function fixturePos(s,id){if(s?.world)return WGx().fixturePos(s,id);if(id==='shelf2'&&s?.d2?.martaHome?.shelf){const [x,,z]=s.d2.martaHome.shelf;return [x,z];}
  const key=id==='sawWork'?'saw':id,def=Object.hasOwn(fixDefs,key)?fixDefs[key]:null;if(!def)return null;
  const mv=s?.d2?.fixtures?.[key]?.at,base=finite2(mv)?mv:deckPin(def.deck,key).at,off=id==='sawWork'?def.off.sawWork:[0,0];
  return finite2(mv)||id!=='sawWork'?[r6(base[0]+off[0]),r6(base[1]+off[1])]:deckPin(def.deck,'sawWork').at.slice();}
 const ownerKey=(deckId,pid)=>Object.keys(fixDefs).find(k=>fixDefs[k].deck===deckId&&fixDefs[k].pins.includes(pid));
 // Rezervy plošiny s přesunutým vybavením a postavenými sloupky střechy (přistupují k nim kolize, designér i kontrola nábytku).
 const pinExtras=[]; // doplňkové rezervy (floors.js: pata žebříku na podlahu mezi stromy)
 const gardenPins=(s,deckId)=>{const g=s?.d2?.gardenSpot?.deck===deckId&&gardenSpotPlace(s);if(!g)return [];const [l,b,r,f]=g.box;return [{id:'gardenSpot',at:[(l+r)/2,(b+f)/2],size:[r-l,f-b],garden:true},{id:'gardenAccess',at:[g.site[0],g.site[2]],size:[.6,.6],path:true,garden:true}];};
 function pinnedView(s,deckId){if(s?.world)return [];const deck=deckFor(s,deckId);if(!deck)return [];if(deck.treeHousing)return deck.pinned.concat(s?.d2?.roofs?.[deckId]?roofPostsOf(s,deckId).map((at,i)=>({id:'roofPost'+i,at,size:[.2,.2],roof:true})):[],gardenPins(s,deckId));
  let out=deck.pinned.map(p=>{const k=ownerKey(deckId,p.id);if(!k)return p;const rot=fixtureRot(s,k);return {...p,at:fixturePos(s,p.id),size:rot?[p.size[1],p.size[0]]:p.size};});
  if(s?.d2?.freePlatforms){const d=s.d2;out=out.filter(p=>!(p.id==='toGarden'&&!d.bridgeEast||p.id==='toWest'&&!d.bridgeWest&&!d.westBuild||p.id==='toPlayer'&&!d.playerDeck));}
  if(deckId==='marta'&&s?.d2&&gardenOnMarta(s.d2)){const g=gardenPlace(s);out.push({id:'martaPlanter',at:[g.at[0],g.at[2]],size:[1.05,.65]},{id:'martaPlanterAccess',at:[g.site[0],g.site[2]],size:[.65,.65],path:true});}
  if(deckId!=='workshop'&&s?.d2?.roofs?.[deckId])out=out.concat(roofPosts(deckId).map((at,i)=>({id:'roofPost'+i,at,size:[.2,.2],roof:true})));
  for(const f of pinExtras)out=out.concat(f(s,deckId)||[]);
  out=out.concat(gardenPins(s,deckId));
  return out;}
 const unionBox=boxes=>[Math.min(...boxes.map(b=>b[0])),Math.min(...boxes.map(b=>b[1])),Math.max(...boxes.map(b=>b[2])),Math.max(...boxes.map(b=>b[3]))];
 function fixtureBox(key,x,z,rot=0){const def=Object.hasOwn(fixDefs,key)?fixDefs[key]:null;
  return def?unionBox(def.pins.map(id=>{const sz=deckPin(def.deck,id).size;return pinnedBox({at:[x+(def.off?.[id]?.[0]||0),z+(def.off?.[id]?.[1]||0)],size:rot?[sz[1],sz[0]]:sz});})):null;}
 function fixtureView(s,deckId){if(s?.world)return [];const k=cellSize,dk=decks[deckId];if(!dk)return [];const [l,b]=dk.rect;
  return Object.entries(fixDefs).filter(([,def])=>def.deck===deckId).map(([key,def])=>{const at=fixturePos(s,key),rot=fixtureRot(s,key),aabb=fixtureBox(key,at[0],at[1],rot);
   // buňky, kterých se kus dotýká (hit-test v designéru; výchozí polohy neleží na mřížce)
   const c0=Math.max(0,Math.floor((aabb[0]-l)/k+1e-6)),r0=Math.max(0,Math.floor((aabb[1]-b)/k+1e-6)),c1=Math.ceil((aabb[2]-l)/k-1e-6),r1=Math.ceil((aabb[3]-b)/k-1e-6);
   return {id:'fix:'+key,key,name:def.name,at,aabb,built:!!s.d2?.[def.need],col:c0,row:r0,cells:[Math.max(1,c1-c0),Math.max(1,r1-r0)],rot,rotatable:!!def.rotatable,fixed:true};});}
 // Cíle akcí u kozlíku a regálů (pole sites se mění na místě, platform je drží odkazem).
 function syncFixtures(s){if(s?.world){const W=WGx();W.ensureFixtures(s);const put=(a,k)=>{const p=W.fixturePos(s,k);if(p){a[0]=p[0];a[1]=W.fixtureY(s,k);a[2]=p[1];}};
   for(const k of Object.keys(makes))put(sites[k],'saw');put(sites.shelf1,'shelf1');put(sites.shelf2,'shelf2');put(sites.collector,'collector');if(sites.drawTank!==sites.collector)put(sites.drawTank,'collector');
   const h=PLx().all(s)[0];if(h){const c=[(h.rect[0]+h.rect[2])/2,h.y,(h.rect[1]+h.rect[3])/2];sites.roof[0]=c[0];sites.roof[1]=c[1];sites.roof[2]=c[2];}return s;}
  const saw=fixturePos(s,'saw');
  for(const k of Object.keys(makes)){sites[k][0]=saw[0];sites[k][2]=saw[1];}
  for(const k of ['shelf1','shelf2']){const p=fixturePos(s,k);sites[k][0]=p[0];sites[k][2]=p[1];}sites.shelf2[1]=s.d2?.martaHome?.shelf?.[1]??decks.marta.y;return s;}
 function checkFixture(s,cmd){const key=cmd.id.slice(4),def=Object.hasOwn(fixDefs,key)?fixDefs[key]:null,d=s.d2;
  if(!def)return reject('Tento kus vybavení neznám.');
  if(!d||!d[def.need])return reject('Tohle vybavení ještě nestojí.');
  const {x,z}=cmd,rot=cmd.rot==null?0:cmd.rot;
  if(rot!==0&&rot!==1)return reject('Neplatné otočení.');
  if(rot===1&&!def.rotatable)return reject('Tento kus nejde otočit.');
  if(![x,z].every(Number.isFinite)||[x,z].some(v=>Math.abs(v*4-Math.round(v*4))>1e-6))return reject('Vyber platné místo na plošině.');
  const [l,b,r,f]=decks[def.deck].rect,box=fixtureBox(key,x,z,rot),t=.05,boxes=def.pins.map(id=>{const sz=deckPin(def.deck,id).size;return pinnedBox({at:[x+(def.off?.[id]?.[0]||0),z+(def.off?.[id]?.[1]||0)],size:rot?[sz[1],sz[0]]:sz});});
  if(box[0]<l-t||box[1]<b-t||box[2]>r+t||box[3]>f+t)return reject('Vybavení se nevejde na plošinu.');
  if(pinnedView(s,def.deck).some(p=>!def.pins.includes(p.id)&&!(p.until&&d[p.until])&&!(p.optional&&!d[p.need])&&boxes.some(q=>overlaps(q,pinnedBox(p)))))return reject('Tady stojí nebo je vyhrazené pevné vybavení.');
  if(d.furnishing?.items.some(i=>!(key==='fire'&&i.type==='cauldron'&&i.hearth)&&i.deck===def.deck&&boxes.some(q=>rectsOf(i).some(r=>overlaps(q,r)))))return reject('Tady stojí nábytek – nejdřív ho přesuň.');
  return {ok:true,id:cmd.id,fixture:key};}
 // Marta nestaví stoličku ani truhlu na místě, které mezitím zabral přesunutý regál.
 const marthaBlocked=(s,k)=>{const pin=Object.hasOwn(decks.marta.pinned.find(p=>p.id===k)||{},'at')?decks.marta.pinned.find(p=>p.id===k):null;if(!pin||!pin.optional)return false;
  return Object.entries(fixDefs).some(([fk,def])=>def.deck==='marta'&&s.d2[def.need]&&s.d2.fixtures?.[fk]&&overlaps(pinnedBox(pin),fixtureBox(fk,...fixturePos(s,fk),fixtureRot(s,fk))));};
 // ---------- regály: seznam, obsah a podoba (zásoby v regálu → kusy na polici) ----------
 const countOf=v=>Number.isInteger(v)&&v>0?v:0;
 function shelfContents(s,id){const st=s?.d2?.store?.[id]||{},out={konzervy:countOf(st.konzervy),brambory:countOf(st.brambory),osivo:countOf(st.osivo),hrebiky:countOf(st.hrebiky),prkna:countOf(st.prkna),klady:countOf(st.klady)},pecene=countOf(st.pecene);
  const korinky=countOf(st.korinky),maso=countOf(st.maso),srot=countOf(st.srot);
  return {...out,...(pecene?{pecene}:{}),...(korinky?{korinky}:{}),...(maso?{maso}:{}),...(srot?{srot}:{}),total:out.konzervy+out.brambory+pecene+korinky+maso+out.osivo+out.hrebiky+out.prkna+out.klady+srot};}
 // Konzervy po jedné (max 9), bedny brambor po 3 (max 3), pytlíky osiva po 2 (max 3), krabičky hřebíků po 6 (max 2), prkna po 4 (hromádka, max 6), klády po 2 (špalky, max 4).
 const shelfVisual=c=>({cans:Math.min(9,countOf(c?.konzervy)),crates:Math.min(3,Math.ceil((countOf(c?.brambory)+countOf(c?.pecene)+countOf(c?.korinky)+countOf(c?.maso))/3)),seeds:Math.min(3,Math.ceil(countOf(c?.osivo)/2)),nails:Math.min(2,Math.ceil(countOf(c?.hrebiky)/6)),planks:Math.min(6,Math.ceil(countOf(c?.prkna)/4)),logs:Math.min(4,Math.ceil(countOf(c?.klady)/2)),scrap:Math.min(3,Math.ceil(countOf(c?.srot)/2))});
 function shelves(s){const d=s?.d2,out=[];if(!d)return out;
  if(s.world){const W=WGx();return W.items(s).filter(i=>i.type==='shelf').map(i=>{const v=PLx().get(s,i.pl);if(!v)return null;const at=W.centre(v,i);
   return i.fix?{id:i.fix,kind:'fixed',deck:i.pl,at,rot:i.rot|0,movable:true,item:i.id}:{id:i.id,kind:'crafted',deck:i.pl,col:i.col,row:i.row,rot:i.rot|0,movable:true};}).filter(Boolean);}
  for(const k of ['shelf1','shelf2'])if(d[k]){const def=fixDefs[k],at=fixturePos(s,k);out.push({id:k,kind:'fixed',deck:def.deck,at,rot:fixtureRot(s,k),movable:true});}
  for(const i of d.furnishing?.items||[])if(i.type==='shelf')out.push({id:i.id,kind:'crafted',deck:i.deck,col:i.col,row:i.row,rot:i.rot,movable:true});
  return out;}
 // ---------- plátěná střecha plošiny (kromě pěstební) ----------
 // Hlavní plošina má plachtu z kraje lesa (d.tarp). Další plachty lze najít u plotu a v kůlně.
 const roofCost=id=>id==='workshop'?{klady:2}:{klady:2,prkna:2,plachty:1};
 const roofBuilt=(d,id)=>id==='workshop'?!!d?.cover:!!d?.roofs?.[id];
 const word={klady:['kláda','klády','klád'],prkna:['prkno','prkna','prken'],plachty:['plachta','plachty','plachet']},plural=(k,n)=>`${n} ${word[k][n===1?0:n<5?1:2]}`;
 const missing=(inv,cost)=>Object.entries(cost).filter(([k,n])=>(inv[k]||0)<n).map(([k,n])=>plural(k,n-(inv[k]||0)));
 function worldRoofStatus(s,id){const Pl=PLx(),v=Pl.get(s,id),d=s.d2;if(!v)return {allowed:false,built:false,canBuild:false,cost:{},reason:'Tahle plošina neexistuje.'};
  const home=Pl.all(s)[0]?.id===id&&!d.cover,cost=home?{klady:2}:roofCost(id),built=!!v.roof,miss=missing(s.inv,cost);
  const reason=built?'Střecha už stojí.':v.covered?'Nad celou plošinou je jiná plošina, která jí slouží jako střecha.':v.state!=='built'?'Plošina ještě nestojí.':home&&!d.tarp?'Chybí plachta – najdeš ji na kraji lesa.':miss.length?'Chybí: '+miss.join(' a ')+(cost.plachty&&miss.some(m=>/placht/.test(m))?' (plachtu najdeš u rezavého plotu, případně v lesní kůlně)':'')+'.':'';
  return {allowed:true,built,canBuild:!reason,cost,reason,part:v.overhead==='part'};}
 function roofStatus(s,id){if(s?.world&&isWorldId(id))return worldRoofStatus(s,id);const deck=Object.hasOwn(decks,id)?decks[id]:isTreeDeckId(id)?deckFor(s,id):null,d=s.d2;
  if(!deck)return {allowed:false,built:false,canBuild:false,cost:{},reason:'Tahle plošina neexistuje.'};
  if(!deck.roofable&&!deck.treeHousing)return {allowed:false,built:false,canBuild:false,cost:{},reason:'Pěstební plošina zůstává pod širým nebem – záhon potřebuje slunce i déšť.'};
  const cost=roofCost(id),built=roofBuilt(d,id),miss=missing(s.inv,cost);
  const reason=built?'Střecha už stojí.':id==='player'&&d.upperBuild?.ladder?'Střeše překáží horní žebřík.':deck.key&&!d[deck.key]?'Plošina ještě nestojí.':id==='workshop'&&!d.tarp?'Chybí plachta – najdeš ji na kraji lesa.':miss.length?'Chybí: '+miss.join(' a ')+(cost.plachty&&miss.some(m=>/placht/.test(m))?' (plachtu najdeš u rezavého plotu, případně v lesní kůlně)':'')+'.':'';
  return {allowed:true,built,canBuild:!reason,cost,reason};}
 function checkRoof(s,id){const st=roofStatus(s,id);if(!st.canBuild)return reject(st.reason);if(s?.world)return {ok:true};
  if(id!=='workshop'){const p=checkRoofPosts(s,id);if(!p.ok)return p;}
  return {ok:true};}
 // Přístupný bok palandy musí být dosažitelný z nástupu. Použij stejný poloměr jako při chůzi NPC.
 function bunkAccess(dk,boxes){
  const N=typeof module!=='undefined'?require('./npc-idle.js'):window.NpcIdle;
  const [x,,z]=dk.ladder[1],bounds=dk.rect.map((v,i)=>v+(i<2?-.14:.14));
  const personal=dk.pinned.find(p=>p.id==='ownBed');
  if(personal)boxes=[...boxes,pinnedBox(personal)];
  const safe=(a,b)=>N.safePath(a,b,bounds,boxes,dk.supports);
  const path=p=>safe([x,z],p)||N.plan([x,z],p,safe,bounds,{step:.3,budget:2500});
  if(!dk.pinned.filter(p=>p.path).every(p=>path(p.at)))return null;
  const sites=[];
  for(const [l,b,r,f] of boxes){const u=(l+r)/2,v=(b+f)/2;
   const at=[[l-.28,v],[r+.28,v],[u,b-.28],[u,f+.28]].find(p=>safe(p,p)&&path(p));
   if(!at)return null;sites.push([at[0],dk.y,at[1]]);
  }
  return sites;
 }
 const bunkSites=new WeakMap();
 function accessSites(deck,items){
  if(!deck.treeHousing||!items.length)return null;
  const key=JSON.stringify([deck.rect,deck.pinned,items.map(i=>[i.id,i.col,i.row,i.rot])]);
  const cached=bunkSites.get(items[0]);if(cached?.key===key)return cached.sites;
  const sites=bunkAccess(deck,items.map(i=>footprint(i,deck)));bunkSites.set(items[0],{key,sites});return sites;
 }
 function furnitureView(s,deckId){if(s?.world)return isWorldId(deckId)?WGx().view(s,deckId):[];const deck=deckFor(s,deckId);
  if(!deck||(deck.key&&!s.d2?.[deck.key]))return [];
  const [left,back,right,front]=deck.rect,y=deck.y;
  const items=(s.d2?.furnishing?.items||[]).filter(i=>i.deck===deckId);
  const access=accessSites(deck,items);return items.map((i,index)=>{
   const aabb=footprint(i,deck),[l,b,r,f]=aabb,pos=i.hearth?fixturePos(s,'fire'):null,x=pos?pos[0]:(l+r)/2,z=pos?pos[1]:(b+f)/2;
   // Před kusem podél +z; u hrany vyber stranu, kde se dá stát na palubě.
   const site=f+.25<front?[x,y,f+.25]:b-.25>back?[x,y,b-.25]:r+.25<right?[r+.25,y,z]:l-.25>left?[l-.25,y,z]:[x,y,(f+front)/2];
   return {id:i.id,type:i.type,x,y,z,rot:i.rot,hearth:!!i.hearth,aabb,aabbs:rectsOf(i,deck),site:access?.[index]||site};
  });
 }
 function ensureCauldron(s){const d=s.d2,f=d.furnishing;if(!d.firePit||d.cauldronIntroduced)return;
  if(s.world){d.cauldronIntroduced=true;s.world.stock.cauldron=(s.world.stock.cauldron||0)+1;s.world.rev=(s.world.rev|0)+1;return;}
  d.cauldronIntroduced=true;const [x,z]=fixturePos(s,'fire'),[l,b]=decks.workshop.rect;
  f.serial=Math.max(Number.isSafeInteger(f.serial)?f.serial:0,...f.items.map(i=>/^f\d+$/.test(i.id||'')?Number(i.id.slice(1)):0).filter(Number.isSafeInteger));
  f.items.push({id:'f'+(++f.serial),type:'cauldron',deck:'workshop',col:Math.floor((x-l)/cellSize),row:Math.floor((z-b)/cellSize),rot:0,hearth:true});}
 function useFurniture(s,id){const d=s.d2,i=placed(s,id),inv=s.inv;
  if(!i)return {ok:false,text:'Tento kus nábytku už na plošině není.'};
  if(extras[i.type]){const k=i.type,used=d.furnishing.homeUseDay||={};if(['stool','boxseat','footrest','blanket','book'].includes(k)){
    if(used[k]===s.day)return {ok:false,text:'Tuhle chvíli odpočinku už sis dnes dopřál.'};used[k]=s.day;d.fatigue=Math.max(0,(d.fatigue||0)-.05);
    return {ok:true,text:`${catalog[k].name}: chvíle klidu ti trochu ulevila.`};}
   return {ok:true,text:`${catalog[k].name} dělá plošinu o něco útulnější.`};}
  switch(i.type){
   case 'cauldron':{if(i.hearth)return {ok:false,text:'Kotlík používá oheň v ohništi.'};
    if(!(d.cauldronFuel>0)){if(!(Number.isSafeInteger(inv.klady)&&inv.klady>0))return {ok:false,text:'K zapálení kotlíku potřebuješ kládu.'};inv.klady--;d.cauldronFuel=1;return {ok:true,text:'Přiložil jsi kládu pod kotlík.'};}
    const n=inv.pecene??0;if(!Number.isSafeInteger(inv.brambory)||inv.brambory<1||!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(n+1))return {ok:false,text:'Do kotlíku potřebuješ syrovou bramboru.'};
    inv.brambory--;inv.pecene=n+1;return {ok:true,text:'Uvařil jsi bramboru v kotlíku.'};}
   case 'chair':if(d.furnishing.chairRestDay===s.day)return {ok:false,text:'Na židli sis dnes už odpočinul.'};
    d.furnishing.chairRestDay=s.day;d.fatigue=Math.max(0,(d.fatigue||0)-.1);return {ok:true,text:'Na židli sis trochu odpočinul.'};
   case 'arcbench':if(d.furnishing.benchRestDay===s.day)return {ok:false,text:'Na lavici u kmene sis dnes už odpočinul.'};
    d.furnishing.benchRestDay=s.day;d.fatigue=Math.max(0,(d.fatigue||0)-.15);return {ok:true,text:'Opřel ses zády o kmen a chvíli jen seděl. Kůra je teplá od slunce.'};
   case 'table':{const k=inv.konzervy>0?'konzervy':inv.pecene>0?'pecene':inv.brambory>0?'brambory':null;
    if(!k)return {ok:false,text:'V batohu nemáš nic k jídlu.'};
    inv[k]--;s.sytost=Math.min(100,s.sytost+(k==='konzervy'?45:k==='pecene'?35:15)+10);
    return {ok:true,text:k==='konzervy'?'U stolu sis dal konzervu.':'U stolu sis dal bramboru.'};}
   case 'shelf':d.shelfOpen=id;return {ok:true,text:'Otevřel jsi regál.'};
   case 'torch':return {ok:true,text:''};
   default:return {ok:false,text:'Tento kus nábytku nelze použít.'};
  }
 }
 function migrate(state){const d=state?.d2;if(!d)return state;
 if(d.piles!==undefined&&!validPiles(d.piles))throw new TypeError('Neplatné hromady klád');
 // Neopravitelný tvar neodstraňuj: odmítni jej ještě před první změnou tohoto stavu.
 const input=d.furnishing;
 if(input!=null&&(typeof input!=='object'||Array.isArray(input)||
   (input.stock!=null&&(typeof input.stock!=='object'||Array.isArray(input.stock)))||
   (input.items!=null&&(!Array.isArray(input.items)||input.items.some(it=>!it||typeof it!=='object'||Array.isArray(it))))))
  throw new TypeError('Neplatná struktura furnishing v uložené hře');
 // Preserve old slots (missing ones conservatively empty); initialize only new sites.
 if(d.piles){while(d.piles.length<3)d.piles.push(0);while(d.piles.length<logPiles.length)d.piles.push(6);}
  if(d.brookMoment!==undefined){const day=d.brookMoment?.day;if(Number.isInteger(day)&&day>=0&&day<=state.day)d.brookMoment={day};else d.brookMoment={day:Number.isInteger(state.day)?state.day:0};}
  const f=d.furnishing||=emptyFurnishing();f.stock??={};f.items??=[];f.serial??=0;
  ensureCauldron(state);
  // Rozvržení 2: Martina plošina narostla na západ a sever → kusy na ní (col,row vůči levému zadnímu rohu) posunout, ať stojí ve světě na stejném místě. Jen jednou.
  if(d.shed&&!d.shedCanvas){const inv=state.inv||(state.inv={});inv.plachty=(inv.plachty||0)+2;d.shedCanvas=true;} // kůlna prohledaná ve starší verzi: plachty jednou dorovnat
  if(d.creekCan!==undefined&&!(Number.isInteger(d.creekCan)&&d.creekCan>=0&&d.creekCan<=(Number.isInteger(state.day)?state.day:0)))delete d.creekCan;
  if(d.seedFind!==undefined&&!(d.seedFind&&typeof d.seedFind==='object'&&Number.isInteger(d.seedFind.day)&&d.seedFind.day>=0&&d.seedFind.day<=(Number.isInteger(state.day)?state.day:0)))delete d.seedFind;else if(d.seedFind)d.seedFind={day:d.seedFind.day,...(d.seedFind.early===true?{early:true}:{})}; // nouzová sadba: poškozený denní záznam se zahodí
  if(!(d.layout>=2)){const o=BaseLayoutRef.martaOldRect,[nl,nb]=decks.marta.rect,dc=Math.round((o[0]-nl)/cellSize),dr=Math.round((o[1]-nb)/cellSize);
   for(const it of f.items)if(it&&it.deck==='marta'&&Number.isInteger(it.col)&&Number.isInteger(it.row)){it.col+=dc;it.row+=dr;}d.layout=2;}
  {const g=d.gardenSpot;if(g&&!(g&&typeof g==='object'&&typeof g.deck==='string'&&(Object.hasOwn(decks,g.deck)||isTreeDeckId(g.deck))&&Number.isInteger(g.col)&&Number.isInteger(g.row)&&g.col>=0&&g.row>=0))delete d.gardenSpot;else if(g)d.gardenSpot={deck:g.deck,col:g.col,row:g.row};}
  if(d.gardenHome!=='marta'||!d.garden||!d.deck2)delete d.gardenHome;
  d.bridgeEast=d.gardenDeck=!!(d.bridgeEast||d.gardenDeck||d.garden&&!d.gardenHome&&!d.gardenSpot);
  if(d.playerDeck)d.deck2=true; // Starší vlastní plošina potřebuje nové podpěrné patro.
  const rf={};for(const [k,v] of Object.entries(d.roofs&&typeof d.roofs==='object'?d.roofs:{}))if(v===true&&k!=='workshop'&&(Object.hasOwn(decks,k)&&decks[k].roofable||isTreeDeckId(k)))rf[k]=true;d.roofs=rf;
  const fx={};
  for(const [k,v] of Object.entries(d.fixtures&&typeof d.fixtures==='object'?d.fixtures:{})){if(!Object.hasOwn(fixDefs,k)||!finite2(v?.at))continue;const [wl,wb,wr,wf]=decks[fixDefs[k].deck].rect;
   if(v.at[0]>wl&&v.at[0]<wr&&v.at[1]>wb&&v.at[1]<wf)fx[k]=fixDefs[k].rotatable&&v.rot===1?{at:[v.at[0],v.at[1]],rot:1}:{at:[v.at[0],v.at[1]]};}
  d.fixtures=fx;syncFixtures(state);
  d.queue=[...new Set((d.queue||[]).map(orderKey))].filter(k=>(k!=='bridgeEast'||!d.bridgeEast)&&!(d.freePlatforms&&fixedPlatformJobs.has(k)));
  if(d.job?.key==='gardenDeck'||d.freePlatforms&&fixedPlatformJobs.has(d.job?.key))d.job=null; // Rozdělané staré křídlo nemá stejnou cenu ani trvání.
  // Objednávky nábytku: jen tvarově i prostorově platné zůstanou (nic se při jejich vzniku nespotřebovalo, takže se nic nevrací); sériové číslo se nikdy nesníží.
  {const raw=Array.isArray(f.orders)?f.orders:[],keep=[];f.orders=keep;
   for(const o of raw){if(!o||typeof o!=='object'||Array.isArray(o)||typeof o.id!=='string'||!/^o\d{1,6}$/.test(o.id)||keep.some(x=>x.id===o.id)||keep.length>=ORDER_MAX)continue;
    if(!orderable(o.type)||!(Object.hasOwn(decks,o.deck)||/^p[1-9]\d*$/.test(o.deck))||![o.col,o.row,o.rot].every(Number.isInteger))continue;
    const rec={id:o.id,type:o.type,deck:o.deck,col:o.col,row:o.row,rot:o.rot};
    if(o.haul===1||o.haul===2)rec.haul=o.haul;if(o.noHaul)rec.noHaul=1;if(Number.isFinite(o.wait)&&o.wait>0)rec.wait=Math.min(o.wait,HOLD);
    if(checkFurniture(state,{op:'place',...rec,order:true,ignoreOrder:rec.id}).ok&&reachable(state,rec.deck))keep.push(rec);
    else if(rec.haul&&f.stock&&typeof f.stock==='object')f.stock[rec.type]=(Number.isInteger(f.stock[rec.type])&&f.stock[rec.type]>=0?f.stock[rec.type]:0)+1;} // zahozená objednávka vrátí držený kus do skladu
   const top=keep.reduce((m,o)=>Math.max(m,+o.id.slice(1)),0);if(top>0||(Number.isInteger(f.orderSerial)&&f.orderSerial>0))f.orderSerial=Number.isInteger(f.orderSerial)&&f.orderSerial>=top?f.orderSerial:top;else delete f.orderSerial;
   if(!keep.length)delete f.orders;
   if(d.job?.key==='install'&&!keep.some(o=>o.id===d.job.order))d.job=null; // instalace bez objednávky se zahodí, nic se neodečte
   if(keep.length&&Array.isArray(d.queue)&&!d.queue.includes('install')&&d.job?.key!=='install')d.queue.push('install');
   if(!keep.length)d.queue=d.queue.filter(k=>k!=='install');}
  Com?.migrate(state);
  return state;
 }
 // Průvodce pro hráče, který hraje sám: vrátí další rozumný krok {key,text} (key = místo v sites,
 // 'wood' = nejbližší hromada klád, 'harvest' = záhonek, 'up' = žebřík nahoru, null = bez značky) nebo null.
 // Pořadí: noc → zdraví → hlad → oheň (přivede Martu) → příběh dne → střecha → postele → rozvoj základny.
 const plan=['deck','bridgeEast','soil','garden','shelf1','playerDeck','bridgeWest','bridgeFar'];
 const scrapRef=()=>typeof module!=='undefined'?require('./scrap.js'):window.Scrap;
 // Vejde se záhonek na některou postavenou plošinu? Prohledání mřížky se pamatuje do další změny světa.
 let fitMemo={};function planterFits(s){const w=s.world,key=[w.rev,w.platforms.length,s.d2.soil].join('|');if(fitMemo.w===w&&fitMemo.key===key)return fitMemo.ok;let ok=false;
  for(const v of PLx().all(s))if(!ok&&v.state==='built')for(let rot=0;rot<2&&!ok;rot++)for(let col=0;col<v.cols&&!ok;col++)for(let row=0;row<v.rows&&!ok;row++)ok=checkFurniture(s,{op:'order',type:'planter',deck:v.id,col,row,rot}).ok;
  fitMemo={w,key,ok};return ok;}
 const planCost={deck:4,bridgeEast:5,soil:0,garden:catalog.planter.cost.prkna,shelf1:2,playerDeck:4,bridgeWest:5,bridgeFar:6};
 // Večeře osady: od Com.FIRST_DAY potřebuje každý obyvatel denně jednu hotovou porci v regálu, po třech dnech bez jídla odejde.
 const MEALS=['pecene','korinky','maso'];
 function mealNeed(s){const d=s.d2,c=d?.community;if(!Com||!d||s.day<Com.FIRST_DAY||!isDay(s))return null;
  const ids=[...(d.marta?.here?['marta']:[]),...(c?.members||[]).map(m=>m.id)],left=!!c?.foodAbsent?.includes('marta')&&!d.marta?.here;
  const ready=shelves(s).filter(q=>reachable(s,q.deck)).reduce((n,q)=>n+MEALS.reduce((t,k)=>t+countOf(d.store?.[q.id]?.[k]),0),0);
  const need=left?ids.length+1:ids.filter(id=>c?.foodServed?.[id]!==s.day).length;
  return {need,ready,left,missing:Math.max(0,need-ready)};}
 function mealHint(s){const d=s.d2,i=s.inv,m=mealNeed(s),sh=d.shelf1?'shelf1':d.shelf2?'shelf2':null;if(!m?.missing||!sh)return null;
  const why=m.left?'Marta odešla hladová. Vrátí se, až bude v regálu hotové jídlo.':`Osada dnes ještě nejedla (hotové porce ${m.ready}/${m.need}). Kdo tři dny nejí, odejde.`;
  const noLogs=()=>Array.isArray(d.piles)&&!d.piles.some(x=>x>0)?null:{key:'wood',text:why+' Oheň vyhasl: přines kládu od padlých kmenů.'};
  if(MEALS.some(k=>i[k]>0))return {key:sh,text:why+' Ulož uvařené jídlo do regálu.'};
  if(d.roast&&d.roast.progress<ROAST_TIME&&!(d.fuel>0)&&!(i.klady>0))return noLogs(); // bez klád v lese (null) poradí další krok dne
  if(d.roast)return {key:d.roast.progress>=ROAST_TIME||d.fuel>0?'fire':'fuel',text:why+(d.roast.progress>=ROAST_TIME?' Vyzvedni upečenou bramboru u ohně.':d.fuel>0?' Brambora se opéká u ohně.':' Oheň vyhasl, přilož kládu.')};
  const spare=d.garden&&d.harvested?1:0; // jedna brambora zůstává na sadbu
  if(i.brambory>spare)return d.fuel>0?{key:'fire',text:why+' Upeč bramboru u ohně.'}:i.klady>0?{key:'fuel',text:why+' Přilož do ohně a upeč bramboru.'}:noLogs();
  const raw=['shelf1','shelf2'].find(k=>countOf(d.store?.[k]?.brambory)>spare);
  return raw?{key:raw,text:why+' Vezmi z regálu brambory a upeč je.'}:null;}
 function next(s){const d=s.d2,i=s.inv,hungry=s.sytost<40;
  if(!d||isRest(s))return null;
  if(isNight(s))return {key:'sleep',text:'Je noc. Dojdi na označené místo na plošině a zvol „Jít spát“.'};
  const wood=(n,why)=>Array.isArray(d.piles)&&!d.piles.some(x=>x>0)?{key:null,text:`${why} Klády u padlých kmenů pro dnešek došly, přes noc vítr shodí další.`}:{key:'wood',text:`${why} Klády leží u padlých kmenů (${i.klady}/${n}).`};
  // Prkna: klády nosí hráč Martě ke kozlíku (1 kláda = 2 prkna).
  const planks=(n,what)=>d.saw&&d.marta.here?(i.klady>0?{key:'logs',text:`Na ${what} chybí prkna (${i.prkna}/${n}). Odnes klády Martě ke kozlíku.`}:
   d.stock>0?{key:null,text:`Marta řeže prkna na ${what} (${i.prkna}/${n}).`}:wood(Math.max(1,Math.ceil((n-i.prkna)/2)),`Na ${what} chybí prkna (${i.prkna}/${n}). Přines Martě klády.`)):null;
  if(s.day>=3&&checks.seedFind(d,i,s))return {key:'seedFind',text:seedNeeded(d,i)?'Nemáš osivo ani bramboru na sadbu'+(foodNeeded(d,i,s)?' a jsi hladový':'')+'. U potoka najdeš divoké osivo'+(foodNeeded(d,i,s)?' a jedlé kořínky (+45 % sytosti)':'')+' – jednou denně.':'Nemáš co jíst. U potoka najdeš jedlé kořínky (+45 % sytosti) – jednou denně.'};
  if(s.zdravi<35&&!s.level)return {key:'up',text:'Jsi zraněný. Vylez na plošinu, nahoře se zahojíš.'};
  if(hungry){const ripe=d.garden&&d.grow>=1&&!d.harvested;
  if(i.konzervy>0)return {key:null,text:'Máš hlad. Sněz konzervu (tlačítko dole).'};
   if(i.pecene>0)return {key:null,text:'Máš hlad. Sněz pečenou bramboru (tlačítko dole).'};
   if(d.roast&&d.roast.progress<ROAST_TIME&&!(d.fuel>0))return i.klady>0?{key:'fuel',text:'Oheň vyhasl. Přilož a brambora se dopeče.'}:wood(1,'Oheň vyhasl a brambora není dopečená. Přines kládu na přiložení.');
   if(d.roast)return {key:'fire',text:d.roast.progress>=ROAST_TIME?'Brambora je upečená. Vyzvedni ji u ohně.':'Brambora se opéká u ohně.'};
   if(i.brambory>0)return d.fuel>0?{key:'fire',text:'Máš hlad. Upeč si bramboru u ohně.'}:i.klady>0?{key:'fuel',text:'Máš hlad. Přilož do ohně a upeč bramboru.'}:{key:null,text:'Máš hlad. Sněz bramboru syrovou, nebo přines kládu a upeč ji na ohni (zasytí víc).'};
   if(ripe)return {key:'harvest',text:'Máš hlad. Brambory na záhonku dozrály, skliď je.'};
   if(s.day>=3&&!d.cans)return {key:'cans',text:'Máš hlad. U kapradí na druhé straně mýtiny by měla být bedýnka s konzervami.'};
   const st=d.store||{};for(const sh of ['shelf1','shelf2'])if(st[sh]&&(st[sh].konzervy||st[sh].brambory||st[sh].pecene))return {key:sh,text:'Máš hlad. V regálu máš uložené jídlo.'};
  }
  if(pack.over(i)&&(d.shelf1||d.shelf2))return {key:d.shelf1?'shelf1':'shelf2',text:'Batoh je přetížený a zpomaluje tě. Ulož část zásob do regálu.'};
  if(!d.stones)return {key:'stones',text:'Chceš rozdělat oheň? Dole u balvanů seber kameny, pak kládu, a vrať se na plošinu. Úkoly jsou nepovinné.'};
  if(!d.firePit)return i.klady<1?wood(1,'Na oheň ještě potřebuješ kládu.'):{key:'fire',text:'Vynes kámen a kládu nahoru a zapal ohniště. Kouř možná někoho přivede.'};
  if(d.marta.arrival==='waiting')return {key:null,text:'Marta čeká pod žebříkem. Promluv si s ní, nebo ji nech chvíli počkat.'};
  if(d.marta.arrival==='approaching')return {key:null,text:'Někdo zahlédl kouř a přichází k žebříku.'};
  // Napřed sucho a postele, teprve potom nepovinné cíle a výpravy.
  if(!d.tarp)return {key:'tarp',text:'V noci může pršet. Na kraji lesa leží plachta, hodí se na střechu. Sleduj značku.'};
  if(!d.cover)return i.klady<2?wood(2,'Na střechu z plachty potřebuješ 2 klády.'):{key:'roof',text:'Vynes plachtu a klády nahoru a postav střechu.'};
  if(d.marta.here&&!d.beds)return i.prkna>=4?{key:null,text:'Marta staví postele. Až se setmí, jdi spát.'}:planks(4,'dvě postele')||{key:null,text:'Marta si staví kozlík. Pak jí nos klády na prkna.'};
  if(d.marta.arrival==='away')return {key:null,text:'Marta se zkusí vrátit další den. Zatím můžeš pracovat nebo se připravit na noc.'};
  if(d.marta.here&&!d.deck2&&!s.world){const draft=d.treeDeckDraft,b=d.martaBuild||draft,n=draft?.pending?draft.linkCost:draft?.cost?.prkna??(b?.built?2:4);
   if(draft?.plan&&!draft.pending&&i.prkna>=n&&i.klady<draft.cost?.klady)return wood(draft.cost.klady,'Přines klády na Martinu plošinu.');
   if(!b?.plan)return {key:'deck',text:b?'V editoru navrhni Martinu plošinu a potvrď návrh.':'Marta je tady. V dílně otevři návrh její plošiny, vyber strom a přivaž lano.'};
   if(i.prkna>=n)return {key:'deck',text:b.built||b.pending?'V dílně postav lávku k Martině plošině.':'V editoru postav navrženou Martinu plošinu.'};
   return planks(n,b.built||b.pending?'přístupovou lávku k Martě':'Martinu plošinu')||{key:'deck',text:'Marta chystá kozlík. Pak jí přines klády na prkna.'};
  }
  {const meal=mealHint(s);if(meal)return meal;}
  // Slabá obrana: v den nájezdu hned po jídle osady, den předem až po ostatních krocích dne.
  const guard=days=>{const r=defenseRef()?.next(s,days);return r?.key==='wood'?wood(3,r.text):r;};
  {const g=guard(0);if(g)return g;}
  // Přijatá mise (missions.js): hráč si ji vybral sám, proto má přednost před ostatními cíli.
  {const m=missionRef()?.next(s);if(m){if(!m.want)return m;
    const st=d.store||{},sh=['shelf1','shelf2'].find(k=>(m.want==='jidlo'?MEALS:[m.want]).some(x=>countOf(st[k]?.[x])>0));if(sh)return {key:sh,text:m.text+' Vezmi je z regálu.'};
    if(m.want==='klady')return wood(m.need,m.text);if(m.want==='prkna')return planks(m.need,'misi')||m;
    if(m.want==='jidlo'&&d.roast)return {key:d.roast.progress>=ROAST_TIME||d.fuel>0?'fire':'fuel',text:m.text+' Jedna brambora je u ohně.'};
    if(m.want==='jidlo'&&i.brambory>0)return {key:d.fuel>0?'fire':'fuel',text:m.text+' Peč brambory u ohně.'};
    if(['brambory','jidlo'].includes(m.want)&&d.garden){if(d.grow>=1&&!d.harvested)return {key:'harvest',text:m.text+' Brambory na záhonku dozrály.'};if(can(s,'plant'))return {key:'plant',text:m.text+' Osázej záhonek.'};if(d.planted&&!d.harvested&&!d.watered&&can(s,'waterGarden'))return {key:'waterGarden',text:m.text+' Zalij záhonek.'};}
    if(m.want==='konzervy'&&can(s,'creekCan'))return {key:'creekCan',text:m.text+' U potoka se jedna naplavila.'};
    const f=scrapRef()?.find(s,[m.want]);return f?{key:f.key,text:m.text+` Zkus místo: ${f.name}.`}:m;}}
  if(s.day>=5&&!d.shed)return {key:'shed',text:'Daleko na jihozápadě, hluboko v lese, stojí kůlna s rudým hadrem na tyči. Cesta tam trvá dlouho: vyraz brzy a vrať se před setměním.'};
  if(s.day>=4&&d.barrel&&!d.dynamo&&d.cover)return {key:'dynamo',text:'U potoka leží naplavené dřevo a v něm se cosi leskne. Prohledej ho: mohlo by se hodit na světlo.'};
  if(s.day>=4&&d.dynamo&&!d.wheel&&d.cover&&i.prkna>=4&&(i.hrebiky||0)>=3)return {key:'wheel',text:'Postav u potoka vodní kolo s dynamem. Kabel už máš v batohu.'};
  if(d.wheel){const r=radioRef()?.next(s);if(r)return r.need&&planks(r.need,'rádio')||r;} // rádio z kůlny (radio.js): najít, postavit, zapojit, zapnout
  // Finále má přednost před záhonkem, dokud je v zásobě aspoň pár porcí; jinak by rada hráče vracela z půli cesty.
  const larder=['brambory',...MEALS].reduce((n,k)=>n+countOf(i[k])+Object.values(d.store||{}).reduce((t,st)=>t+countOf(st?.[k]),0),0);
  const goal=()=>{const t=storyRef()?.next(s);if(t)return t;const v=voiceRef()?.next(s);if(v)return v.need&&planks(v.need,'anténu')||v;const w=depotRef()?.next(s);if(w)return w.need&&planks(w.need,'ošetřovnu')||w;const b=beaconRef()?.next(s);if(b?.planks)return planks(b.planks,'lampu a baterii')||b;if(!b||b.op!=='mast')return b;
   if(i.prkna<8)return planks(8,'signální stožár')||b;
   return i.klady<4?wood(4,'Na signální stožár chybí klády.'):b;};
  // Růst osady: příchozí hned; o lůžka se hlásí ráno (do čtyř lidí), aby rada nezakryla cíl na celý den.
  {const g=s.day>=4?Com?.growth(s,larder):null;if(g&&(g.key||(!d.beacon?.doneDay&&Com.status(s).count<4&&d.clock<dayLength(s.day)*.4)))return g;}
  if(larder>=4){const b=goal();if(b?.key)return b;}
  if(s.day>=4&&!d.barrel)return {key:'brook',text:'U potoka na východě leží starý sud a vědro. Prohledej břeh potoka.'};
  if(s.day>=3&&!d.cans)return {key:'cans',text:'Najdi konzervy: bedýnka je u kapradí na druhé straně mýtiny. Sleduj značku.'};
  if(s.world&&d.beds&&d.marta.here&&!WGx().fixture(s,'martaBed')&&(s.world.stock.martaCot|0)>0)return {key:null,text:'Marta je tady. Její postel je ve skladu: v designéru ji postav na dílnu, nebo jí založ vlastní plošinu. Kde postel stojí, tam má Marta domov.'};
  if(d.garden&&d.grow>=1&&!d.harvested)return {key:'harvest',text:'Brambory na záhonku dozrály. Skliď je.'};
  if(d.garden&&d.harvested){if(i.osivo>0||i.brambory>0)return {key:'plant',text:'Záhonek je prázdný. Znovu ho osázej, ať je jídlo i dál.'};
   const st=d.store||{},sh=['shelf1','shelf2'].find(k=>st[k]&&(st[k].osivo||st[k].brambory));
   if(sh)return {key:sh,text:'Záhonek je prázdný. Vezmi z regálu bramboru nebo osivo na sadbu.'};
   }
  if(d.planted&&!d.harvested&&!d.watered&&d.bucket)return i.voda>0?{key:'waterGarden',text:'Zalij záhonek, poroste rychleji.'}:
   d.collector&&d.tank>0?{key:'drawTank',text:'Naber vodu ze sběrače a zalij záhonek.'}:{key:'fetchStream',text:'Naber vědro vody z potoka a zalij záhonek.'};
  {const g=guard(1);if(g)return g;}
  if(s.day>=4&&d.barrel&&!d.collector)return i.prkna>=2?{key:'collector',text:'Postav sběrač dešťové vody pod okraj plachty.'}:planks(2,'sběrač vody')||wood(1,'Na sběrač potřebuješ prkna.');
  if(s.day>=4&&d.dynamo&&!d.wheel&&d.cover&&(i.hrebiky||0)>=3&&d.marta.here){const p=planks(4,'vodní kolo');if(p)return p;}
  if(s.day>=3){
   if(!d.marta.here)return {key:null,text:d.community?.foodAbsent?.includes('marta')?'Marta odešla hladová. Vypěstuj brambory, upeč je a ulož do regálu, pak se vrátí.':'Bez Marty nebudou prkna. Zapal oheň, kouř ji přivede.'};
   for(const k of plan){
    if(d.freePlatforms&&fixedPlatformJobs.has(k))continue;
    if(d[k==='soil'?'garden':k==='deck'?'deck2':k]||(k==='soil'&&d.soil)||d.queue.includes(k)||d.job?.key===k)continue;
    if(k==='garden'&&s.world&&d.soil&&!gardenReady(d)){if(planterFits(s))return {key:null,text:'Hlína je připravená. V „Navrhnout plošinu“ vyber místo pro záhonek, Marta ho postaví ze 2 prken.'};
     // plná dílna: osada potřebuje další plošinu (3 × 3 m na žebříku ze země); rozestavěný návrh má přednost před zakládáním dalšího
     const PL=PLx(),draft=s.world.platforms.find(v=>v.state==='planned'),cost=draft?.cost||{prkna:8,klady:3,hrebiky:1},why='Na záhonek už v dílně není místo. ',what=draft?`plošinu „${draft.name}“`:'další plošinu';
     if(draft&&[d.job?.key,...d.queue].some(q=>typeof q==='string'&&isWorldBuild(q)))return {key:null,text:why+`Marta má na starosti ${what}.`};
     if((i.hrebiky||0)<(cost.hrebiky||0))return scrapRef()?.status(s).some(x=>x.id==='near'&&!x.done)?{key:'scrap:near',text:why+`Na ${what} najdi hřebíky u rezavého plotu na jihozápadě.`}:{key:null,text:why+`Na ${what} chybí hřebíky, zítra budou zase u rezavého plotu.`};
     if(i.prkna<(cost.prkna||0)){const p=planks(cost.prkna,what);if(p)return p;}if(i.klady<(cost.klady||0))return wood(cost.klady,why+`Na ${what} chybí klády.`);
     return {key:null,text:draft?`Na ${what} máš všechno. Otevři „Založit plošinu“ a v seznamu ji postav.`:why+'Založ další plošinu: „Založit plošinu“, stačí 3 × 3 m.'};}
    if(k==='garden'&&!(gardenReady(d)&&d.soil))continue;
    if(k==='playerDeck'&&!d.deck2)continue;
    if(k==='bridgeWest'){if(!d.westBuild)return {key:'bridgeWest',text:'Na západním okraji dílny navrhni lano na západní smrk; vezmi 4 prkna na plošinu.'};if(!d.westBuild.deck)return {key:null,text:'Přejdi po laně s 4 prkny a u stromu postav plošinu.'};return {key:null,text:'U západního konce lana postav lávku ze 4 prken.'};}
    if(k==='bridgeFar'&&(!d.bridgeWest||(i.hrebiky||0)<4))continue;
    if(can(s,k))return {key:k,text:labels[k]+'.'};
    const n=planCost[k],p=i.prkna<n&&planks(n,{deck:'Martinu plošinu',bridgeEast:'lávku k pěstební plošině',garden:'záhonek',shelf1:'regál',playerDeck:'vlastní plošinu'}[k]||'lávku');if(p)return p;
   }
  }
  if(!(d.firePit&&d.fuel<.25&&i.klady>0)){const b=goal();if(b)return b;const g=s.day>=4?Com?.growth(s,larder):null;if(g)return g;} // Světlo pro ostatní (beacon.js): cíl od 6. dne
  {const m=!(d.firePit&&d.fuel<.25&&i.klady>0)&&(radioRef()?.next(s,true)||missionRef()?.invite(s));if(m)return m;}
  if(d.freePlatforms&&d.deck2&&s.day>=3&&!(d.firePit&&d.fuel<.25&&i.klady>0))return {key:null,text:'Další plošinu založ v návrháři: lano, návrh, stavba a lávka.'};
  if(d.firePit&&d.fuel<.25&&i.klady>0)return {key:'fuel',text:'Oheň dohasíná. Přilož kládu.'};
  return {key:null,text:s.day===2?'Na noc je hotovo. Až se setmí, dojdi na místo ke spánku.':'Základna stojí. Nos klády na prkna a šetři jídlo na další dny.'};
 }
 // Přehled možností pouze čte stav: žádný cíl nebrání přechodu do dalšího dne.
 // ---------- střechy pro obytné plošiny členů komunity (autonomní práce Marty) ----------
 const isRoofDeck=k=>typeof k==='string'&&k.startsWith('roofDeck:');
 // Lesní plošiny (p1, p2, …) mají střechu jako plošiny základny.
 const isTreeDeckId=id=>typeof id==='string'&&/^p[1-9]\d*$/.test(id);
 const roofDeckOf=(s,id)=>s?.world&&isWorldId(id)?deckFor(s,id):Object.hasOwn(decks,id)?(decks[id].roofable?decks[id]:null):isTreeDeckId(id)&&s?deckFor(s,id):null;
 // Lesní plošina má kmen: plachta se váže ke kmeni a rohům zábradlí, sloupky nejsou potřeba (na malé palubě by překážely nábytku).
 function roofPostsOf(s,id){return Object.hasOwn(decks,id)?roofPosts(id):[];}
 // Zakázka 'roofDeck:pN' se registruje až podle skutečné plošiny (lesní plošiny vznikají za hry).
 // Nový svět: stavba navržené plošiny Martou – zakázka 'wbuild:plN'; místo práce = začátek spojení (pata žebříku nebo konec lávky na rodiči).
 const isWorldBuild=k=>typeof k==='string'&&k.startsWith('wbuild:');
 function prepWorldBuild(s,k){if(!isWorldBuild(k)||!s?.world)return;const id=k.slice(7),rec=s.world.platforms.find(p=>p.id===id);if(!rec)return;
  const v=PLx().all(s).find(x=>x.id===id),a=v?.link?.a,nm=`plošinu ${rec.name}`;builds[k]=3.2;sites[k]=a?[a[0],a[1],a[2]]:[0,0,0];projects[k]=martaNames[k]=nm;labels[k]='Postavit '+nm;
  checks[k]=(d,i,st)=>!!st&&PLx().checkBuild(st,id).ok;}
 function prepRoofKey(s,k){prepWorldBuild(s,k);if(!isRoofDeck(k))return;const id=k.slice(9);if(!isTreeDeckId(id)&&!(s?.world&&isWorldId(id)))return;const v=s&&deckFor(s,id);if(!v)return;
  const nm=v.world?`střechu nad plošinou ${v.name}`:`střechu nad ${v.name.replace(/^Plošina/,'plošinou')}`;builds[k]=2.05;sites[k]=[v.ladder[1][0],v.y,v.ladder[1][2]];projects[k]=martaNames[k]=nm;labels[k]='S'+nm.slice(1);
  checks[k]=(d,i,st)=>!!(st&&deckFor(st,id))&&!roofBuilt(d,id)&&costOk(i,roofCost(id));}
 const ROOF_RESERVE={klady:1,prkna:reserve,plachty:0}; // poslední kláda zůstane na oheň, 4 prkna na opravy (stejná rezerva jako u Martina nábytku)
 const deckNames={workshop:'hlavní plošinou',marta:'Martinou plošinou',player:'tvou plošinou',west:'západní plošinou',far:'dalekým smrkem'};
 function roofPlan(s){const d=s.d2;if(!d||!Com)return [];const cnt={};
  for(const m of (d.community?.members||[])){const sl=m.bed&&Com.bedSlots(s).find(b=>b.id===m.bed);if(sl)cnt[sl.deck]=(cnt[sl.deck]||0)+1;}
  if(isTreeDeckId(d.ownBed?.id)&&d.beds)cnt[d.ownBed.id]=(cnt[d.ownBed.id]||0)+1; // hráčova postel na lesní plošině
  if(isTreeDeckId(d.martaHome?.id)&&d.marta?.here)cnt[d.martaHome.id]=(cnt[d.martaHome.id]||0)+1; // Martin domov
  if(s.world){const W=WGx();for(const k of ['martaBed','playerBed']){const it=W.fixture(s,k);if(it&&(k!=='martaBed'||d.marta?.here))cnt[it.pl]=(cnt[it.pl]||0)+1;}delete cnt[PLx().all(s)[0]?.id];} // dílna má střechu z příběhu
  const order=Object.keys(decks),rank=id=>Object.hasOwn(decks,id)?order.indexOf(id):100+(+id.slice(1));
  return Object.entries(cnt).filter(([id])=>id!=='workshop'&&(Object.hasOwn(decks,id)?decks[id].roofable&&(!decks[id].key||d[decks[id].key]):!!roofDeckOf(s,id))).sort((a,b)=>b[1]-a[1]||rank(a[0])-rank(b[0])).map(([id,people])=>{
   prepRoofKey(s,'roofDeck:'+id);
   const cost=roofCost(id),built=roofBuilt(d,id),need=Object.fromEntries(Object.entries(cost).map(([k,n])=>[k,n+(ROOF_RESERVE[k]||0)])),miss=built?[]:missing(s.inv,need),posts=built?{ok:true}:checkRoofPosts(s,id);
   return {deck:id,name:roofDeckOf(s,id).name,people,built,cost,missing:miss,blocked:posts.ok?null:posts.reason,ready:!built&&!miss.length&&posts.ok};});}
 function checkRoofPosts(s,id){if(id==='player'&&s.d2.upperBuild?.ladder)return reject('Střeše překáží horní žebřík.');const posts=roofPostsOf(s,id).map(([x,z])=>[x-.1,z-.1,x+.1,z+.1]),dk=roofDeckOf(s,id);
  if(isTreeDeckId(id)&&dk&&(dk.pinned||[]).some(p=>p.id==='ownBed'&&posts.some(q=>overlaps(q,pinnedBox(p)))))return reject('Sloupek střechy by stál v tvé posteli – posuň ji od rohu plošiny.');
  return (s.d2.furnishing?.items||[]).some(i=>i.deck===id&&dk&&posts.some(q=>rectsOf(i,dk).some(r=>overlaps(q,r))))?reject('Sloupek střechy by stál v nábytku – posuň kus od rohu plošiny.'):{ok:true};}
 for(const id of Object.keys(decks))if(id!=='workshop'&&decks[id].roofable){const k='roofDeck:'+id,[l,b,r,f]=decks[id].rect;
  builds[k]=2.05;sites[k]=[(l+r)/2,decks[id].y,(b+f)/2];projects[k]=martaNames[k]=`střechu nad ${deckNames[id]}`;labels[k]=`Střecha nad ${deckNames[id]}`;
  checks[k]=(d,i)=>!roofBuilt(d,id)&&!(id==='player'&&d.upperBuild?.ladder)&&(!decks[id].key||!!d[decks[id].key])&&costOk(i,roofCost(id));}
 function storyRef(){return typeof module!=='undefined'?require('./story.js'):window.Story;}
 function radioRef(){return typeof module!=='undefined'?require('./radio.js'):window.Radio;}
 function missionRef(){return typeof module!=='undefined'?require('./missions.js'):window.Missions;}
 function voiceRef(){return typeof module!=='undefined'?require('./voice.js'):window.Voice;}
 function depotRef(){return typeof module!=='undefined'?require('./depot.js'):window.Depot;}
 function traderRef(){return typeof module!=='undefined'?require('./trader.js'):window.Trader;}
 function rolesRef(){return typeof module!=='undefined'?require('./roles.js'):window.Roles;}
 function defenseRef(){return typeof module!=='undefined'?require('./defense.js'):window.Defense;}
 function beaconRef(){return typeof module!=='undefined'?require('./beacon.js'):window.Beacon;}
 function opportunities(s){const d=s.d2;if(!d||s.day<2)return [];
  const out=[{id:'shelter',title:'Bezpečný úkryt',detail:d.cover?'Střecha chrání před deštěm.':'Najdi plachtu a postav střechu proti dešti.',done:!!d.cover,optional:true}];
  if(s.day>=3){out.push({id:'food',title:'Vlastní jídlo',detail:d.garden?(d.harvested&&!(s.inv?.osivo>0)&&!(s.inv?.brambory>0)&&!seedStored(d)?'Záhonek je prázdný a nemáš sadbu: u potoka najdeš divoké osivo (1× denně); bez jídla i jedlé kořínky, když máš hlad.':'Pěstuj, zalévej a sklízej brambory. Jedna brambora nebo osivo vždy znovu osázejí záhonek.'):'Postav lávku k pěstební plošině a založ záhonek.',done:!!d.garden,optional:true});
   out.push({id:'home',title:'Zařídit základnu',detail:'Promluv si s Martou o výrobě nábytku. Hotové kusy rozmístíš v návrhu plošiny.',done:!!d.furnishing?.items?.length,optional:true});}
  if(s.day>=4)out.push({id:'water',title:'Zajistit vodu',detail:!d.barrel?'Prozkoumej břeh potoka a najdi sud s vědrem.':!d.collector?'Ze sudu a prken postav sběrač dešťové vody.':'Vodu ze sběrače nebo potoka můžeš použít na zálivku.',done:!!(d.barrel&&d.collector),optional:true});
  if(s.day>=4&&d.barrel)out.push({id:'power',title:'Světlo z potoka',optional:true,done:!!(d.wires&&d.wires.length),detail:!d.dynamo?'V naplaveném dřevě u potoka se cosi leskne.':!d.wheel?'Z dynama, 4 prken a 3 hřebíků (z kůlny) postav u potoka vodní kolo.':!d.wires?.length?'Vyrob lampu, postav ji na plošinu a natáhni k ní kabel od kola.':'Lampa svítí z vodního kola. Dalším kabelem můžeš zapojit další.'});
  {const rp=roofPlan(s);if(rp.length){const left=rp.filter(x=>!x.built);
   out.push({id:'roofs',title:'Střechy pro komunitu',done:!left.length,optional:true,detail:(left.length?'Marta zastřeší sama, až nebude čekat žádná tvoje zakázka. Pořadí: ':'Všechny obytné plošiny mají střechu. ')+rp.map((x,n)=>`${n+1}. ${x.name} (${x.people} ${x.people===1?'člověk':x.people<5?'lidé':'lidí'}) – ${x.built?'hotovo':x.ready?'připraveno':x.blocked||'chybí '+x.missing.join(', ')}`).join('; ')+'.'});}}
  if(s.day>=6){const B=beaconRef(),st=B&&B.status(s);if(st)out.push({id:'beacon',title:'Světlo pro ostatní',optional:true,done:!!st.done,
   detail:st.done?'Signální světlo svítí nad osadou a někdo na něj spoléhá.':(st.title?st.title+' ':'')+(st.rows||[]).map(r=>`${r.ok?'✓':'✗'} ${r.label}${r.need!=null&&r.need!==true?` ${r.have}/${r.need}`:''}`).join('; ')+'.'});}
  {const t=storyRef()?.status(s);if(t)out.push({id:'story',title:t.title,optional:true,done:t.done,detail:t.detail});}
  {const t=voiceRef()?.status(s);if(t)out.push({id:'voice',title:t.title,optional:true,done:t.done,detail:t.detail});}
  {const t=depotRef()?.status(s);if(t)out.push({id:'depot',title:t.title,optional:true,done:t.done,detail:t.detail});}
  {const H=beaconRef()?.haven(s);if(H)out.push({id:'haven',title:'Přístav v korunách',optional:true,done:H.done,detail:H.done?'Osada je domov, o kterém se v lese mluví.':H.rows.map(r=>`${r.ok?'✓':'✗'} ${r.label} ${r.have}/${r.need}`).join('; ')+'.'});}
  {const t=radioRef()?.status(s);if(t)out.push({id:'radio',title:t.title,optional:true,done:t.done,detail:t.detail});}
  {const t=missionRef()?.status(s);if(t)out.push({id:'missions',title:'Volání o pomoc',optional:true,done:false,detail:t.active?`${t.active.title}: ${t.active.progress} ${t.active.when}`:`${t.name}, pověst ${t.rep}. ${t.offers.length?'Rádio zachytilo volání, poslechni si je na dílně':t.on?'Dnes už je na vlnách ticho, zítra se ozvou další':'Rádio nemá proud, nová volání neuslyšíš'}.`});}
  {const t=defenseRef()?.status(s);if(t)out.push({id:'defense',title:'Obrana osady',optional:true,done:t.ok,detail:`Příští nájezd: noc ${t.next.day}. dne, síla ${t.need}. Obrana ${t.points}${t.guard?` (hlídka +${t.guard})`:''}. ${t.parts.map(p=>`${p.name} ${p.built?`${p.points}/${p.max}`:'nepostaveno'}`).join('; ')}. Staví a opravuje se ve dne na zemi u žebříku; nahoře jsi vždy v bezpečí.`});}
  if(s.day>=5)out.push({id:'explore',title:'Výprava ke kůlně',detail:'Daleko na jihozápadě, hluboko v lese, prohledej kůlnu s rudým hadrem. Vyraz brzy, cesta je dlouhá.',done:!!d.shed,optional:true});
 const moment=brookMoment(s);if(moment)out.push({id:'brookMoment',title:'Chvilka u potoka',optional:true,done:!moment.available,detail:(moment.available?'Dnes se můžeš zastavit':'Další zastavení nejdřív '+moment.nextDay+'. den')+' na břehu potoka východně od základny, přibližně naproti žebříku. Ve dne: −2 % sytosti, až −5 % únavy; bez surovin i místa v batohu. Samotná akce čas neposouvá, cesta trvá.'});
  {const SC=typeof module!=='undefined'?require('./scrap.js'):window.Scrap;if(SC&&SC.unlocked(s)){const st=SC.status(s),left=st.filter(x=>!x.done).length;
   out.push({id:'scrap',title:'Šrot a plachty u cesty',optional:true,done:false,detail:`U rezavého plotu po cestě jihozápadně od základny najdeš každý den 1 plachtu a hřebíky. V nabídce Ukázat cestu vyber „Plachta – rezavý plot u cesty“. Dnes zbývá ${left} ze ${st.length} míst; každé lze probrat 1× denně, stojí to ${SC.HUNGER_COST} % sytosti. ${st.map(x=>x.name+(x.done?' – dnes hotovo':'')).join('; ')}.`});
   const les=SC.forest(s);out.push({id:'les',title:'Východní les',optional:true,done:false,detail:`Za starým rozcestníkem pokračuje les. Není nutný, jen se tam občas něco najde: ${les.map(x=>`${x.name} ${x.where} (${x.reward}${x.wait?`, znovu ${x.wait===1?'zítra':`za ${x.wait} dny`}`:''})`).join('; ')}. Cestu ukáže nabídka Ukázat cestu.`});
   const g=SC.glow(s);out.push({id:'glow',title:'Večerní světlušky',optional:true,done:false,detail:g.available?'Dnes v noci se na západním okraji dílny rojí světlušky. Posaď se a dívej se, uleví se ti.':`Každou třetí noc od 5. dne se na západním okraji dílny rojí světlušky (viděno: ${g.seen}×).`});}}
  return out;
 }
 // ----- Zakázky pro další pracovníky (zatím Jirka), nový svět: vlastní fronta a vlastní rozpracovaná práce, souběžně s Martou -----
 // Stavba navržené plošiny ('wbuild:plN') a výroba nábytku ('make:typ'); materiál ze stejných zásob jako Marta (batoh + regály), odečte se až po dokončení.
 // Jedna zakázka je vždy právě u jednoho pracovníka: přidělení Jirkovi ji vyřadí z Martiny fronty a naopak.
 const CREW=['jirka'];
 function crewOf(s,id){const d=s.d2,c=(d.crew&&typeof d.crew==='object'&&!Array.isArray(d.crew))?d.crew:(d.crew={});
  const x=c[id]&&typeof c[id]==='object'?c[id]:(c[id]={queue:[],job:null});if(!Array.isArray(x.queue))x.queue=[];if(x.job&&(typeof x.job!=='object'||typeof x.job.key!=='string'))x.job=null;return x;}
 const crewHere=(s,id)=>CREW.includes(id)&&!!Com?.ensure(s).members?.some(m=>m.id===id);
 const crewKind=k=>isWorldBuild(k)||Object.hasOwn(makes,k);
 function crewHolder(s,k){for(const id of CREW){const c=s.d2?.crew?.[id];if(c&&(c.queue?.includes(k)||c.job?.key===k))return id;}return null;}
 function crewAssignable(s,id,k){if(!s.world||!crewHere(s,id)||!crewKind(k))return false;prepRoofKey(s,k);const d=s.d2;
  if(isWorldBuild(k)){const v=PLx().get(s,k.slice(7));if(!v||v.state!=='planned')return false;}
  if(Object.hasOwn(makes,k)&&makes[k].requires&&!d[makes[k].requires])return false;
  if(d.job?.key===k)return false;const h=crewHolder(s,k);return !h||h===id&&!crewOf(s,id).queue.includes(k)&&crewOf(s,id).job?.key!==k;}
 function crewAssign(s,id,k){if(!crewAssignable(s,id,k))return false;const d=s.d2;d.queue=d.queue.filter(x=>x!==k);crewOf(s,id).queue.push(k);return true;}
 function crewCancel(s,id,k){const c=crewOf(s,id);c.queue=c.queue.filter(x=>x!==k);if(c.job?.key===k)c.job=null;}
 const crewHasStuff=(s,k)=>isWorldBuild(k)?asMarta(s,()=>PLx().checkBuild(s,k.slice(7)),false).ok:workshopChair(k)?!!chairPayment(s):hasMaterials(s,makes[k].cost);
 // Co pracovník právě může dělat: rozpracovaná zakázka, jinak první z fronty, na kterou je materiál (chybějící přeskočí, zůstane čekat).
 function crewProject(s,id){if(!s.world||!crewHere(s,id)||!isDay(s))return null;const c=crewOf(s,id);
  if(c.job){prepRoofKey(s,c.job.key);return c.job.key;}
  for(const k of c.queue){prepRoofKey(s,k);if(isWorldBuild(k)&&!PLx().get(s,k.slice(7))){crewCancel(s,id,k);return crewProject(s,id);}if(crewHasStuff(s,k))return k;}return null;}
 function crewWhy(s,id,k){prepRoofKey(s,k);if(isWorldBuild(k)){const r=asMarta(s,()=>PLx().checkBuild(s,k.slice(7)),false);return r.ok?'':r.reason;}const b=blockInfo(s,k);return b&&!b.ok?b.text:'';}
 function crewBegin(s,id,k){if(crewProject(s,id)!==k)return false;const c=crewOf(s,id);if(!c.job)c.job={key:k,time:0,duration:builds[k]||2};return true;}
 // Práce na místě; po dokončení: plošina se postaví (s šancí na kládu z větví), kus nábytku přibude do skladu. Vrací {done,key,bonus} nebo null.
 function crewWork(s,id,dt){const c=crewOf(s,id),j=c.job;if(!j)return null;j.time+=dt;if(j.time<j.duration)return null;const k=j.key;c.job=null;
  if(!crewHasStuff(s,k))return {done:false,key:k};let bonus=null;
  if(isWorldBuild(k)){const r=asMarta(s,()=>PLx().build(s,k.slice(7)),true);if(!r.ok)return {done:false,key:k};bonus=r.bonus;}
  else if(workshopChair(k)){const pay=chairPayment(s);if(!pay)return {done:false,key:k};for(const {slot,after} of pay)slot.prkna=after;recordMade(s.d2,makes[k].type,s);}
  else asMarta(s,()=>{for(const [key,n] of Object.entries(makes[k].cost))s.inv[key]-=n;recordMade(s.d2,makes[k].type,s);},true);
  c.queue=c.queue.filter(x=>x!==k);if(Object.hasOwn(makes,k))syncOrders(s);return {done:true,key:k,bonus};}
 // Přehled pro UI: fronta pracovníka se stavem každé zakázky.
 function crewList(s,id){const c=crewOf(s,id);return [...(c.job?[c.job.key]:[]),...c.queue.filter(k=>k!==c.job?.key)].map(k=>{prepRoofKey(s,k);const w=c.job?.key===k?'':crewWhy(s,id,k);return {key:k,name:martaNames[k]||projects[k]||k,working:c.job?.key===k,why:w};});}
 const api={HOME_WORLD,mealNeed,rainForecast,gardenSpotPlace,CREW,crewOf,crewHere,crewHolder,crewAssignable,crewAssign,crewCancel,crewProject,crewWhy,crewBegin,crewWork,crewList,fitsDeck,roofPostsOf,relocateOrder,logPiles,validPiles,endDayEarly,inviteMarta,deferMarta,bunkAccess,deckFor,canBuildBeds,martaPool,martaStock,martaNeeds,projectCost,canMarta,hasMaterials,blockInfo,queueStatus,sourceHint,haul,haulReconcile,setHauler,makeRequires:t=>makes['make:'+t]?.requires||null,ORDER_MAX,orderable,orderStatus,readyOrder,syncOrders,reachable,ROAST_TIME,validRoast,roastStart,roastTake,eatRoasted,FOOD_ENERGY,eatFood,HUNGER_RATE,HUNGER_RATE_FAST,GROW_TIME,GROW_TIME_FAST,FORAGE_FOOD,FORAGE_BELOW,brookMoment,watchBrook,setPinExtra:f=>{if(typeof f==='function')pinExtras.push(f);},extraItems,roofPlan,isRoofDeck,shapeCells,rectsOf,WORLD,routes,fresh,sites,labels,can,use,tick,builds,begin,assignable,assign,cancel,martaProject,beginMarta,projects,martaNames,reserve,phase,isDay,isNight,isRest,dayLength,rainyNight,pack,shelfItems,shelfNames,stash,unstash,next,opportunities,catalog,checkFurniture,applyFurniture,furnitureView,useFurniture,migrate,fixturePos,fixtureView,pinnedView,gardenPlace,syncFixtures,roofStatus,fixtureBox,fixtureRot,shelfContents,shelfVisual,shelves};if(typeof module!=='undefined')module.exports=api;else window.Campaign=api;
})();
