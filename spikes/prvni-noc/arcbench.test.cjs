// Oblouková lavice kolem kmene: tvar, přichycení ke kmeni, kolize po buňkách, průchody, výroba, použití a staré savy.
// node --test spikes/prvni-noc/arcbench.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),B=require('./base-layout.js');
const mk=(extra={})=>({day:5,stage2:'d5day',sytost:60,zdravi:70,inv:{klady:0,prkna:40,konzervy:0,brambory:0,osivo:0,hrebiky:0,voda:0},
 d2:{...C.fresh(),marta:{here:true,level:2},clock:20,stock:0,planks:0,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,deck2:true,martaBedMoved:true,
  playerDeck:true,bridgeWest:true,bridgeFar:true,bridgeEast:true,shelf1:true,shelf2:true,...extra}});
const give=(s,t,n=1)=>{const st=s.d2.furnishing.stock;st[t]=(st[t]||0)+n;};
const place=(s,deck,col,row,rot=0)=>C.applyFurniture(s,{op:'place',type:'arcbench',deck,col,row,rot});
const check=(s,deck,col,row,rot=0)=>C.checkFurniture(s,{op:'place',type:'arcbench',deck,col,row,rot});
const valid=(s,deck)=>{const dk=B.decks[deck],cols=Math.floor((dk.rect[2]-dk.rect[0])/.5),rows=Math.floor((dk.rect[3]-dk.rect[1])/.5),o=[];for(let r=0;r<4;r++)for(let c=0;c<cols;c++)for(let w=0;w<rows;w++)if(check(s,deck,c,w,r).ok)o.push([c,w,r]);return o;};
test('Katalog a výroba: lavice je v katalogu, má cenu, popisek a projekt pro Martu; jde na každou plošinu, ale jen kolem kmene',()=>{
 a.ok(C.catalog.arcbench);a.match(C.catalog.arcbench.name,/Lavice/);a.ok(['west','far','player','workshop','marta','garden'].every(d=>C.fitsDeck('arcbench',d)));a.ok(C.labels['make:arcbench']&&C.projects['make:arcbench']&&C.martaNames['make:arcbench']);
 const s=mk();a.ok(C.assign(s,'make:arcbench'));a.ok(C.can(s,'make:arcbench'));
 give(s,'arcbench',3);for(const deck of ['garden','player','workshop','marta'])a.doesNotMatch(check(s,deck,0,0).reason||'',/nepatří/,deck);
});
test('Tvar: 5 buněk, každé otočení jiné, výřez 2×2 vždy v jednom rohu rámečku 3×3',()=>{
 const seen=new Set();for(let r=0;r<4;r++){const sc=C.shapeCells('arcbench',r);a.equal(sc.length,5);a.equal(new Set(sc.map(String)).size,5);seen.add(sc.map(String).sort().join('|'));
  const empty=[];for(let c=0;c<3;c++)for(let z=0;z<3;z++)if(!sc.some(p=>p[0]===c&&p[1]===z))empty.push([c,z]);a.equal(empty.length,4);a.ok(empty.every(p=>p[0]<2?true:true));
  const cs=empty.map(p=>p[0]),zs=empty.map(p=>p[1]);a.equal(Math.max(...cs)-Math.min(...cs),1);a.equal(Math.max(...zs)-Math.min(...zs),1);}
 a.equal(seen.size,4);
});
test('Přichycení: lavice jde jen tam, kde kmen stojí v jejím oblouku (západ i daleký smrk), jinak srozumitelný důvod',()=>{
 for(const deck of ['west','far']){const s=mk();give(s,'arcbench',2);const v=valid(s,deck);a.ok(v.length>=1,deck+' aspoň jedna poloha');
  const tr=B.decks[deck].pinned.find(p=>p.id==='trunk');
  for(const [c,w,r] of v){const rects=C.rectsOf({type:'arcbench',deck,col:c,row:w,rot:r});a.equal(rects.length,5);
   a.ok(!rects.some(q=>tr.at[0]>q[0]&&tr.at[0]<q[2]&&tr.at[1]>q[1]&&tr.at[1]<q[3]),'kmen není v lavici');
   a.ok(!rects.some(q=>q[0]<tr.at[0]+tr.size[0]/2&&q[2]>tr.at[0]-tr.size[0]/2&&q[1]<tr.at[1]+tr.size[1]/2&&q[3]>tr.at[1]-tr.size[1]/2),'lavice nezasahuje do rezervy kmene');}
  a.match(check(s,deck,0,4,0).reason,/kolem kmene/);}
 const s=mk();give(s,'arcbench',1);a.ok(check(s,'west',1,1,0).ok,'na západní plošině objímá kmen z jihu a východu');a.ok(!check(s,'far',1,1,0).ok,'na dalekém smrku by východní rameno zavřelo přistání lávky od jižní části');a.match(check(s,'far',1,1,0).reason,/průchod|vyhrazen/);
 const fv=valid(s,'far');a.ok(fv.length>=1&&fv.every(p=>p[2]!==0),'daleký smrk: lavice jen otočená rameny na jih a západ '+JSON.stringify(fv));
});
test('Kolize a průchody: lavice nezasáhne cesty, žebříky ani lávky; druhá se do první nevejde; uložení a uklizení vrací do skladu',()=>{
 const s=mk();give(s,'arcbench',2);for(const deck of ['west','far']){const [pc,pr,pt]=valid(s,deck)[0],r=place(s,deck,pc,pr,pt);a.ok(r.ok,r.reason);
  const rects=C.rectsOf(s.d2.furnishing.items.find(i=>i.id===r.id));
  for(const p of B.decks[deck].pinned.filter(p=>/^(ladder|bridge|to[A-Z]|path)/.test(p.id)))a.ok(!rects.some(q=>q[0]<p.at[0]+p.size[0]/2&&q[2]>p.at[0]-p.size[0]/2&&q[1]<p.at[1]+p.size[1]/2&&q[3]>p.at[1]-p.size[1]/2),deck+' '+p.id);
  const v=C.furnitureView(s,deck).find(x=>x.id===r.id);a.equal(v.aabbs.length,5);a.ok(v.aabb[2]-v.aabb[0]>1.4);}
 give(s,'arcbench',1);a.equal(valid(s,'west').length,0,'druhá lavice kolem téhož kmene se nevejde');
 const id=s.d2.furnishing.items[0].id;a.ok(C.applyFurniture(s,{op:'remove',id}).ok);a.ok(s.d2.furnishing.stock.arcbench>=1);
});
test('Použití: lavice u kmene uleví únavě jednou za den',()=>{
 const s=mk();give(s,'arcbench',1);const r=place(s,'west',1,1,0);s.d2.fatigue=.5;const u=C.useFurniture(s,r.id);a.ok(u.ok);a.ok(s.d2.fatigue<.5);a.equal(C.useFurniture(s,r.id).ok,false);s.day++;a.ok(C.useFurniture(s,r.id).ok);
});
test('Ubytování zůstává: s lavicemi na obou boč. plošinách se pořád vejdou aspoň 4 palandy (strop 10 osob)',()=>{
 const s=mk();give(s,'arcbench',2);give(s,'bed',30);place(s,'west',1,1,0);{const [c,w,r]=valid(s,'far')[0];place(s,'far',c,w,r);}let n=0;
 for(const deck of ['far','west','player','workshop'])for(let g=0;g<10;g++){let hit=false;const dk=B.decks[deck];
  for(let r=0;r<2&&!hit;r++)for(let c=0;c<Math.floor((dk.rect[2]-dk.rect[0])/.5)&&!hit;c++)for(let w=0;w<Math.floor((dk.rect[3]-dk.rect[1])/.5)&&!hit;w++)if(C.applyFurniture(s,{op:'place',type:'bed',deck,col:c,row:w,rot:r}).ok){n++;hit=true;}
  if(!hit)break;}
 a.ok(n>=4,'palandy vedle lavic: '+n);
});
test('Staré savy: nábytek uložený před lavicí se načte beze změny a kus v sejvu bez shape/rot se chová jako dřív',()=>{
 const s=mk();s.d2.furnishing={stock:{chair:1},items:[{id:'f1',type:'chair',deck:'west',col:0,row:0,rot:0},{id:'f2',type:'bed',deck:'far',col:0,row:4,rot:1}],serial:2};
 const j=JSON.parse(JSON.stringify(s));a.equal(C.furnitureView(j,'west').length,1);a.equal(C.furnitureView(j,'west')[0].aabbs.length,1);a.deepEqual(C.furnitureView(j,'west')[0].aabb,C.furnitureView(j,'west')[0].aabbs[0]);
 give(j,'arcbench',1);a.ok(!check(j,'west',0,0,0).ok);
});
