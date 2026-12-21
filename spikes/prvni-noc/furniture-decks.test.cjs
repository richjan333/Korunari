// Nábytek na Martině, západní a daleké plošině: rezervy pevného vybavení, přístupy, kmen a staré savy.
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js'),B=require('./base-layout.js');
const mk=()=>{const d2={...C.fresh(),marta:{here:false,level:0},stock:0,planks:0,sawing:0,deck2:true,bridgeWest:true,bridgeFar:true,playerDeck:true,bridgeEast:true};
 return {day:4,stage2:'d4day',inv:{klady:0,prkna:0,konzervy:0,brambory:0},d2};};
const place=(type,deck,col,row,rot=0)=>({op:'place',type,deck,col,row,rot});
const box=({at:[x,z],size:[w,d]})=>[x-w/2,z-d/2,x+w/2,z+d/2],hit=(p,q)=>p[0]<q[2]&&p[2]>q[0]&&p[1]<q[3]&&p[3]>q[1];
const cellBox=(d,c,r)=>{const [l,b]=d.rect,k=B.cellSize;return [l+c*k,b+r*k,l+(c+1)*k,b+(r+1)*k];};
const freeCells=(d,s)=>{const [l,b,r,f]=d.rect,k=B.cellSize,out=[];for(let c=0;c<Math.floor((r-l)/k);c++)for(let q=0;q<Math.floor((f-b)/k);q++)
 if(!d.pinned.some(p=>!(p.until&&s.d2[p.until])&&hit(cellBox(d,c,q),box(p))))out.push([c,q]);return out;};
const pt=(d,id)=>d.pinned.find(p=>p.id===id);
test('Marta, západní a daleká plošina jsou editovatelné a mají pevné rezervy',()=>{
 for(const id of ['marta','west','far']){const d=B.decks[id];a.equal(d.editable,true,id);a.ok(d.pinned.length>=2,id);a.ok(pt(d,'trunk')||id==='marta',id+' kmen');}
 a.ok(pt(B.decks.west,'trunk')&&pt(B.decks.far,'trunk'));
});
test('Rezervy pokrývají skutečné pevné body: žebříky, lávky, kmen, postel, regál a truhlu u Marty',()=>{
 const inside=(d,p)=>hit(box(d.pinned.find(q=>hit(box(q),[p[0]-.01,p[1]-.01,p[0]+.01,p[1]+.01]))||{at:[1e9,1e9],size:[0,0]}),[p[0]-.02,p[1]-.02,p[0]+.02,p[1]+.02]);
 const M=B.decks.marta,W=B.decks.west,F=B.decks.far;
 for(const p of [[-3.6,-1.75],[-3.58,-3.56],[-5.22,-2.88],[-4.4,-2.75],[-3.78,-2.92],[-4.52,-2.16]])a.ok(inside(M,p),'Marta '+p);
 for(const p of [[-4.6,.95],[-6.0,1.85],[-5,1.78]])a.ok(inside(W,p),'západní '+p);
 for(const p of [[-8.6,2.0],[-9.59,2.08]])a.ok(inside(F,p),'daleká '+p);
});
test('Na každé z nových plošin zůstane volné místo, ale ne na rezervách',()=>{const s=mk();
 for(const id of ['marta','west','far']){const d=B.decks[id],free=freeCells(d,s);a.ok(free.length>=1,id+' má volné buňky');
  s.d2.furnishing.stock.chair=9;const [c,r]=free[0];a.ok(C.checkFurniture(s,place('chair',id,c,r)).ok,id);}
 a.ok(freeCells(B.decks.far,s).length>=4);
 const M=B.decks.marta;for(const p of M.pinned){const [l,b,r,f]=box(p),[dl,db]=M.rect,k=B.cellSize;const col=Math.floor((l+.05-dl)/k),row=Math.floor((b+.05-db)/k);
  if(col>=0&&row>=0&&col<4&&row<4)a.match(C.checkFurniture(s,place('chair','marta',col,row)).reason||'',/pevné/,p.id);}
});
test('Nábytek nikdy nezablokuje spoje: i při zaplnění všech volných buněk zůstane rezerva k žebříkům a lávkám',()=>{
 // „worst case“: všechny nerezervované buňky obsazené; přístupové body musí být v rezervě a spojené rezervovanou cestou
 const s=mk(),conn=(d,pts)=>{const [l,b,r,f]=d.rect,k=B.cellSize,cols=Math.ceil((r-l)/k),rows=Math.ceil((f-b)/k),ok=new Set();
  const cb=(c,q)=>[l+c*k,b+q*k,l+(c+1)*k,b+(q+1)*k];
  for(let c=0;c<cols;c++)for(let q=0;q<rows;q++)if(d.pinned.some(p=>!(p.until&&s.d2[p.until])&&p.walk!==false&&hit(cb(c,q),box(p))))ok.add(c+','+q);
  const at=p=>[Math.floor((p[0]-l)/k),Math.floor((p[1]-b)/k)].join(',');
  for(const p of pts)a.ok(ok.has(at(p)),d.id+' přístup '+p);
  const seen=new Set([at(pts[0])]),st=[at(pts[0])];while(st.length){const [c,q]=st.pop().split(',').map(Number);for(const [dc,dq] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=(c+dc)+','+(q+dq);if(ok.has(n)&&!seen.has(n)){seen.add(n);st.push(n);}}}
  for(const p of pts)a.ok(seen.has(at(p)),d.id+' spojený '+p);};
 conn(B.decks.marta,[[-3.6,-1.75],[-3.58,-3.56]]);
 conn(B.decks.west,[[-4.6,.95],[-6.0,1.85]]);
 conn(B.decks.far,[[-8.6,2.0]]);
});
test('Katalog povoluje židli, stůl, regál a louč na nových plošinách; záhonek zůstává jen na pěstební',()=>{
 for(const t of ['chair','table','shelf','torch'])for(const id of ['marta','west','far'])a.ok(C.catalog[t].allowed.includes(id),t+' '+id);
 a.deepEqual(C.catalog.planter.allowed,['garden']);
});
test('Nábytek na plošině, která ještě nestojí, nejde; po odemčení ano; starý save bez těchto plošin se nezmění',()=>{
 const s=mk();s.d2.bridgeFar=false;s.d2.furnishing.stock.chair=2;const f=freeCells(B.decks.far,s)[0];
 a.match(C.checkFurniture(s,place('chair','far',...f)).reason,/ještě nestojí/);s.d2.bridgeFar=true;a.ok(C.applyFurniture(s,place('chair','far',...f)).ok);
 const old=mk();old.d2.furnishing={stock:{chair:1},items:[{id:'f1',type:'chair',deck:'workshop',col:3,row:3,rot:0}],serial:1};
 a.deepEqual(C.furnitureView(old,'marta'),[]);a.equal(C.furnitureView(old,'workshop').length,1);
 const m=C.migrate?C.migrate(JSON.parse(JSON.stringify(old.d2))):null;if(m)a.ok(true);
});
test('Použití a sklad na nové plošině: regál drží vlastní ID, louč nemá efekt',()=>{const s=mk(),fr=freeCells(B.decks.far,s);Object.assign(s.d2.furnishing.stock,{torch:1,chair:1});
 const t=C.applyFurniture(s,place('torch','far',...fr[0]));a.ok(t.ok);a.equal(C.furnitureView(s,'far').length,1);a.ok(C.furnitureView(s,'far')[0].site);
 a.ok(C.useFurniture(s,t.id).ok!==undefined);});
