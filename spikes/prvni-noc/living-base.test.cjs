// Jirka (2 klády/den, jednou za den), větší Martina plošina (migrace starých savů, palanda, průchody), autonomní střechy pro obytné plošiny členů.
// node --test spikes/prvni-noc/living-base.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),B=require('./base-layout.js'),K=require('./community.js');
const mk=(extra={},inv={})=>({day:6,stage2:'d6day',sytost:60,zdravi:70,inv:{klady:0,prkna:0,konzervy:0,brambory:0,osivo:0,hrebiky:0,voda:0,plachty:0,...inv},
 d2:{...C.fresh(),marta:{here:true,level:2},clock:20,stock:0,planks:0,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,deck2:true,martaBedMoved:true,
  playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,shelf1:true,shelf2:true,...extra}});
const give=(s,t,n=1)=>{const st=s.d2.furnishing.stock;st[t]=(st[t]||0)+n;};
const scan=(s,type,deck)=>{const dk=B.decks[deck],o=[];for(const rot of [0,1])for(let c=0;c<Math.floor((dk.rect[2]-dk.rect[0])/.5);c++)for(let r=0;r<Math.floor((dk.rect[3]-dk.rect[1])/.5);r++)if(C.checkFurniture(s,{op:'place',type,deck,col:c,row:r,rot}).ok)o.push([c,r,rot]);return o;};
const bedOn=(s,deck,corner=false)=>{give(s,'bed');const dk=B.decks[deck],cx=(dk.rect[0]+dk.rect[2])/2,cz=(dk.rect[1]+dk.rect[3])/2,dist=([c,r,rot])=>{const q=C.rectsOf({type:'bed',deck,col:c,row:r,rot})[0];return Math.hypot((q[0]+q[2])/2-cx,(q[1]+q[3])/2-cz);};
 const sp=scan(s,'bed',deck).sort((x,y)=>corner?dist(y)-dist(x):dist(x)-dist(y)),[c,r,rot]=sp[0];const res=C.applyFurniture(s,{op:'place',type:'bed',deck,col:c,row:r,rot});a.ok(res.ok,res.reason);return res.id;};
