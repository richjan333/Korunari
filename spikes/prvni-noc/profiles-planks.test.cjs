// Prkna a klády do regálu (skutečné zásoby) + výběr hráče (oddělené profily na jednom prohlížeči).
// node --test spikes/prvni-noc/profiles-planks.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),S=require('./save-store.js');
const mk=(inv={})=>({day:4,stage2:'d4day',inv:{klady:0,prkna:0,konzervy:0,brambory:0,osivo:0,hrebiky:0,...inv},
 d2:{...C.fresh(),shelf1:true,shelf2:true,playerDeck:true,deck2:true,furnishing:{items:[{id:'f1',type:'shelf',deck:'player',col:2,row:2,rot:0}]}}});
const mem=()=>{const m=new Map();return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]??null,get length(){return m.size;}};};

test('Regál přijme i prkna a klády (nosí se v rukou), nic se neztratí a batoh se tím nezmění',()=>{
 for(const id of ['shelf1','shelf2','f1']){const s=mk({prkna:7,klady:3,konzervy:2});
  a.equal(C.stash(s,id,'prkna'),7,'prkna '+id);a.equal(C.stash(s,id,'klady'),3,'klády '+id);
  a.deepEqual([s.inv.prkna,s.inv.klady],[0,0]);a.equal(C.shelfContents(s,id).prkna,7);a.equal(C.shelfContents(s,id).klady,3);
  a.equal(C.shelfContents(s,id).total,10,'total počítá i prkna a klády');
  a.equal(C.pack.load(s.inv),.8,'váha batohu se prkny ani klády neřídí');
  s.inv.konzervy=7;// batoh plný (2.8 kg) – prkna se vybírají dál, jde o věci v rukou
  a.equal(C.unstash(s,id,'prkna'),7);a.equal(C.unstash(s,id,'klady'),3);a.equal(s.inv.prkna,7);a.equal(s.inv.klady,3);a.equal(C.shelfContents(s,id).total,0);}
});
test('Prkna a klády mají vlastní názvy a pack.w zůstává jen pro batoh',()=>{
 a.deepEqual(Object.keys(C.pack.w).sort(),['brambory','hrebiky','konzervy','korinky','maso','osivo','pecene','srot']);
 a.deepEqual(C.shelfItems.slice().sort(),['brambory','hrebiky','klady','konzervy','korinky','maso','osivo','pecene','prkna','srot']);
 a.equal(C.shelfNames.prkna,'Prkna');a.equal(C.shelfNames.klady,'Klády');
});
test('Regál bez postavení neuloží prkna; neznámá věc (voda) se odmítne',()=>{
 const s=mk({prkna:4,voda:2});s.d2.shelf2=false;a.equal(C.stash(s,'shelf2','prkna'),0);a.equal(s.inv.prkna,4);a.equal(C.stash(s,'shelf1','voda'),0);a.equal(s.inv.voda,2);
});
test('Vizuál: prkna jako hromádka (max 6, po 4), klády jako špalky (max 4, po 2); i jedna věc je vidět',()=>{
 const v=(p,k)=>C.shelfVisual({prkna:p,klady:k});
 a.deepEqual([v(0,0).planks,v(0,0).logs],[0,0]);a.deepEqual([v(1,1).planks,v(1,1).logs],[1,1]);
 a.equal(v(4,0).planks,1);a.equal(v(5,0).planks,2);a.equal(v(99,0).planks,6);a.equal(v(0,3).logs,2);a.equal(v(0,99).logs,4);
 a.deepEqual(C.shelfVisual({konzervy:9,brambory:3,osivo:2,hrebiky:6,prkna:8,klady:2}),{cans:9,crates:1,seeds:1,nails:1,planks:2,logs:1,scrap:0});
});
test('Neplatné množství prkna/klád v savu se při migraci vyčistí (starý save bez nich funguje)',()=>{
 const s=mk();s.d2.store={shelf1:{konzervy:2,prkna:-3,klady:1.5},f1:{prkna:5}};C.migrate(s);
 a.equal(C.shelfContents(s,'shelf1').prkna,0);a.equal(C.shelfContents(s,'shelf1').klady,0);a.equal(C.shelfContents(s,'shelf1').konzervy,2);a.equal(C.shelfContents(s,'f1').prkna,5);
 const old=mk();delete old.d2.store;C.migrate(old);a.equal(C.shelfContents(old,'shelf1').total,0);
});

