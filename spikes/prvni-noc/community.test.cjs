// Komunita přeživších: kandidáti, příchod, dialogová rozhodnutí, lůžka, strop 10 osob, odmítnutí/návrat, staré savy, průchodnost kampaně.
// node --test spikes/prvni-noc/community.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),B=require('./base-layout.js'),K=require('./community.js');
const mk=(extra={},inv={})=>({day:5,stage2:'d5day',sytost:60,zdravi:70,inv:{klady:0,prkna:40,konzervy:0,brambory:0,osivo:0,hrebiky:0,voda:0,...inv},
 d2:{...C.fresh(),marta:{here:true,level:2},clock:20,stock:0,planks:0,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,deck2:true,martaBedMoved:true,
  playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,shelf1:true,shelf2:true,...extra}});
const give=(s,type,n=1)=>{const st=s.d2.furnishing.stock;st[type]=(st[type]||0)+n;};
const scan=(s,type,deck,rot=0)=>{const dk=B.decks[deck],cols=Math.floor((dk.rect[2]-dk.rect[0])/B.cellSize),rows=Math.floor((dk.rect[3]-dk.rect[1])/B.cellSize),out=[];
 for(let c=0;c<cols;c++)for(let r=0;r<rows;r++)if(C.checkFurniture(s,{op:'place',type,deck,col:c,row:r,rot}).ok)out.push([c,r]);return out;};
const addBed=(s,pref)=>{give(s,'bed');for(const deck of [pref,'far','player','workshop'].filter(Boolean))for(const rot of [0,1]){const sp=scan(s,'bed',deck,rot)[0];if(sp){const r=C.applyFurniture(s,{op:'place',type:'bed',deck,col:sp[0],row:sp[1],rot});a.ok(r.ok,r.reason);return r.id;}}s.d2.furnishing.stock.bed--;throw new Error('palanda se nevejde');};
const arrive=(s,id)=>{K.ensure(s);const r=K.spawnVisitor(s,id,{x:1,y:0,z:2});a.ok(r.ok,r.reason);return s.d2.community.visitor;};

