/* Korunáři – návrhář plošin (etapa E5 z NAVRH_PATRA_SVETLA_STAVENI.md, kap. 4).
   Čistá logika bez Three.js, hra ho používá jako window.KB, v Node přes require (testy).
   Díly (S.pcs):
     {i, t:'beam', lv, x0,z0,x1,z1}  trám vodorovně pod podlahou patra lv, od kotvy ke kotvě
     {i, t:'post', lv, x, z}          sloup ze země, nahoře kotva pro trámy patra lv
   Podlaha: množina buněk 1×1 m po patrech (v savu jako bitmapa S.floor).
   Pravidla (kap. 4.2–4.3):
   - kotvy trámu: kmen obřího smrku (do 1.2 m od středu), sloup (do 0.4 m), bod jiného trámu (do 0.3 m),
   - délka 1–8 m, nejvýš 4 trámy na strom a patro, cena 1 kláda za každé (začaté) 2 m,
   - trám je ukotvený, když oba konce vedou ke stromu/sloupu nejvýš přes 3 trámy (včetně sebe),
   - buňka podlahy je podepřená, když je její střed do 1 m od ukotveného trámu (nebo je na podlaze
     příběhové plošiny), nebo přes položené buňky nejvýš 2 buňky od takové buňky (konzola).
   Zdi (E9): {i, t:'wall', k:'w'|'win'|'door', lv, x, z, d} = jeden metr na hraně mřížky z rohu (x,z)
   ve směru d (0 = +x, 1 = +z). V patře 1–2 musí mít aspoň z jedné strany podlahu, jinak spadne. */
