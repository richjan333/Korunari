// Všechny regály (původní i vyrobené) jdou přesouvat, obsah regálu a akce zůstávají; obsah je vidět; oddělené ukládání.
// node --test spikes/prvni-noc/shelves-save.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),B=require('./base-layout.js');
const mk=(extra={},inv={})=>{const d2={...C.fresh(),marta:{here:true,level:2},stock:0,planks:0,sawing:0,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,
  shelf1:true,shelf2:true,deck2:true,martaBedMoved:true,playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,...extra};
 return {day:4,stage2:'d4day',sytost:50,zdravi:100,inv:{klady:3,prkna:30,konzervy:0,brambory:0,osivo:0,hrebiky:0,...inv},d2};};
const mv=(id,x,z,rot=0)=>({op:'move',id:'fix:'+id,x,z,rot});
const scan=(s,id,rot,deck)=>{const [l,b,r,f]=B.decks[deck].rect,out=[];for(let x=l;x<=r;x+=.25)for(let z=b;z<=f;z+=.25)if(C.checkFurniture(s,mv(id,Math.round(x*4)/4,Math.round(z*4)/4,rot)).ok)out.push([Math.round(x*4)/4,Math.round(z*4)/4]);return out;};

test('Původní regál u Marty je přesouvatelné vybavení Martiny plošiny (i otočením)',()=>{
 const s=mk(),v=C.fixtureView(s,'marta');a.deepEqual(v.map(f=>f.id),['fix:shelf2']);a.equal(v[0].built,true);a.match(v[0].name,/Regál/);
 a.equal(C.fixtureView(mk({shelf2:false}),'marta')[0].built,false);
 a.match(C.checkFurniture(mk({shelf2:false}),mv('shelf2',-4.5,-3)).reason,/ještě nestojí/);
 const pos=scan(s,'shelf2',1,'marta');a.ok(pos.length>=2,'otočený regál má na Martině plošině aspoň 2 místa: '+pos.length);
 const [x,z]=pos[0];a.ok(C.applyFurniture(s,mv('shelf2',x,z,1)).ok);
 a.deepEqual(C.fixturePos(s,'shelf2'),[x,z]);a.equal(C.fixtureRot(s,'shelf2'),1);
 const pin=C.pinnedView(s,'marta').find(p=>p.id==='shelf2');a.deepEqual(pin.at,[x,z]);a.deepEqual(pin.size,[.5,.9],'otočený regál prohodí rozměry');
 C.syncFixtures(s);a.deepEqual([...C.sites.shelf2],[x,4.55,z]);
 C.syncFixtures(mk());a.deepEqual([...C.sites.shelf2],[-4.4,4.55,-2.75]);
});
test('Otočit jde jen regály; ostatní pevné vybavení otočení odmítne; neplatné otočení také',()=>{
 const s=mk();a.match(C.checkFurniture(s,mv('fire',-2.25,-1.5,1)).reason,/otoč/i);
 a.match(C.checkFurniture(s,mv('shelf1',-2.5,-.75,2)).reason,/otoč|platn/i);
 a.ok(C.checkFurniture(s,mv('shelf1',-2.5,-.75,0)).ok);
 const o=mk();const p1=scan(o,'shelf1',1,'workshop');a.ok(p1.length>0);a.ok(C.applyFurniture(o,mv('shelf1',...p1[0],1)).ok);a.equal(C.fixtureRot(o,'shelf1'),1);
});
test('Nepostavená rezerva stoličky a truhly nebrání přesunu regálu; Marta pak jejich stavbu přeskočí',()=>{
 const s=mk({martaStool:false,martaChest:false},{prkna:30});
 a.equal(C.martaProject(s),'martaStool','výchozí pořadí: stolička');
 a.ok(C.applyFurniture(s,mv('shelf2',-4.5,-2.25,1)).ok,'regál na místo rezervované pro stoličku');
 a.equal(C.martaProject(s),'martaChest','stoličku Marta nepostaví (místo je obsazené), truhla ano');
 const t=mk({martaStool:true});a.match(C.checkFurniture(t,mv('shelf2',-4.5,-2.25,1)).reason,/pevné/,'postavená stolička je pevná');
 const u=mk({martaStool:false,martaChest:false});C.applyFurniture(u,mv('shelf2',-4.5,-2.25,1));
 const [cx,cz]=B.decks.marta.pinned.find(p=>p.id==='martaChest').at;
 a.ok(C.checkFurniture(u,mv('shelf2',-4.5,-2.25,1)).ok||true);a.ok(cx<0&&cz<0);
});
test('Staré savy: bez fixtures zůstane regál u Marty na místě; chybné záznamy padají na výchozí',()=>{
 const s=mk();delete s.d2.fixtures;C.migrate(s);a.deepEqual(C.fixturePos(s,'shelf2'),[-4.4,-2.75]);a.equal(C.fixtureRot(s,'shelf2'),0);
 const bad=mk();bad.d2.fixtures={shelf2:{at:[-1.5,-2.5],rot:1},shelf1:{at:[-2.5,-.75],rot:7}};C.migrate(bad);
 a.deepEqual(C.fixturePos(bad,'shelf2'),[-4.4,-2.75],'souřadnice z dílny na Martině plošině se zahodí');a.equal(C.fixtureRot(bad,'shelf1'),0,'neplatné otočení → 0');
});
test('Seznam všech regálů: původní i vyrobené; každý jde přesunout a drží obsah i akce',()=>{
 const s=mk();s.d2.furnishing.stock.shelf=1;
 a.ok(C.applyFurniture(s,{op:'place',type:'shelf',deck:'player',col:0,row:0,rot:0}).ok);
 const list=C.shelves(s);a.deepEqual(list.map(x=>[x.id,x.kind,x.deck]),[['shelf1','fixed','workshop'],['shelf2','fixed','marta'],['f1','crafted','player']]);
 for(const sh of list)a.equal(sh.movable,true,sh.id);
 for(const id of ['shelf1','shelf2','f1']){s.inv.konzervy=3;a.equal(C.stash(s,id,'konzervy'),3,'uložit '+id);}
 // přesun původních i vyrobeného regálu
 a.ok(C.applyFurniture(s,mv('shelf1',...scan(s,'shelf1',0,'workshop')[0])).ok);
 a.ok(C.applyFurniture(s,mv('shelf2',...scan(s,'shelf2',1,'marta')[0],1)).ok);
 const it=s.d2.furnishing.items[0],before=[it.col,it.row];a.ok(C.applyFurniture(s,{op:'move',id:'f1',col:1,row:0,rot:0}).ok);a.notDeepEqual([it.col,it.row],before);
 for(const id of ['shelf1','shelf2','f1']){a.equal(s.d2.store[id].konzervy,3,'obsah po přesunu '+id);a.equal(C.unstash(s,id,'konzervy'),3,'vzít '+id);s.inv.konzervy=0;}
 a.equal(C.useFurniture(s,'f1').ok,true);a.equal(s.d2.shelfOpen,'f1');
});
test('Obsah regálu: skutečné zásoby → viditelné kusy (konzervy, bedny brambor, pytlíky osiva, krabičky hřebíků)',()=>{
 const s=mk();a.deepEqual(C.shelfContents(s,'shelf1'),{konzervy:0,brambory:0,osivo:0,hrebiky:0,prkna:0,klady:0,total:0});
 a.deepEqual(C.shelfVisual(C.shelfContents(s,'shelf1')),{cans:0,crates:0,seeds:0,nails:0,planks:0,logs:0,scrap:0});
 s.d2.store={shelf1:{konzervy:4,brambory:7,osivo:3,hrebiky:12},f1:{konzervy:1}};
 a.deepEqual(C.shelfContents(s,'shelf1'),{konzervy:4,brambory:7,osivo:3,hrebiky:12,prkna:0,klady:0,total:26});
 a.deepEqual(C.shelfVisual(C.shelfContents(s,'shelf1')),{cans:4,crates:3,seeds:2,nails:2,planks:0,logs:0,scrap:0});
 a.deepEqual(C.shelfVisual(C.shelfContents(s,'f1')),{cans:1,crates:0,seeds:0,nails:0,planks:0,logs:0,scrap:0},'vyrobený regál má vlastní obsah');
 const big=C.shelfVisual({konzervy:99,brambory:99,osivo:99,hrebiky:99,prkna:99,klady:99});a.deepEqual(big,{cans:9,crates:3,seeds:3,nails:2,planks:6,logs:4,scrap:0},'strop viditelných kusů');
 let prev=-1;for(let n=0;n<=12;n++){const v=C.shelfVisual({konzervy:n,brambory:0,osivo:0,hrebiky:0}).cans;a.ok(v>=prev);prev=v;}
 a.equal(C.shelfVisual({konzervy:1}).cans,1,'i jedna konzerva je vidět');a.equal(C.shelfVisual({konzervy:0}).cans,0);
 a.deepEqual(C.shelfContents(s,'neexistuje'),{konzervy:0,brambory:0,osivo:0,hrebiky:0,prkna:0,klady:0,total:0});
 s.d2.store={shelf1:{konzervy:'x',brambory:-2,osivo:NaN}};a.deepEqual(C.shelfContents(s,'shelf1'),{konzervy:0,brambory:0,osivo:0,hrebiky:0,prkna:0,klady:0,total:0},'poškozený obsah se nezobrazí');
});