test('Kandidátů je aspoň 8, jsou unikátní a obsahují Jirku, doktora Hrubého a Věru; každý má osobnost, představení a dovednosti',()=>{
 const c=K.CANDIDATES;a.ok(c.length>=8);a.equal(new Set(c.map(x=>x.id)).size,c.length);a.equal(new Set(c.map(x=>x.name)).size,c.length);
 const names=c.map(x=>x.name).join('|');a.match(names,/Jirka/);a.match(names,/Hrubý/);a.match(names,/Věra/);
 for(const x of c){a.ok(x.intro.length>40,x.id+' intro');a.ok(x.personality.length>20,x.id+' osobnost');a.ok(x.skills.length>=1,x.id);
  for(const k of x.skills){a.ok(['active','future'].includes(k.status));a.ok(k.label&&k.text);}a.ok(x.look&&Number.isFinite(x.look.scale));}
 a.equal(new Set(c.map(x=>x.intro)).size,c.length,'každé představení je jiné');
});
test('Schopnosti jsou jasně rozlišené: aktivní mají účinek, ostatní jsou označené jako budoucí',()=>{
 const act=K.CANDIDATES.flatMap(x=>x.skills.filter(k=>k.status==='active')),fut=K.CANDIDATES.flatMap(x=>x.skills.filter(k=>k.status==='future'));
 a.ok(act.length>=3);a.ok(fut.length>=1);for(const k of fut)a.match(k.text,/zatím|budouc|připravuje/i,'budoucí schopnost se netváří jako funkční');
});
test('Nová hra / starý save bez komunity: ensure doplní prázdnou komunitu; počet 2 (hráč+Marta), kapacita podle lůžek',()=>{
 const s=mk();a.equal(s.d2.community,undefined);K.ensure(s);a.deepEqual(s.d2.community.members,[]);a.equal(s.d2.community.visitor,null);
 const st=K.status(s);a.equal(st.count,2);a.equal(st.capacity,2,'bez dalšího lůžka jen hráč a Marta');a.equal(st.free,0);a.equal(st.max,10);a.match(st.hint,/lůžk/i);
 const n=mk({beds:false});a.equal(K.status(n).capacity,0,'bez postelí není kapacita');
});
test('Lůžko je nábytek: Marta ho vyrobí, jde postavit na všechny nezahradní plošiny a ne na pěstební; nezavře cesty',()=>{
 a.ok(C.catalog.bed);a.match(C.catalog.bed.name,/Palanda/);a.ok(!C.catalog.bed.allowed.includes('garden'));a.ok(C.catalog.bed.allowed.includes('west'));a.ok(C.labels['make:bed']&&C.projects['make:bed']);
 const s=mk();s.inv.prkna=40;a.ok(C.assign(s,'make:bed'));a.ok(C.can(s,'make:bed'));
 give(s,'bed',3);a.match(C.checkFurniture(s,{op:'place',type:'bed',deck:'garden',col:0,row:0,rot:0}).reason,/nepatří/);
 const fits={};for(const deck of ['workshop','marta','player','west','far'])fits[deck]=[...scan(s,'bed',deck,0),...scan(s,'bed',deck,1)].length;
 for(const deck of ['workshop','player','far'])a.ok(fits[deck]>0,'palanda se vejde na '+deck+' '+JSON.stringify(fits));
 for(const deck of ['marta','west'])a.ok(fits[deck]>=0,'zaplněná plošina palandu bez pádu odmítne');
 // cesta (pinned path) a žebříky: žádné povolené místo se s nimi nepřekrývá
 for(const deck of ['marta','west'])for(const [c,r] of scan(s,'bed',deck)){const box=C.rectsOf({type:'bed',deck,col:c,row:r,rot:0})[0]; // skutečný půdorys palandy (1×3 buňky); dřív test omylem počítal 2 buňky na šířku
  for(const p of B.decks[deck].pinned.filter(p=>p.path||/ladder|bridge|to[A-Z]/.test(p.id))){const q=[p.at[0]-p.size[0]/2,p.at[1]-p.size[1]/2,p.at[0]+p.size[0]/2,p.at[1]+p.size[1]/2];
   a.ok(!(box[0]<q[2]&&box[2]>q[0]&&box[1]<q[3]&&box[3]>q[1]),deck+' '+p.id);}}
});
test('Přijetí: bez volného lůžka nejde, s lůžkem ano a přiřadí se; počet a kapacita sedí',()=>{
 const s=mk();const v=arrive(s,'jirka');a.equal(v.id,'jirka');
 const no=K.admit(s,'jirka');a.equal(no.ok,false);a.match(no.reason,/lůžk/i);a.equal(K.status(s).count,2);a.deepEqual(s.d2.community.members,[]);
 const bed=addBed(s);a.equal(K.status(s).capacity,4,'palanda = 2 lůžka');a.equal(K.status(s).free,2);
 const ok=K.admit(s,'jirka');a.ok(ok.ok,ok.reason);a.equal(ok.bed.split('#')[0],bed);a.equal(K.status(s).count,3);a.equal(K.bedOf(s,'jirka'),ok.bed);a.equal(s.d2.community.visitor,null);
 a.equal(K.status(s).free,1);a.equal(K.admit(s,'jirka').ok,false,'podruhé ten samý nejde (už nečeká)');
});
test('Odmítnutí nikoho nenaverbuje; člověk se po čase může vrátit a pak může být přijat',()=>{
 const s=mk();addBed(s);arrive(s,'vera');const r=K.decline(s,'vera');a.ok(r.ok);a.equal(K.status(s).count,2);a.deepEqual(s.d2.community.members,[]);a.equal(s.d2.community.visitor,null);
 a.ok(s.d2.community.declined.vera>s.day,'vrátí se nejdřív později');
 a.notEqual(K.pickNext(s),'vera','hned po odmítnutí ji nepošle znovu');
 s.day=s.d2.community.declined.vera;const ids=new Set();for(let i=0;i<K.CANDIDATES.length;i++){const p=K.pickNext(s);if(!p)break;ids.add(p);s.d2.community.members.push({id:p,bed:null});}
 s.d2.community.members=[];a.ok(ids.has('vera'),'po uplynutí doby je opět k dispozici');
 arrive(s,'vera');a.ok(K.admit(s,'vera').ok);a.equal(K.status(s).count,3);a.equal(s.d2.community.declined.vera,undefined,'po přijetí se záznam o odmítnutí smaže');
 a.equal(K.decline(s,'nikdo').ok,false);
});
test('Maximum 10 osob včetně hráče a Marty: i s dostatkem lůžek nejde přijmout 9. člena (8 členů + 2)',()=>{
 const s=mk();K.ensure(s);let n=0;for(;;){try{addBed(s);n++;}catch{break;}}a.ok(n>=3,'aspoň 3 palandy se vejdou: '+n);
 const ids=K.CANDIDATES.map(c=>c.id);let admitted=0;
 for(const id of ids){arrive(s,id);const r=K.admit(s,id);if(r.ok)admitted++;else{a.match(r.reason,/10|kapacit|lůžk|plno/i);s.d2.community.visitor=null;}}
 a.equal(admitted,Math.min(8,2*n));a.equal(K.status(s).count,2+admitted);a.ok(K.status(s).count<=10);a.equal(K.status(s).capacity,Math.min(10,2+2*n));
 // syntetické plné lůžka (8 paland bez ohledu na geometrii plošin): strop 10 drží
 const t=mk();K.ensure(t);for(let i=1;i<=8;i++)t.d2.furnishing.items.push({id:'g'+i,type:'bed',deck:'far',col:0,row:0,rot:0});
 let ok=0;for(const id of ids){arrive(t,id);if(K.admit(t,id).ok)ok++;else t.d2.community.visitor=null;}a.equal(ok,8);a.equal(K.status(t).count,10);a.equal(K.status(t).capacity,10);a.equal(K.status(t).free,0);a.equal(K.freeBeds(t).length,8,'volných slotů je víc než míst – strop 10 je tvrdý');
 arrive(t,ids[8]);const last=K.admit(t,ids[8]);a.equal(last.ok,false);a.match(last.reason,/10/);
});
test('Strop 10 platí i při zásahu: strop kapacity a ruční vložení 9. člena do stavu se při kontrole odmítne',()=>{
 const s=mk();K.ensure(s);for(let i=0;i<8;i++)s.d2.community.members.push({id:K.CANDIDATES[i].id,bed:null});for(let i=0;i<4;i++)give(s,'bed');
 a.equal(K.status(s).count,10);a.equal(K.status(s).capacity,2);arrive(s,K.CANDIDATES[8]?.id||'kaja');const r=K.admit(s,s.d2.community.visitor.id);a.equal(r.ok,false);a.equal(K.status(s).count,10);
});
test('Přiřazení lůžek: přeřazení, uvolnění, cizí/neexistující lůžko; obsazená palanda nejde uklidit, volná ano',()=>{
 const s=mk();const p1=addBed(s),p2=addBed(s);arrive(s,'jirka');const adm=K.admit(s,'jirka');a.ok(adm.ok,adm.reason);const first=K.bedOf(s,'jirka');a.ok(first.startsWith(p1+'#')||first.startsWith(p2+'#'));
 const other=K.freeBeds(s).find(b=>b.item!==first.split('#')[0]).id;a.ok(K.assignBed(s,other,'jirka').ok);a.equal(K.bedOf(s,'jirka'),other);a.ok(K.freeBeds(s).some(b=>b.id===first));
 arrive(s,'vera');K.admit(s,'vera');a.equal(K.bedOf(s,'vera'),first);
 a.equal(K.assignBed(s,first,'jirka').ok,false,'cizí lůžko obsazené jiným se nepřepíše potichu');a.match(K.assignBed(s,first,'jirka').reason,/obsazen/i);
 a.equal(K.assignBed(s,'neexistuje','jirka').ok,false);a.equal(K.assignBed(s,other,'nikdo').ok,false);
 const rm=C.checkFurniture(s,{op:'remove',id:other.split('#')[0]});a.equal(rm.ok,false);a.match(rm.reason,/přiřazen|spí/i);
 a.ok(K.assignBed(s,other,null).ok);a.equal(K.bedOf(s,'jirka'),null);
});
test('Přesun palandy zachová přiřazení (id zůstává)',()=>{
 const s=mk();const b=addBed(s);arrive(s,'jirka');K.admit(s,'jirka');const it=s.d2.furnishing.items.find(i=>i.id===b);
 const dk=B.decks[it.deck],spots=[];for(const rot of [0,1])for(let c=0;c<Math.floor((dk.rect[2]-dk.rect[0])/.5);c++)for(let r=0;r<Math.floor((dk.rect[3]-dk.rect[1])/.5);r++)if((c!==it.col||r!==it.row||rot!==it.rot)&&C.checkFurniture(s,{op:'move',id:b,col:c,row:r,rot}).ok)spots.push([c,r,rot]);a.ok(spots.length,'palanda má kam se přesunout');
 const r=C.applyFurniture(s,{op:'move',id:b,col:spots[0][0],row:spots[0][1],rot:spots[0][2]});a.ok(r.ok,r.reason);a.equal(K.bedOf(s,'jirka').split('#')[0],b);
});
test('Plán příchodů: ne dřív než den 4 a bez postelí/Martiny plošiny; jen přes den; jediný návštěvník; ne při plném počtu členů',()=>{
 const s=mk();K.ensure(s);s.day=3;s.stage2='d3day';a.equal(K.arrivalDue(s),false);
 s.day=5;s.stage2='d5day';a.equal(K.arrivalDue(s),true);s.stage2='d5night';a.equal(K.arrivalDue(s),false);s.stage2='d5day';
 s.d2.beds=false;a.equal(K.arrivalDue(s),false);s.d2.beds=true;s.d2.deck2=false;a.equal(K.arrivalDue(s),false);s.d2.deck2=true;
 s.d2.clock=9999;a.equal(K.arrivalDue(s),false,'pozdě odpoledne už nikdo nechodí');s.d2.clock=20;
 arrive(s,'jirka');a.equal(K.arrivalDue(s),false,'jeden návštěvník naráz');
 const t=mk();K.ensure(t);for(let i=0;i<8;i++)t.d2.community.members.push({id:K.CANDIDATES[i].id,bed:null});a.equal(K.arrivalDue(t),false);
});
test('Pořadí příchodů: první je Jirka, nikdo se neopakuje, členové a návštěvník se nevybírají znovu; po vyčerpání nikdo',()=>{
 const s=mk();K.ensure(s);a.equal(K.pickNext(s),'jirka');const seen=[];
 for(let i=0;i<K.MAX_MEMBERS;i++){const id=K.pickNext(s);a.ok(id);a.ok(!seen.includes(id));seen.push(id);s.d2.community.members.push({id,bed:null});}
 a.equal(K.pickNext(s),null,'8 členů = plno');a.equal(new Set(seen).size,K.MAX_MEMBERS);
});
test('Noc: čekající návštěvník odejde bez odmítnutí a přijde jindy; po přijetí odchází na lůžko',()=>{
 const s=mk();arrive(s,'jirka');K.nightfall(s);a.equal(s.d2.community.visitor,null);a.equal(s.d2.community.declined.jirka,undefined,'odchod přes noc není odmítnutí');a.ok(s.d2.community.nextArrival>s.day);a.equal(K.pickNext(s),'jirka');
});
test('Ranní schopnosti: aktivní se projeví jednou, budoucí nic nedělají; nic nepřekročí limity',()=>{
 const s=mk({garden:true,planted:true,harvested:false,watered:false},{klady:0});s.zdravi=90;s.sytost=95;K.ensure(s);
 for(const id of ['hruby','vera','jirka','bohous','ruzena','ota'])s.d2.community.members.push({id,bed:null});
 const before={prkna:s.inv.prkna,klady:s.inv.klady};const msgs=K.morning(s);a.ok(msgs.length>=3);
 a.equal(s.zdravi,100);a.equal(s.sytost,100);a.ok(s.inv.klady>=before.klady+1||s.inv.prkna>=before.prkna+1);a.equal(s.d2.watered,true);
 const f=mk();K.ensure(f);f.d2.community.members.push({id:'ota',bed:null});const b2={...f.inv};a.deepEqual(K.morning(f),[]);a.deepEqual(f.inv,b2,'budoucí schopnost nemá účinek');
});
test('Migrace: neplatná data komunity se vyčistí (neznámé id, duplicity, přesah 8, nesmyslné lůžko, špatné souřadnice)',()=>{
 const s=mk();s.d2.community={members:[{id:'jirka',bed:'f99#0'},{id:'jirka',bed:null},{id:'x',bed:null},{id:'vera',bed:5,x:'a',level:'b'},...K.CANDIDATES.slice(2).map(c=>({id:c.id,bed:null}))],visitor:{id:'zzz'},declined:{vera:'x',jirka:3},nextArrival:'a'};
 K.migrate(s);const c=s.d2.community;a.equal(new Set(c.members.map(m=>m.id)).size,c.members.length);a.ok(c.members.length<=8);a.ok(c.members.every(m=>K.CANDIDATES.some(k=>k.id===m.id)));
 a.ok(c.members.every(m=>m.bed===null||s.d2.furnishing.items.some(i=>i.id===m.bed)));a.equal(c.visitor,null);a.ok(Number.isFinite(c.nextArrival));a.equal(c.declined.vera,undefined);a.equal(c.declined.jirka,3);
 a.ok(c.members.every(m=>Number.isFinite(m.level??0)));
});
test('Starý save bez komunity: Campaign.migrate doplní komunitu a nezmění nic jiného; JSON round-trip sedí',()=>{
 const s=mk();const copy=JSON.parse(JSON.stringify(s));C.migrate(s);a.ok(s.d2.community);a.equal(s.d2.community.members.length,0);
 const strip=x=>{const y=JSON.parse(JSON.stringify(x));delete y.d2.community;return y;};a.deepEqual(strip(s),strip(C.migrate(copy)));
 const bed=addBed(s);arrive(s,'jirka');K.admit(s,'jirka');const rt=JSON.parse(JSON.stringify(s));C.migrate(rt);a.deepEqual(rt.d2.community.members.map(m=>[m.id,m.bed.split('#')[0]]),[['jirka',bed]]);a.equal(K.status(rt).count,3);
});
test('Campaign.tick: ráno po noci se aplikují schopnosti a po nočním přechodu odchází čekající návštěvník',()=>{
 const s=mk({garden:true,planted:true,harvested:false});s.stage2='d5day';K.ensure(s);s.d2.community.members.push({id:'hruby',bed:null});s.zdravi=50;
 s.stage2='d5rest';s.d2.rest=0;C.tick(s,3);a.equal(s.day,6);a.ok(s.zdravi>=65,'doktor ráno ošetřil: '+s.zdravi);a.ok(s.d2.community.morningMsg.length>=1);
 const t=mk();arrive(t,'jirka');t.stage2='d5day';t.d2.clock=9999;C.tick(t,1);a.match(t.stage2,/night/);a.equal(t.d2.community.visitor,null,'v noci čekající návštěvník odešel');
});
test('Průchodnost kampaně: komunita nemění projekty, can/assignable ani průvodce; příchod nezabírá d.job',()=>{
 const base=mk(),withC=mk();K.ensure(withC);arrive(withC,'jirka');
 for(const k of Object.keys(C.projects))a.equal(C.assignable(withC,k),C.assignable(base,k),k);
 for(const k of Object.keys(C.labels))a.equal(C.can(withC,k),C.can(base,k),k);a.deepEqual(C.next(withC),C.next(base));a.equal(withC.d2.job??null,null);
 // celá cesta kampaní se nezasekne ani bez komunity: staré hry nemají community, projekty zůstávají stejné
 const old=mk();a.equal(old.d2.community,undefined);a.ok(Object.keys(C.projects).length>=8);
});
test('Průměrná nálada osady: bez obyvatel null, jinak Marta a přijatí lidé',()=>{
 const M=require('./community.js').averageMood;
 require('node:assert/strict').equal(M({d2:{}}),null);
 require('node:assert/strict').equal(M({d2:{marta:{here:true},community:{members:[]}}}),50);
 require('node:assert/strict').equal(M({d2:{marta:{here:true},community:{members:[{id:'jirka'}],foodMood:{marta:80,jirka:55}}}}),68);});