(function(root){
'use strict';
const BEAM_MAX=8,BEAM_MIN=1,TREE_R=1.2,POST_R=.4,JOIN_R=.3,TREE_MAX=4,CHAIN=3,SUP_R=1,CANT=2;
const COST={beam:len=>({log:Math.max(1,Math.ceil(len/2))}),post:()=>({log:3}),floor:()=>({plank:1}),
 // díly kdekoliv (E6, kap. 4.4)
 ladder:()=>({plank:3}),stairs:()=>({plank:6}),zip:()=>({wire:4,iron:2,plank:2}),table:()=>({plank:3}),chest:()=>({plank:4}),
 lantern:()=>({scrap:1,wire:1}),torch:()=>({log:1}),bulb:()=>({part:1,wire:2}),
 // podzemí (E7): šachta 2×2 o patro níž
 shaft:()=>({plank:6,log:4}),
 // točité schodiště 2×2 (vede o patro výš, nahoře kotva pro trámy a podpora podlahy)
 spiral:()=>({plank:8,log:2})};
const DIRS=[[1,0],[0,1],[-1,0],[0,-1]];
// zdi (E9): cena podle druhu, okno potřebuje šrot na sklo, dveře železné panty
const WALL={w:{plank:2},win:{plank:2,scrap:1},door:{plank:3,iron:1}},WALL_MAX=8,WALL_H=2.4;
COST.wall=k=>Object.assign({},WALL[k]||WALL.w);
// elektřina (E10): svítidlo na zeď {i,t:'wlamp',lv,x,z,d,s,u} visí na metru zdi (x,z,d), na straně s (0/1), ve výšce
// 1.9 m, posunuté o u (0.25/0.5/0.75) po délce zdi; drát {i,t:'wire',lv,pts} počítá cenu power.js
COST.wlamp=()=>({part:1,wire:1});
const wk=(lv,x,z,d)=>lv+':'+x+','+z+':'+d;
// buňky po obou stranách metru zdi
const wallCells=w=>w.d?[[w.x-1,w.z],[w.x,w.z]]:[[w.x,w.z-1],[w.x,w.z]];
// úsek zdi z rohu do rohu (vodorovně nebo svisle na mřížce) → metry [{x,z,d}…] nebo řetězec s důvodem
function wallSegs(x0,z0,x1,z1){x0=Math.round(x0);z0=Math.round(z0);x1=Math.round(x1);z1=Math.round(z1);
 if(x0!==x1&&z0!==z1)return 'zeď jde jen rovně podél mřížky';const n=Math.abs(x1-x0)+Math.abs(z1-z0);if(n<1)return 'moc krátká zeď';if(n>WALL_MAX)return 'moc dlouhá zeď (max '+WALL_MAX+' m)';
 const out=[];if(z0===z1)for(let x=Math.min(x0,x1);x<Math.max(x0,x1);x++)out.push({x,z:z0,d:0});else for(let z=Math.min(z0,z1);z<Math.max(z0,z1);z++)out.push({x:x0,z,d:1});return out;}
// vzdálenost bodu od metru zdi (pro výběr při bourání)
const wallDist=(px,pz,w)=>segDist(px,pz,w.x,w.z,w.x+(w.d?0:1),w.z+(w.d?1:0));
// buňky, které díl zabírá: [[cx,cz,lv],…] (trámy a sloupy žádné)
function cells(p){if(p.t==='beam'||p.t==='post'||p.t==='wall'||p.t==='wire'||p.t==='wlamp')return [];const r=p.r|0,d=DIRS[r&3];
 if(p.t==='stairs')return [0,1,2,3,4].map(k=>[p.cx+d[0]*k,p.cz+d[1]*k,p.lv]);
 if(p.t==='table')return [[p.cx,p.cz,p.lv],[p.cx+d[0],p.cz+d[1],p.lv]];
 if(p.t==='zip')return [[p.cx,p.cz,p.lv],[p.cx2,p.cz2,p.lv2]];
 if(p.t==='spiral')return [[p.cx,p.cz,p.lv],[p.cx+1,p.cz,p.lv],[p.cx,p.cz+1,p.lv],[p.cx+1,p.cz+1,p.lv]];
 if(p.t==='shaft')return [[p.cx,p.cz,p.lv],[p.cx+1,p.cz,p.lv],[p.cx,p.cz+1,p.lv],[p.cx+1,p.cz+1,p.lv]];
 return [[p.cx,p.cz,p.lv]];}
const ck=(x,z)=>x+','+z;
function segDist(px,pz,x0,z0,x1,z1){const dx=x1-x0,dz=z1-z0,l2=dx*dx+dz*dz;let t=l2?((px-x0)*dx+(pz-z0)*dz)/l2:0;t=Math.max(0,Math.min(1,t));return Math.hypot(px-x0-dx*t,pz-z0-dz*t);}
const blen=b=>Math.hypot(b.x1-b.x0,b.z1-b.z0);

// svět: trees = [[x,z],…] obří smrky; deck(lv,cx,cz) = je buňka na podlaze příběhové stavby?
function make(trees,deck){
 const W={trees,deck:deck||(()=>false)};
 // kotva v bodě (x,z) na patře lv: {k:'tree',n}|{k:'post',i}|{k:'beam',i}|null
 W.anchorAt=(st,lv,x,z,skip)=>{
  for(let n=0;n<trees.length;n++)if(Math.hypot(trees[n][0]-x,trees[n][1]-z)<=TREE_R)return {k:'tree',n,x:trees[n][0],z:trees[n][1]};
  for(const p of st.pcs)if(p.t==='post'&&p.lv===lv&&p.i!==skip&&Math.hypot(p.x-x,p.z-z)<=POST_R)return {k:'post',i:p.i,x:p.x,z:p.z};
  // sloup točitého schodiště je v patře nad ním kotva jako kmen
  for(const p of st.pcs)if(p.t==='spiral'&&p.lv+1===lv&&p.i!==skip&&Math.hypot(p.cx+1-x,p.cz+1-z)<=TREE_R)return {k:'spiral',i:p.i,x:p.cx+1,z:p.cz+1};
  for(const p of st.pcs)if(p.t==='beam'&&p.lv===lv&&p.i!==skip&&segDist(x,z,p.x0,p.z0,p.x1,p.z1)<=JOIN_R)return {k:'beam',i:p.i,x,z};
  return null;};
 // přichycení bodu na nejbližší kotvu (pro ducha): strom → střed na okraji kmene směrem k bodu, sloup → střed
 W.snap=(st,lv,x,z)=>{const a=W.anchorAt(st,lv,x,z);if(!a)return {x,z,a:null};if(a.k==='tree'||a.k==='post'||a.k==='spiral')return {x:a.x,z:a.z,a};return {x,z,a};};
 const spiralBeams=(st,lv,p)=>st.pcs.filter(b=>b.t==='beam'&&b.lv===lv&&[[b.x0,b.z0],[b.x1,b.z1]].some(e=>Math.hypot(p.cx+1-e[0],p.cz+1-e[1])<=TREE_R)).length;
 const treeBeams=(st,lv,n,skip)=>st.pcs.filter(p=>p.t==='beam'&&p.lv===lv&&p.i!==skip&&[[p.x0,p.z0],[p.x1,p.z1]].some(e=>Math.hypot(trees[n][0]-e[0],trees[n][1]-e[1])<=TREE_R)).length;
 // úroveň ukotvení trámů: 1 = oba konce u stromu/sloupu, 2 = přes jeden další trám…; > CHAIN = neukotvený
 W.levels=st=>{const B=st.pcs.filter(p=>p.t==='beam'&&p.lv>=1),L=new Map(),ends=new Map();
  for(const b of B){const e=[[b.x0,b.z0],[b.x1,b.z1]].map(([x,z])=>{const a=W.anchorAt(st,b.lv,x,z,b.i);
    if(!a)return {root:false,nb:[]};if(a.k!=='beam')return {root:true,nb:[]};
    // konec na jiném trámu: sousedé = všechny trámy, kterých se bod dotýká
    return {root:false,nb:B.filter(o=>o!==b&&o.lv===b.lv&&segDist(x,z,o.x0,o.z0,o.x1,o.z1)<=JOIN_R).map(o=>o.i)};});
   ends.set(b.i,e);L.set(b.i,Infinity);}
  for(let it=0;it<B.length+2;it++){let ch=false;
   for(const b of B){const e=ends.get(b.i);const end=x=>x.root?0:Math.min(Infinity,...x.nb.map(i=>L.get(i)));const v=1+Math.max(end(e[0]),end(e[1]));
    if(v<L.get(b.i)){L.set(b.i,v);ch=true;}}
   if(!ch)break;}
  return L;};
 const okBeams=st=>{const L=W.levels(st),s=new Set();for(const [i,v] of L)if(v<=CHAIN)s.add(i);return s;};
 // podepřené buňky podlahy: mapa klíč → vzdálenost (0 = u trámu / na příběhové plošině, 1–2 = konzola)
 W.support=(st,lv,ok)=>{ok=ok||okBeams(st);const dist=new Map(),fl=st.floor[lv]||new Set(),q=[];
  const base=(cx,cz)=>{if(W.deck(lv,cx,cz))return true;const x=cx+.5,z=cz+.5;
   // kolem sloupu točitého schodiště (podesta nahoře) jsou buňky podepřené
   for(const p of st.pcs)if(p.t==='spiral'&&p.lv+1===lv&&Math.max(Math.abs(x-p.cx-1),Math.abs(z-p.cz-1))<=2)return true;
   for(const p of st.pcs)if(p.t==='beam'&&p.lv===lv&&ok.has(p.i)&&segDist(x,z,p.x0,p.z0,p.x1,p.z1)<=SUP_R)return true;return false;};
  for(const k of fl){const [cx,cz]=k.split(',').map(Number);if(base(cx,cz)){dist.set(k,0);q.push([cx,cz]);}}
  while(q.length){const [cx,cz]=q.shift(),d=dist.get(ck(cx,cz));if(d>=CANT)continue;
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=ck(cx+dx,cz+dz);if(fl.has(k)&&!dist.has(k)){dist.set(k,d+1);q.push([cx+dx,cz+dz]);}}}
  return {dist,base};};
 // šlo by položit podlahu na buňku? (pro zvýraznění a ducha)
 W.canFloor=(st,lv,cx,cz,sup)=>{sup=sup||W.support(st,lv);const fl=st.floor[lv]||new Set();if(fl.has(ck(cx,cz)))return 'tady už podlaha je';
  if(W.deck(lv,cx,cz))return 'tady je plošina';if(sup.base(cx,cz))return null;
  let best=99;for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const d=sup.dist.get(ck(cx+dx,cz+dz));if(d!=null)best=Math.min(best,d+1);}
  return best<=CANT?null:'bez podpory';};
 // kontrola nového trámu
 W.canBeam=(st,lv,x0,z0,x1,z1)=>{const len=Math.hypot(x1-x0,z1-z0);if(len<BEAM_MIN)return 'moc krátký trám';if(len>BEAM_MAX)return 'moc dlouhý trám ('+len.toFixed(1)+' m, max '+BEAM_MAX+')';
  const a=W.anchorAt(st,lv,x0,z0),b=W.anchorAt(st,lv,x1,z1);if(!a||!b)return 'konec trámu nemá kotvu';
  if(a.k==='tree'&&b.k==='tree'&&a.n===b.n)return 'stejný strom';
  for(const e of [a,b])if(e.k==='tree'&&treeBeams(st,lv,e.n)>=TREE_MAX)return 'strom už nese '+TREE_MAX+' trámy';
  for(const e of [a,b])if(e.k==='spiral'&&spiralBeams(st,lv,st.pcs.find(q=>q.i===e.i))>=TREE_MAX)return 'schodiště už nese '+TREE_MAX+' trámy';
  if(a.k==='spiral'&&b.k==='spiral'&&a.i===b.i)return 'stejné schodiště';
  const t={pcs:st.pcs.concat([{i:-1,t:'beam',lv,x0,z0,x1,z1}]),floor:st.floor};if(W.levels(t).get(-1)>CHAIN)return 'trám není ukotvený (max přes '+CHAIN+' trámy)';
  return null;};
 // stojí metr zdi v patře 1–2 na podlaze? (aspoň jedna sousední buňka je podlaha nebo příběhová plošina)
 W.wallOn=(floor,lv,w)=>wallCells(w).some(([cx,cz])=>W.deck(lv,cx,cz)||(floor[lv]&&floor[lv].has(ck(cx,cz))));
 // kontrola nové zdi z rohu do rohu; ground(x,z) = jde na zemi/pod zemí stavět v bodě? (hra dodá)
 W.canWall=(st,lv,x0,z0,x1,z1,ground)=>{const sg=wallSegs(x0,z0,x1,z1);if(typeof sg==='string')return sg;
  const have=new Set(st.pcs.filter(p=>p.t==='wall'&&p.lv===lv).map(p=>wk(lv,p.x,p.z,p.d)));
  for(const w of sg){if(have.has(wk(lv,w.x,w.z,w.d)))return 'tady už zeď je';
   if(lv>=1&&!W.wallOn(st.floor,lv,w))return 'zeď potřebuje podlahu aspoň z jedné strany';
   if(ground&&!ground(w.x+(w.d?0:.5),w.z+(w.d?.5:0),w))return lv<0?'zeď pod zemí jde jen podél vykopané chodby':'tady zeď nestojí';}
  return null;};
 W.canPost=(st,lv,x,z,blocked)=>{if(blocked&&blocked(x,z))return 'tady sloup nestojí';for(const p of st.pcs)if(p.t==='post'&&Math.hypot(p.x-x,p.z-z)<1)return 'moc blízko jiného sloupu';return null;};
 // co spadne, když se odstraní díl/buňka: {pcs:[i…], cells:{lv:[klíče]}}
 W.collapse=(st,rm)=>{const removed=new Set(),floor={},lostS=new Set(),out={pcs:[],cells:{}};for(const lv in st.floor)floor[lv]=new Set(st.floor[lv]);
  if(rm.pc!=null)removed.add(rm.pc);
  if(rm.cell){floor[rm.cell.lv]&&floor[rm.cell.lv].delete(ck(rm.cell.cx,rm.cell.cz));lostS.add(rm.cell.lv+':'+ck(rm.cell.cx,rm.cell.cz));}
  // opakuje se, dokud něco padá: spadlé schodiště vezme trámy na něm kotvené a ty zase podlahu
  for(let it=0;it<20;it++){const pcs=st.pcs.filter(p=>!removed.has(p.i)),t={pcs,floor},ok=okBeams(t);let ch=false;
   for(const p of pcs)if(p.t==='beam'&&p.lv>=1&&!ok.has(p.i)){removed.add(p.i);out.pcs.push(p.i);ch=true;}
   for(const lv in floor){const sup=W.support({pcs:st.pcs.filter(p=>!removed.has(p.i)),floor},+lv,ok);const lost=[...floor[lv]].filter(k=>!sup.dist.has(k));
    for(const k of lost){floor[lv].delete(k);lostS.add(lv+':'+k);(out.cells[lv]||(out.cells[lv]=[])).push(k);ch=true;}}
   // zeď bez podlahy po obou stranách spadne
   for(const p of st.pcs)if(p.t==='wall'&&p.lv>=1&&!removed.has(p.i)&&!W.wallOn(floor,p.lv,p)){removed.add(p.i);out.pcs.push(p.i);ch=true;}
   // svítidlo spadne se zdí, na které visí
   for(const p of st.pcs)if(p.t==='wlamp'&&!removed.has(p.i)&&!st.pcs.some(w=>w.t==='wall'&&w.k!=='door'&&!removed.has(w.i)&&w.lv===p.lv&&w.x===p.x&&w.z===p.z&&w.d===p.d)){removed.add(p.i);out.pcs.push(p.i);ch=true;}
   // díly na podlaze spadnou s ní; lucerna bez podlahy visí na trámu a spadne s ním
   for(const p of st.pcs){if(removed.has(p.i)||p.t==='beam'||p.t==='post'||p.t==='wall'||p.t==='wire'||p.t==='wlamp')continue;const cs=cells(p).filter(c=>c[2]>=1);
    const onFloor=c=>W.deck(c[2],c[0],c[1])||(floor[c[2]]&&floor[c[2]].has(ck(c[0],c[1])));
    let falls=cs.some(c=>lostS.has(c[2]+':'+ck(c[0],c[1])));
    if(!falls&&p.t==='lantern'&&p.lv>=1&&!onFloor([p.cx,p.cz,p.lv]))falls=!st.pcs.some(b=>b.t==='beam'&&!removed.has(b.i)&&b.lv===p.lv&&ok.has(b.i)&&segDist(p.cx+.5,p.cz+.5,b.x0,b.z0,b.x1,b.z1)<=.6);
    if(falls){removed.add(p.i);out.pcs.push(p.i);ch=true;}}
   if(!ch)break;}
  return out;};
 return W;}