const member=(s,id,item)=>{K.ensure(s);s.d2.community.members.push({id,bed:item?item+'#0':null,x:0,y:0,z:0,level:0});};
// ---------- 1) Jirka ----------
test('Jirka už nepřičítá virtuální klády ráno (skutečnou práci dělá member-work.js); popis schopnosti to říká poctivě',()=>{
 const s=mk();member(s,'jirka');const m1=K.morning(s);a.equal(s.inv.klady,0);a.ok(!m1.some(t=>/Jirka/.test(t)),m1.join('|'));
 a.deepEqual(K.morning(s),[]);const j=JSON.parse(JSON.stringify(s));K.migrate(j);a.deepEqual(K.morning(j),[]);a.equal(j.inv.klady,0);
 a.match(K.byId('jirka').skills[0].text,/chodí k padlým kmenům|nosí klády/);a.doesNotMatch(K.byId('jirka').skills[0].text,/Každé ráno přinese/);
});
test('Přechod noc→den v kampani už Jirkovi nepřidá ranní klády (součet klád beze změny)',()=>{
 const s=mk({},{});member(s,'jirka');s.stage2='d6rest';s.d2.rest=99;s.d2.clock=0;const k0=s.inv.klady;for(let i=0;i<40;i++)C.tick(s,.5,true);a.equal(s.day,7);a.equal(s.inv.klady-k0,0);
});
// ---------- 2) Martina plošina ----------
const OLD_MARTA=[-5.83,-3.88,-3.45,-1.75];
test('Martina plošina je citelně větší (≥ 1,6× plocha), roste na západ a sever, žebříky a průchod zůstávají na stejném místě',()=>{
 const [l,b,r,f]=B.decks.marta.rect,area=(r-l)*(f-b),old=(OLD_MARTA[2]-OLD_MARTA[0])*(OLD_MARTA[3]-OLD_MARTA[1]);
 a.ok(area>=old*1.6,area.toFixed(2)+' vs '+old.toFixed(2));a.equal(r,OLD_MARTA[2]);a.equal(f,OLD_MARTA[3]);
 for(const id of ['ladder','toPlayer','path'])a.ok(B.decks.marta.pinned.find(p=>p.id===id));
 a.equal(((OLD_MARTA[0]-l)/B.cellSize)%1,0,'posun je celý počet buněk');a.equal(((OLD_MARTA[1]-b)/B.cellSize)%1,0);
});
test('Palanda se na Martinu plošinu vejde a nezasáhne žebříky ani průchod',()=>{
 const s=mk();const v=scan((give(s,'bed'),s),'bed','marta');a.ok(v.length>0,'palanda na Martině plošině');
 const id=bedOn(s,'marta'),it=s.d2.furnishing.items.find(i=>i.id===id),rects=C.rectsOf(it);
 for(const p of B.decks.marta.pinned.filter(p=>/^(ladder|to[A-Z]|path)/.test(p.id)))a.ok(!rects.some(q=>q[0]<p.at[0]+p.size[0]/2&&q[2]>p.at[0]-p.size[0]/2&&q[1]<p.at[1]+p.size[1]/2&&q[3]>p.at[1]-p.size[1]/2),p.id);
});
test('Migrace starého savu: nábytek na Martině plošině zůstane ve světě na stejném místě (col,row se posunou), jen jednou',()=>{
 const s=mk();delete s.d2.layout;const dl=Math.round((OLD_MARTA[0]-B.decks.marta.rect[0])/.5),db=Math.round((OLD_MARTA[1]-B.decks.marta.rect[1])/.5);
 s.d2.furnishing.items=[{id:'f1',type:'chair',deck:'marta',col:3,row:1,rot:0},{id:'f2',type:'chair',deck:'west',col:3,row:2,rot:0}];
 const wx=OLD_MARTA[0]+3*.5,wz=OLD_MARTA[1]+1*.5;C.migrate(s);
 const f1=s.d2.furnishing.items[0];a.deepEqual([f1.col,f1.row],[3+dl,1+db]);a.equal(B.decks.marta.rect[0]+f1.col*.5,wx);a.equal(B.decks.marta.rect[1]+f1.row*.5,wz);
 a.deepEqual([s.d2.furnishing.items[1].col,s.d2.furnishing.items[1].row],[3,2],'jiné plošiny beze změny');
 C.migrate(s);a.deepEqual([f1.col,f1.row],[3+dl,1+db],'druhá migrace nic neposune');
 a.equal(C.fresh().layout,2,'nová hra rovnou v novém rozvržení');
});
// ---------- 3) střechy pro členy ----------
const housed=(inv={},extra={})=>{const s=mk(extra,inv);const w=bedOn(s,'west'),f=bedOn(s,'far');member(s,'jirka',w);member(s,'vera',f);member(s,'bohous',f.replace(/$/,''));s.d2.community.members[2].bed=f+'#1';return s;};
test('Střecha boční plošiny stojí 2 klády + 2 prkna + 1 plachtu; plachty mají konečný zdroj (kůlna dá 2, staré save s prohledanou kůlnou je dostanou jednou)',()=>{
 a.deepEqual(C.roofStatus(mk(),'west').cost,{klady:2,prkna:2,plachty:1});a.deepEqual(C.roofStatus(mk(),'workshop').cost,{klady:2});
 const s=mk({shed:false});s.day=5;C.use(s,'shed');a.equal(s.inv.plachty,2);
 const o=mk({shed:true});delete o.inv.plachty;C.migrate(o);a.equal(o.inv.plachty,2);C.migrate(o);a.equal(o.inv.plachty,2,'jen jednou');
 const n=mk({shed:true,shedCanvas:true});n.inv.plachty=0;C.migrate(n);a.equal(n.inv.plachty,0);
});
test('Plán střech: jen obytné plošiny členů (nikdy pěstební), pořadí podle počtu spáčů, chybějící zdroje srozumitelně',()=>{
 const s=housed({klady:0,prkna:0,plachty:0});const p=C.roofPlan(s);
 a.deepEqual(p.map(x=>x.deck),['far','west']);a.ok(p.every(x=>x.deck!=='garden'));
 a.match(p[0].missing.join(' '),/placht/);a.match(p[0].missing.join(' '),/klád/);a.equal(C.martaProject(s),null);
});
test('Marta zastřeší sama, když jsou volné zdroje nad rezervou: skutečně spotřebuje, nestaví dvakrát, po dokončení jde na další',()=>{
 const s=housed({klady:7,prkna:10,plachty:2});const k=C.martaProject(s);a.equal(k,'roofDeck:far');a.ok(C.beginMarta(s,k));
 for(let i=0;i<20&&s.d2.job;i++)C.tick(s,.5,true);a.equal(s.d2.roofs.far,true);a.deepEqual([s.inv.klady,s.inv.prkna,s.inv.plachty],[5,8,1]);
 a.equal(C.martaProject(s),'roofDeck:west');C.beginMarta(s,'roofDeck:west');for(let i=0;i<20&&s.d2.job;i++)C.tick(s,.5,true);
 a.deepEqual([s.inv.klady,s.inv.prkna,s.inv.plachty],[3,6,0]);a.equal(C.martaProject(s)?.startsWith('roofDeck:'),false,'všechny hotové → žádná další střecha');
});
test('Rezervy: Marta nevezme poslední kládu na oheň ani 4 prkna rezervy; s přesně hraničními zdroji ano, o jedno méně ne',()=>{
 const ok=housed({klady:3,prkna:6,plachty:1});a.equal(C.martaProject(ok),'roofDeck:far');
 for(const inv of [{klady:2,prkna:6,plachty:1},{klady:3,prkna:5,plachty:1},{klady:3,prkna:6,plachty:0}])a.ok(!String(C.martaProject(housed(inv))).startsWith('roofDeck:'),JSON.stringify(inv)+' → '+C.martaProject(housed(inv)));
});
test('Priorita zakázek: dokud hráč zadal zakázku, střecha počká a nespotřebuje její materiál',()=>{
 const s=housed({klady:9,prkna:20,plachty:2});a.ok(C.assign(s,'make:table'));const k=C.martaProject(s);a.equal(k,'make:table');
 s.d2.queue=['make:bed'];s.inv.prkna=4;a.equal(C.martaProject(s),null,'zakázka čeká na prkna → Marta nebere materiál na střechu');
});
test('Když hráč mezitím zdroje utratí, rozestavěná střecha se dokončit nesmí (žádný záporný stav) a nezůstane rozpracovaná',()=>{
 const s=housed({klady:3,prkna:6,plachty:1});C.beginMarta(s,C.martaProject(s));s.inv.plachty=0;for(let i=0;i<20&&s.d2.job;i++)C.tick(s,.5,true);
 a.equal(s.d2.roofs.far,undefined);a.ok(s.inv.klady>=0&&s.inv.prkna>=0&&s.inv.plachty>=0);a.equal(s.d2.job,null);
});
test('Rozestavěná střecha při změně zásob nespotřebuje chráněnou rezervu',()=>{
 const s=housed({klady:3,prkna:6,plachty:1});C.beginMarta(s,C.martaProject(s));s.inv.klady=2;
 for(let i=0;i<20&&s.d2.job;i++)C.tick(s,.5,true);
 a.equal(s.d2.roofs.far,undefined);a.deepEqual([s.inv.klady,s.inv.prkna,s.inv.plachty],[2,6,1]);
});
test('Uložení uprostřed stavby: po načtení (migrate) se práce neztratí ani nezdvojí',()=>{
 const s=housed({klady:7,prkna:10,plachty:2});C.beginMarta(s,C.martaProject(s));C.tick(s,.5,true);const j=JSON.parse(JSON.stringify(s));C.migrate(j);K.migrate(j);
 for(let i=0;i<20&&j.d2.job;i++)C.tick(j,.5,true);a.equal(j.d2.roofs.far,true);a.deepEqual([j.inv.klady,j.inv.prkna,j.inv.plachty],[5,8,1]);
});
test('Bez členů nebo s lůžky jen na hlavní plošině Marta sama střechy nestaví; opportunities ukáže postup',()=>{
 const s=mk({},{klady:9,prkna:20,plachty:2});a.equal(C.roofPlan(s).length,0);a.ok(!String(C.martaProject(s)).startsWith('roofDeck:'));
 const h=housed({klady:0,prkna:0,plachty:0});const o=C.opportunities(h).find(x=>x.id==='roofs');a.ok(o,'řádek v menu');a.match(o.detail,/Daleký smrk/);a.match(o.detail,/chybí/i);
});
test('Palanda v rohu, kde by stál sloupek střechy: plán to řekne a Marta tam nestaví (žádné rozbití nábytku)',()=>{
 const s=mk({},{klady:9,prkna:20,plachty:2});const w=bedOn(s,'west',true);member(s,'jirka',w);const p=C.roofPlan(s)[0];
 if(p.blocked){a.match(p.blocked,/Sloupek/);a.equal(p.ready,false);a.equal(C.martaProject(s)?.startsWith('roofDeck:')||false,false);}
 else a.ok(p.ready,'rohové místo palandy sloupek neblokuje – pak smí stavět');
});