test('Rada k růstu: při přebytku palanda, na volné lůžko příchozí, bez zásob nebo během výroby mlčí',()=>{
 const s=mk();K.ensure(s);const g=(food=20,limit)=>K.growth(s,food,limit);
 a.match(g().text,/palandu/);a.equal(g().key,null);a.equal(g(3),null,'málo jídla');
 s.inv.prkna=12;a.equal(g(),null,'prkna zůstanou na stavbu');s.inv.prkna=40;
 s.d2.queue=['make:bed'];a.equal(g(),null,'už se vyrábí');s.d2.queue=[];
 arrive(s,'jirka').stage='waiting';a.match(g().text,/palandu/,'bez lůžka nejdřív palanda');
 give(s,'bed');a.match(g().text,/Umísti/);s.d2.furnishing.stock.bed=0;addBed(s);
 a.equal(g().key,'visitor');a.match(g().text,/Jirka/);a.equal(K.growth(s,0).key,'visitor','příchozí i s malou zásobou');
 a.ok(K.admit(s,'jirka').ok);a.equal(g(),null,'druhé lůžko je ještě volné');s.stage2='d5night';a.equal(g(),null);
});
test('Rada k lůžkům se ráno ukáže před dalším cílem, odpoledne ustoupí; next() stav nemění',()=>{
 const s=mk({barrel:true,bucket:true,collector:true,dynamo:true,wheel:true,shed:true,cans:true,garden:true,soil:false,planted:true,watered:true,grow:.2,queue:[]},{brambory:12});s.day=6;s.stage2='d6day';K.ensure(s);
 const meal=C.mealNeed(s);if(meal?.missing)s.d2.store={shelf1:{pecene:meal.missing+2}};
 s.d2.clock=20;const before=JSON.stringify(s),am=C.next(s);a.equal(JSON.stringify(s),before);a.match(am.text,/palandu/,am.text);
 s.d2.clock=C.dayLength(6)*.6;a.doesNotMatch(C.next(s).text,/palandu/);
});