/* bitmapa podlahy do savu: množina buněk v oblasti B → base64 (1 bit na buňku) */
const B={x0:-64,z0:-64,w:200,h:128};
function floorEnc(set){const a=new Uint8Array(Math.ceil(B.w*B.h/8));let any=false;
 for(const k of set){const [x,z]=k.split(',').map(Number),i=x-B.x0,j=z-B.z0;if(i<0||j<0||i>=B.w||j>=B.h)continue;const n=j*B.w+i;a[n>>3]|=1<<(n&7);any=true;}
 if(!any)return '';let s='',run=0;// nulové bajty komprimuje jednoduché RLE: '~' + počet
 const out=[];for(let i=0;i<a.length;i++){if(a[i]===0){run++;continue;}while(run>0){const r=Math.min(run,255);out.push(0,r);run-=r;}out.push(a[i]);}
 while(run>0){const r=Math.min(run,255);out.push(0,r);run-=r;}
 for(let i=0;i<out.length;i+=8192)s+=String.fromCharCode.apply(null,out.slice(i,i+8192));return btoa(s);}
function floorDec(str){const set=new Set();if(!str)return set;const t=atob(str),a=[];
 for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);if(c===0){const r=t.charCodeAt(++i);for(let k=0;k<r;k++)a.push(0);}else a.push(c);}
 for(let n=0;n<a.length;n++)if(a[n])for(let b=0;b<8;b++)if(a[n]&(1<<b)){const m=n*8+b,i=m%B.w,j=Math.floor(m/B.w);set.add((i+B.x0)+','+(j+B.z0));}
 return set;}

const KB={make,COST,cells,DIRS,ck,segDist,blen,floorEnc,floorDec,BEAM_MAX,TREE_MAX,CHAIN,CANT,
 WALL_MAX,WALL_H,wk,wallCells,wallSegs,wallDist};
if(typeof module!=='undefined'&&module.exports)module.exports=KB;else root.KB=KB;
})(typeof window!=='undefined'?window:globalThis);
