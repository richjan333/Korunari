// Pěstební plošina skutečně oddálená od dílny: geometrie, navigace mezi patry a migrace starých uložených pozic.
// MIN_GAP je zvolený akceptační parametr (rozhodnutí o rozestupu), ne naměřená hodnota.
const {test}=require('node:test');const a=require('node:assert/strict');const B=require('./base-layout.js'),C=require('./campaign.js');
const MIN_GAP=3;
const OLD={rect:[-.2,-6.45,2.8,-4.45],ladder1:[.15,3.2,-4.55],planterSite:[2.3,3.2,-5.2],tree:[.84,-5.36]};
const G=()=>B.decks.garden,W=()=>B.decks.workshop;
const gap=(p,q)=>Math.hypot(Math.max(0,q[0]-p[2],p[0]-q[2]),Math.max(0,q[1]-p[3],p[1]-q[3]));
const inRect=(r,x,z,m=0)=>x>=r[0]+m&&x<=r[2]-m&&z>=r[1]+m&&z<=r[3]-m;
const close=(p,q,e=1e-6)=>p.every((v,i)=>Math.abs(v-q[i])<e);

test('Pěstební plošina je od dílny dál než MIN_GAP a lávka je delší než mezera',()=>{
 a.ok(gap(W().rect,G().rect)>=MIN_GAP,`mezera ${gap(W().rect,G().rect).toFixed(2)} m < ${MIN_GAP} m`);
 const [s,e]=G().ladder;a.ok(Math.hypot(e[0]-s[0],e[2]-s[2])>=MIN_GAP,'lávka');
 a.ok(!close(G().tree,OLD.tree,.05),'plošina stojí na jiném (vzdálenějším) smrku');
});
test('Geometrie všech plošin: kmen, rezervy a místa uvnitř, spoje začínají u rodiče a končí na plošině',()=>{
 for(const d of B.list){a.ok(inRect(d.rect,...d.tree)||d.id==='marta',d.id+' kmen');
  for(const p of d.pinned||[])a.ok(inRect(d.rect,...p.at),`${d.id}.${p.id}`);
  a.equal(B.levelOf(d.ladder[1]),d.level,d.id+' konec spoje');
  a.equal(B.levelOf(d.ladder[0]),d.parent===0?0:d.parent,d.id+' začátek spoje');}
 a.equal(B.levelOf(G().planterSite),6);a.equal(B.levelOf(G().planter),6);
 a.ok(inRect(G().rect,G().planterSite[0],G().planterSite[2],.08),'místo u záhonu je pochozí');
 a.deepEqual(C.sites.bridgeEast,G().ladder[0]);a.deepEqual(C.sites.garden,G().planterSite);
});
test('Žádný bod žádné plošiny nepatří dvěma patrům (levelOf je jednoznačný)',()=>{
 for(const d of B.list){const [l,b,r,f]=d.rect;
  for(let x=l-.29;x<=r+.29;x+=.1)for(let z=b-.29;z<=f+.29;z+=.1){
   const hits=B.list.filter(o=>Math.abs(d.y-o.y)<.35&&x>o.rect[0]-.3&&x<o.rect[2]+.3&&z>o.rect[1]-.3&&z<o.rect[3]+.3).map(o=>o.id);
   a.deepEqual(hits,[d.id],`${d.id} bod ${x.toFixed(2)},${z.toFixed(2)}`);}}
});
test('Navigace: cesta z dílny i ze země na pěstební plošinu vede přes lávku',()=>{
 a.deepEqual(B.path(1,6),[1,6]);a.deepEqual(B.nextLink(1,6),{deck:G(),down:false});a.deepEqual(B.nextLink(6,1),{deck:G(),down:true});
 a.deepEqual(B.path(0,6),[0,1,6]);a.deepEqual(B.path(4,6),[4,2,1,6]);
});
test('Migrace: hráč a Marta na staré pěstební plošině skončí na nové, se zachovaným místem na plošině',()=>{
 a.equal(typeof B.migrateSave,'function','BaseLayout.migrateSave chybí');
 const st={level:6,x:1.2,y:3.2,z:-4.85,d2:{marta:{level:6,x:OLD.planterSite[0],y:3.2,z:OLD.planterSite[2]},job:{key:'garden',site:OLD.planterSite.slice()}}};
 B.migrateSave(st);
 a.equal(B.levelOf([st.x,st.y,st.z]),6,'hráč je na plošině');a.ok(inRect(G().rect,st.x,st.z,.08),'hráč uvnitř pochozí plochy');
 const dx=G().tree[0]-OLD.tree[0],dz=G().tree[1]-OLD.tree[1];a.ok(close([st.x,st.z],[1.2+dx,-4.85+dz],1e-9),'posun o stejný vektor jako plošina');
 const m=st.d2.marta;a.ok(close([m.x,m.y,m.z],G().planterSite,1e-9),'Marta u záhonu');a.ok(close(st.d2.job.site,G().planterSite,1e-9),'místo zakázky');
 const again=JSON.stringify(st);B.migrateSave(st);a.equal(JSON.stringify(st),again,'migrace je idempotentní');
});
test('Migrace: rozjetý přechod Marty po staré lávce míří na nový konec, ostatní patra beze změny',()=>{
 const m={level:1,x:-.4,y:3.0,z:-3.5,link:{a:[-.5,2.96,-3.08],b:OLD.ladder1.slice(),t:.4,level:6}};
 const back={level:6,x:.1,y:3.2,z:-4.5,link:{a:OLD.ladder1.slice(),b:[-.5,2.96,-3.08],t:.2,level:1}};
 const st={level:1,x:-1.42,y:2.96,z:-2.14,d2:{marta:m}};B.migrateSave(st);
 a.deepEqual(m.link.b,G().ladder[1]);a.deepEqual(m.link.a,[-.5,2.96,-3.08]);a.deepEqual([st.x,st.y,st.z,st.level],[-1.42,2.96,-2.14,1]);
 const st2={level:0,x:2,y:0,z:6,d2:{marta:back}};B.migrateSave(st2);a.deepEqual(back.link.a,G().ladder[1]);a.deepEqual(back.link.b,[-.5,2.96,-3.08]);
 for(const p of [[-4.45,4.55,-2.15],[-3.14,6.35,-3.56],[-5.4,3.05,2.2],[-9,3.3,2]]){const s={level:B.levelOf(p),x:p[0],y:p[1],z:p[2],d2:{marta:{level:0,x:7.5,y:0,z:7.5}}};B.migrateSave(s);a.deepEqual([s.x,s.y,s.z],p);}
});
test('Migrace: hráč na patře 6 mimo starou i novou plošinu (poškozená pozice) se postaví na konec lávky',()=>{
 const st={level:6,x:40,y:3.2,z:40,d2:null};B.migrateSave(st);a.deepEqual([st.x,st.y,st.z],G().ladder[1]);
 const st2={level:6,x:1,y:3.2,z:-5,d2:{marta:{level:6,x:-20,y:3.2,z:9}}};B.migrateSave(st2);a.deepEqual([st2.d2.marta.x,st2.d2.marta.y,st2.d2.marta.z],G().ladder[1]);
});
test('Nábytek na pěstební plošině zůstane po přesunu uvnitř (ukládá se relativně k mřížce)',()=>{
 const d2={...C.fresh(),marta:{here:false,level:0},bridgeEast:true,gardenDeck:true};d2.furnishing.stock.torch=1;
 const s={day:4,stage2:'d4day',inv:{klady:0,prkna:0,konzervy:0,brambory:0},d2};
 const cols=Math.floor((G().rect[2]-G().rect[0])/B.cellSize);let ok=null;
 for(let c=0;c<cols&&!ok;c++)for(let r=0;r<4&&!ok;r++){const res=C.applyFurniture(s,{op:'place',type:'torch',deck:'garden',col:c,row:r,rot:0});if(res.ok)ok=res;}
 a.ok(ok,'louč jde položit');const v=C.furnitureView(s,'garden')[0];a.ok(inRect(G().rect,v.x,v.z),'louč na nové plošině');a.equal(B.levelOf(v.site),6);
});