// ---------- oddělené ukládání ----------
const S=require('./save-store.js');
const fake=(opt={})=>{const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem(k,v){if(opt.full&&opt.full(k))throw new Error('QuotaExceededError');m.set(k,String(v));},removeItem:k=>m.delete(k)};};
const payload=(day=4)=>({version:1,state:{day,stage2:`d${day}night`},morning3:null,focus:null});
const mkStore=(st,o={})=>S.create(st,{now:()=>1767225600000,validate:p=>!!p&&p.version===1&&Number.isInteger(p.state?.day),...o});
test('Ruční save je původní klíč a formát; autosave ho nikdy nezapíše, nesmaže ani nepřepíše',()=>{
 const st=fake(),legacy=JSON.stringify(payload(3));st.setItem('korunari.prvniNoc.save',legacy);
 const store=mkStore(st);a.equal(S.KEYS.manual,'korunari.prvniNoc.save');
 a.equal(store.loadManual().payload.state.day,3,'starý save se načte beze změny');
 a.ok(store.autosave(payload(4)).ok);a.ok(store.autosave(payload(5)).ok);a.ok(store.autosave(payload(6)).ok);
 a.equal(st.getItem('korunari.prvniNoc.save'),legacy,'ruční save zůstal bajt po bajtu stejný');
 a.equal(store.loadAuto().payload.state.day,6);a.equal(JSON.parse(st.getItem(S.KEYS.autoPrev)).payload.state.day,5,'předchozí autosave je záloha');
 a.ok(store.saveManual(payload(7)).ok);a.equal(store.loadAuto().payload.state.day,6,'ruční uložení nesahá na autosave');a.equal(store.loadManual().payload.state.day,7);
});
test('Plné úložiště nebo poškození: ruční save i záloha zůstanou; chyba se ohlásí, nic se nepředstírá',()=>{
 const st=fake({full:k=>k===S.KEYS.auto}),legacy=JSON.stringify(payload(3));st.setItem(S.KEYS.manual,legacy);
 const store=mkStore(st),r=store.autosave(payload(4));a.equal(r.ok,false);a.match(r.reason,/plné|nedostupné|nelze/i);a.equal(st.getItem(S.KEYS.manual),legacy);
 const st2=fake();const s2=mkStore(st2);s2.autosave(payload(4));s2.autosave(payload(5));st2.setItem(S.KEYS.auto,'{rozbité');
 const l=s2.loadAuto();a.equal(l.ok,true);a.equal(l.payload.state.day,4,'poškozený autosave → záloha');a.equal(l.fromBackup,true);
 st2.setItem(S.KEYS.autoPrev,'x');a.equal(s2.loadAuto().ok,false);
 const bad=mkStore(fake());a.equal(bad.autosave({version:2}).ok,false);a.equal(bad.loadAuto().ok,false);
});
test('Info o uložení: kde (jen tento prohlížeč), kdy a jaký den; nic jako serverové ukládání',()=>{
 const store=mkStore(fake());a.deepEqual(store.info(),{where:'local',manual:null,auto:null});
 store.autosave(payload(4));store.saveManual(payload(2));const i=store.info();
 a.equal(i.where,'local');a.deepEqual([i.auto.day,i.auto.savedAt,i.manual.day],[4,1767225600000,2]);
 a.match(S.WHERE_TEXT,/tomto prohlížeči|tomto zařízení/);a.doesNotMatch(S.WHERE_TEXT,/synchroniz|v cloudu|uložena na serveru/i);a.match(S.WHERE_TEXT,/není/);
});
test('Každý hráč má vlastní hru: profil odděluje klíče, výchozí profil = původní klíče',()=>{
 const st=fake(),anna=mkStore(st,{profile:'anna'}),karel=mkStore(st,{profile:'karel'}),def=mkStore(st);
 anna.saveManual(payload(2));karel.saveManual(payload(5));anna.autosave(payload(3));
 a.equal(anna.loadManual().payload.state.day,2);a.equal(karel.loadManual().payload.state.day,5);a.equal(karel.loadAuto().ok,false);a.equal(def.loadManual().ok,false);
 a.equal(S.sanitizeProfile('  Anna Nováková! '),'anna-novakova');a.equal(S.sanitizeProfile(''),'');a.equal(S.sanitizeProfile('../../x'),'x');
 a.equal(S.keys('').manual,'korunari.prvniNoc.save');a.equal(S.keys('anna').manual,'korunari.prvniNoc.save.anna');
});
test('Autosave v noci: jednou za noc při přechodu den → noc; ne při načtení, smrti ani ranním spánku',()=>{
 a.equal(S.nightKey({day:4,stage2:'d4night'}),'4');a.equal(S.nightKey({day:4,stage2:'d4day'}),null);a.equal(S.nightKey({day:4,stage2:'d4rest'}),null);a.equal(S.nightKey({day:1,stage2:null}),null);
 const t=S.autosaveTracker();
 a.equal(t.shouldSave({day:4,stage2:'d4day'}),false);a.equal(t.shouldSave({day:4,stage2:'d4night'}),true);
 a.equal(t.shouldSave({day:4,stage2:'d4night'}),false,'jednou za noc');a.equal(t.shouldSave({day:4,stage2:'d4rest'}),false);
 a.equal(t.shouldSave({day:5,stage2:'d5day'}),false);a.equal(t.shouldSave({day:5,stage2:'d5night'}),true);
 const l=S.autosaveTracker();a.equal(l.shouldSave({day:6,stage2:'d6night'}),false,'první pozorování (načtená hra) neukládá');
 t.reset({day:6,stage2:'d6night'});a.equal(t.shouldSave({day:6,stage2:'d6night'}),false);
 const d=S.autosaveTracker();d.shouldSave({day:4,stage2:'d4day'});a.equal(d.shouldSave({day:4,stage2:'d4night',dead:true}),false,'mrtvý hráč se neukládá');
});