test('Profily: výchozí „Hlavní hra“ má původní klíče a staré savy; nový hráč se přidá a nic nepřepíše',()=>{
 const st=mem();st.setItem(S.KEYS.manual,'{"old":1}');
 a.deepEqual(S.profiles.list(st).map(p=>[p.id,p.label]),[['','Hlavní hra']]);
 const r=S.profiles.add(st,'  Anežka ');a.equal(r.ok,true);a.equal(r.id,'anezka');a.equal(r.label,'Anežka');
 a.deepEqual(S.profiles.list(st).map(p=>p.id),['','anezka']);a.equal(st.getItem(S.KEYS.manual),'{"old":1}','starý save je nedotčený');
 const again=S.profiles.add(st,'ANEZKA');a.equal(again.ok,true);a.equal(again.existed,true);a.equal(S.profiles.list(st).length,2,'duplicita se nezaloží');
});
test('Profily: prázdné/nesmyslné jméno a rezervovaná jména se odmítnou; „hlavní“ je výchozí hra',()=>{
 const st=mem();for(const bad of ['','   ','###','🙂'])a.equal(S.profiles.add(st,bad).ok,false,JSON.stringify(bad));
 const m=S.profiles.add(st,'Hlavní hra');a.equal(m.ok,true);a.equal(m.id,'');a.equal(S.profiles.list(st).length,1,'Hlavní hra není nový profil');
 a.match(S.profiles.add(st,'x'.repeat(60)).label,/^x{24}$/,'jméno se zkrátí stejně jako klíč');
});
test('Profily: najdou se i savy vytvořené starým ?hrac= (bez registru) a poškozený registr nic nerozbije',()=>{
 const st=mem();st.setItem(S.keys('Karel').manual,'{}');st.setItem(S.keys('eva').auto,'{}');st.setItem(S.keys('eva').autoPrev,'{}');
 a.deepEqual(S.profiles.list(st).map(p=>p.id),['','eva','karel']);
 st.setItem('korunari.prvniNoc.profiles','{{špatně');a.ok(S.profiles.list(st).length>=3);
 const broken={getItem(){throw new Error('x');},setItem(){throw new Error('x');}};a.deepEqual(S.profiles.list(broken).map(p=>p.id),['']);a.equal(S.profiles.add(broken,'Pepa').ok,false);
});
test('Profily: izolace – autosave a ruční save jednoho hráče druhý nevidí ani nepřepíše',()=>{
 const st=mem(),ok=()=>true,mkS=p=>S.create(st,{profile:p,validate:ok}),pay=d=>({version:1,state:{day:d},morning3:null});
 const main=mkS(''),eva=mkS('eva');main.saveManual(pay(3));eva.saveManual(pay(5));eva.autosave(pay(6));
 a.equal(main.loadManual().payload.state.day,3);a.equal(eva.loadManual().payload.state.day,5);a.equal(main.loadAuto().ok,false);a.equal(eva.loadAuto().payload.state.day,6);
 main.autosave(pay(4));a.equal(eva.loadAuto().payload.state.day,6);a.equal(eva.info().manual.day,5);
});
test('Profily: adresa pro přepnutí zachová ostatní parametry a nastaví/odstraní hrac',()=>{
 a.equal(S.profiles.url('http://h/spikes/prvni-noc/?den=4&rychle=1','eva'),'http://h/spikes/prvni-noc/?den=4&rychle=1&hrac=eva');
 a.equal(S.profiles.url('http://h/p/?hrac=eva&den=4','karel'),'http://h/p/?hrac=karel&den=4');
 a.equal(S.profiles.url('http://h/p/?hrac=eva','' ),'http://h/p/');
});
test('Regresní: s nepřesunutým Martiným regálem staví Marta stoličku i truhlu jako dřív',()=>{
 const s=mk({prkna:40});Object.assign(s.d2,{marta:{here:true,level:2},beds:true,martaStool:false,martaChest:false});
 a.deepEqual(s.d2.fixtures,{});a.equal(C.martaProject(s),'martaStool');s.d2.martaStool=true;a.equal(C.martaProject(s),'martaChest');
});
