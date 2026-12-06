/* Korunáři – svět po patrech (etapa E0 z NAVRH_PATRA_SVETLA_STAVENI.md, kap. 1).
   Čistý JS bez závislostí, načítá se před herním skriptem a hra ho používá jako window.KW:
   - GRID[lv]: řídká mřížka 1×1 m po patrech (−2 … +2), buňka = bitové příznaky F,
   - walkable(lv,x,z): dá se tu chodit? (nahradilo pevné onDeck),
   - LINKS: spojnice pater (žebřík, později schody, lanovka, šachta) s body pro lezení,
   - FOREST: hustota lesa na zemi (využije světelná mapa v E2),
   - LVG: skupiny scény po patrech, sweep() do nich roztřídí statické objekty.
   Jde načíst i v Node (module.exports) kvůli testům. */
(function(root){
'use strict';
const DY=4.65,LMIN=-2,LMAX=2;
const F={WALK:1,BLOCK_SIGHT:2,BLOCK_LIGHT:4,SUPPORT:8,SOLID:16,PART:32};
const lvY=lv=>lv*DY;
// patro podle výšky: hranice je půl metru pod podlahou patra (trámy pod podlahou patří k patru)
// (koryto potoka a jiné věci kousek pod zemí patří k zemi, podzemí začíná až 2 m pod ní)
const lvOfY=y=>Math.max(y<-2?LMIN:0,Math.min(LMAX,Math.floor((y+.5)/DY)));

/* ---------- mřížka ---------- */
const key=(cx,cz)=>cx*1024+cz;
const GRID={},EDGE={},RECTS={};
for(let lv=LMIN;lv<=LMAX;lv++){GRID[lv]=new Map();EDGE[lv]=new Map();RECTS[lv]=new Map();}
function flags(lv,x,z){const g=GRID[lv];return g?(g.get(key(Math.floor(x),Math.floor(z)))|0):0;}
function setFlags(lv,cx,cz,f){const g=GRID[lv],k=key(cx,cz);g.set(k,(g.get(k)|0)|f);}
// obdélník podlahy (otevřený interval, stejně jako dřívější inR): plně pokryté buňky dostanou WALK,
// okrajové jen PART a seznam obdélníků, takže walkable() vrací přesně totéž co staré obdélníky
function fillRect(lv,r){const g=GRID[lv],e=EDGE[lv];
 for(let cx=Math.floor(r.x0);cx<=Math.floor(r.x1);cx++)for(let cz=Math.floor(r.z0);cz<=Math.floor(r.z1);cz++){
  if(cx>=r.x1||r.x0>=cx+1||cz>=r.z1||r.z0>=cz+1)continue;
  const k=key(cx,cz);
  if(r.x0<cx&&cx+1<=r.x1&&r.z0<cz&&cz+1<=r.z1)g.set(k,(g.get(k)|0)|F.WALK|r.f);
  else{g.set(k,(g.get(k)|0)|F.PART);let a=e.get(k);if(!a)e.set(k,a=[]);a.push(r);}}}
// WALK a PART vznikají jen z obdélníků; ostatní příznaky (kmeny apod.) přestavba nechá být
function rebuild(lv){const g=GRID[lv];
 for(const [k,v] of g){const n=v&~(F.WALK|F.PART);if(n)g.set(k,n);else g.delete(k);}
 EDGE[lv].clear();for(const rs of RECTS[lv].values())for(const r of rs)fillRect(lv,r);}
// stavba `id` zapíše (nebo smaže) své podlahy na patře lv: rects = [[x0,x1,z0,z1,(příznaky)],…]
function setRects(lv,id,rects){
 if(rects&&rects.length)RECTS[lv].set(id,rects.map(r=>({x0:r[0],x1:r[1],z0:r[2],z1:r[3],f:r[4]|0})));else RECTS[lv].delete(id);
 rebuild(lv);}
function walkable(lv,x,z){if(lv===0)return true;const g=GRID[lv];if(!g)return false;
 const k=key(Math.floor(x),Math.floor(z)),f=g.get(k)|0;if(f&F.WALK)return true;if(!(f&F.PART))return false;
 for(const r of EDGE[lv].get(k))if(x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1)return true;return false;}
// kruh (kmen obřího smrku) na patrech lv0…lv1: buňky, jejichž střed je uvnitř
function markCircle(x,z,r,lv0,lv1,f){for(let lv=lv0;lv<=lv1;lv++)
 for(let cx=Math.floor(x-r);cx<=Math.floor(x+r);cx++)for(let cz=Math.floor(z-r);cz<=Math.floor(z+r);cz++)
  if(Math.hypot(cx+.5-x,cz+.5-z)<=r)setFlags(lv,cx,cz,f);}

/* ---------- spojnice pater ---------- */
// {id, typ, a:{lv,x,z}, b:{lv,x,z}, pts:[[x,y,z],…]} – a je dole, b nahoře, pts jsou body cesty mezi nimi
const LINKS=[];
function addLink(l){const i=LINKS.findIndex(q=>q.id===l.id);if(i>=0)LINKS[i]=l;else LINKS.push(l);return l;}
const link=id=>LINKS.find(l=>l.id===id)||null;
// cesta lezení z polohy (x,z) na začátečním konci přes body spojnice na druhý konec
function climbPath(l,up,x,z){const s=up?l.a:l.b,e=up?l.b:l.a,mid=up?l.pts:l.pts.slice().reverse();
 return {pts:[[x,lvY(s.lv),z]].concat(mid.map(p=>p.slice()),[[e.x,lvY(e.lv),e.z]]),from:s.lv,to:e.lv};}

/* ---------- zdi na hranách buněk (E9) ---------- */
// WALLE[lv] = množina hran se zdí 'x,z,d' (d 0 = hrana z (x,z) do (x+1,z), 1 = do (x,z+1)); dveře se nezapisují
const WALLE={};for(let lv=LMIN;lv<=LMAX;lv++)WALLE[lv]=new Set();
function setWalls(list){for(const lv in WALLE)WALLE[lv].clear();for(const w of list)if(WALLE[w.lv])WALLE[w.lv].add(w.x+','+w.z+','+w.d);}
// zeď mezi sousedními buňkami (x,z) a (nx,nz)?
function edgeBlocked(lv,x,z,nx,nz){const s=WALLE[lv];if(!s||!s.size)return false;
 if(nx!==x)return s.has(Math.max(x,nx)+','+z+',1');return s.has(x+','+Math.max(z,nz)+',0');}

/* ---------- cesty přes patra (E8) ---------- */
// A* po buňkách jednoho patra (lv≠0) přes chodné buňky; vrací body [[x,z],…] až do cíle, nebo null
function gridPath(lv,sx,sz,tx,tz,walk,cache){
 const s0=[Math.floor(sx),Math.floor(sz)],t0=[Math.floor(tx),Math.floor(tz)],ck=cache&&(lv+':'+s0+'>'+t0);
 if(cache&&cache.has(ck)){const c=cache.get(ck);return c?c.map(p=>p.slice()).concat([[tx,tz]]):null;}
 const ok=(x,z)=>walk(lv,x+.5,z+.5),K=(x,z)=>x*1024+z;
 if(!ok(t0[0],t0[1])&&!walk(lv,tx,tz)){if(cache)cache.set(ck,null);return null;}
 const open=[[Math.abs(t0[0]-s0[0])+Math.abs(t0[1]-s0[1]),0,s0[0],s0[1]]],g=new Map([[K(s0[0],s0[1]),0]]),from=new Map();let n=0,found=false;
 while(open.length&&n++<6000){let bi=0;for(let i=1;i<open.length;i++)if(open[i][0]<open[bi][0])bi=i;const [,gc,x,z]=open.splice(bi,1)[0];
  if(x===t0[0]&&z===t0[1]){found=true;break;}if(gc>g.get(K(x,z)))continue;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz;if(!ok(nx,nz)&&!(nx===t0[0]&&nz===t0[1]))continue;if(edgeBlocked(lv,x,z,nx,nz))continue;const ng=gc+1,k=K(nx,nz);
   if(g.has(k)&&g.get(k)<=ng)continue;g.set(k,ng);from.set(k,[x,z]);open.push([ng+Math.abs(t0[0]-nx)+Math.abs(t0[1]-nz),ng,nx,nz]);}}
 if(!found){if(cache)cache.set(ck,null);return null;}
 const pts=[];let c=t0;while(c[0]!==s0[0]||c[1]!==s0[1]){pts.unshift([c[0]+.5,c[1]+.5]);c=from.get(K(c[0],c[1]));}
 if(pts.length)pts.pop();if(cache)cache.set(ck,pts.map(p=>p.slice()));pts.push([tx,tz]);return pts;}
// Dijkstra přes konce spojnic: spojnice {typ,a:{lv,x,z},b:{lv,x,z},pts,cost(up)}; v patře 0 se chodí rovně,
// jinde po buňkách (gridPath). Vrací kroky [{k:'walk',lv,pts},{k:'link',l,up},…] nebo null. Ceny jsou v sekundách.
const WSP=3.3;
/* ---------- navigace po zemi (skryté waypointy) ----------
   Mřížka průchodnosti 1×1 m z překážek hry (obdélníky a kruhy, nafouknuté o pad). Volná úsečka = jde se rovně,
   jinak A* (8 směrů) a vyhlazení na pár bodů (string pulling). Pomocníci tak obejdou řeku přes most, plot přes bránu. */
let NAV=null,NAVN=0;
function navSet(b,rects,circles,pad){const w=Math.ceil(b.x1-b.x0),h=Math.ceil(b.z1-b.z0),g=new Uint8Array(w*h);
 for(const r of rects){const x0=r.x0-pad,x1=r.x1+pad,z0=r.z0-pad,z1=r.z1+pad;
  for(let j=Math.max(0,Math.floor(z0-b.z0));j<Math.min(h,Math.ceil(z1-b.z0));j++)for(let i=Math.max(0,Math.floor(x0-b.x0));i<Math.min(w,Math.ceil(x1-b.x0));i++){const cx=b.x0+i+.5,cz=b.z0+j+.5;if(cx>x0&&cx<x1&&cz>z0&&cz<z1)g[j*w+i]=1;}}
 for(const c of circles){const R=c.r+pad;
  for(let j=Math.max(0,Math.floor(c.z-R-b.z0));j<Math.min(h,Math.ceil(c.z+R-b.z0));j++)for(let i=Math.max(0,Math.floor(c.x-R-b.x0));i<Math.min(w,Math.ceil(c.x+R-b.x0));i++){const cx=b.x0+i+.5,cz=b.z0+j+.5;if((cx-c.x)*(cx-c.x)+(cz-c.z)*(cz-c.z)<R*R)g[j*w+i]=1;}}
 NAV={b,g,w,h};NAVN++;}
const navCell=(x,z)=>{if(!NAV)return 0;const i=Math.floor(x-NAV.b.x0),j=Math.floor(z-NAV.b.z0);return i<0||j<0||i>=NAV.w||j>=NAV.h?1:NAV.g[j*NAV.w+i];};
const navBlocked=(x,z)=>!!navCell(x,z);
// volná úsečka: vzorky po 0.3 m, nikde zablokovaná buňka ani zeď na hraně
function navClear(x0,z0,x1,z1){const d=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(d/.3));let px=Math.floor(x0),pz=Math.floor(z0);
 for(let k=1;k<=n;k++){const x=x0+(x1-x0)*k/n,z=z0+(z1-z0)*k/n,cx=Math.floor(x),cz=Math.floor(z);if((cx!==px||cz!==pz)){if(navCell(x,z)&&k<n)return false;if(edgeBlocked(0,px,pz,cx,cz))return false;px=cx;pz=cz;}}return true;}
function navPath(sx,sz,tx,tz){if(!NAV||navClear(sx,sz,tx,tz))return [[tx,tz]];
 const {b,g,w,h}=NAV,idx=(i,j)=>j*w+i,free=(i,j)=>i>=0&&j>=0&&i<w&&j<h&&!g[idx(i,j)];
 const near=(x,z)=>{const i0=Math.floor(x-b.x0),j0=Math.floor(z-b.z0);if(free(i0,j0))return [i0,j0];for(let r=1;r<=4;r++)for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++)if(Math.max(Math.abs(di),Math.abs(dj))===r&&free(i0+di,j0+dj))return [i0+di,j0+dj];return null;};
 const S0=near(sx,sz),T=near(tx,tz);if(!S0||!T)return null;
 const N=w*h,G=new Float32Array(N).fill(Infinity),P=new Int32Array(N).fill(-1),C=new Uint8Array(N),H=[];// halda [f,k]
 const push=(f,k)=>{H.push([f,k]);let i=H.length-1;while(i>0){const q=(i-1)>>1;if(H[q][0]<=H[i][0])break;[H[q],H[i]]=[H[i],H[q]];i=q;}};
 const pop=()=>{const t=H[0],l=H.pop();if(H.length){H[0]=l;let i=0;for(;;){const a=2*i+1,c=a+1;let m=i;if(a<H.length&&H[a][0]<H[m][0])m=a;if(c<H.length&&H[c][0]<H[m][0])m=c;if(m===i)break;[H[m],H[i]]=[H[i],H[m]];i=m;}}return t;};
 const hh=(i,j)=>{const dx=Math.abs(i-T[0]),dz=Math.abs(j-T[1]);return Math.max(dx,dz)+.414*Math.min(dx,dz);};
 const s=idx(S0[0],S0[1]),t=idx(T[0],T[1]);G[s]=0;push(hh(S0[0],S0[1]),s);let it=0;
 const D=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
 while(H.length&&it++<120000){const k=pop()[1];if(k===t)break;if(C[k])continue;C[k]=1;const i=k%w,j=(k-i)/w,ax=b.x0+i,az=b.z0+j;
  for(const [di,dj,c] of D){const ni=i+di,nj=j+dj;if(!free(ni,nj))continue;
   if(di&&dj&&(!free(i+di,j)||!free(i,j+dj)))continue;// diagonála nesmí řezat roh
   if(edgeBlocked(0,ax,az,ax+di,az+dj)||(di&&dj&&(edgeBlocked(0,ax,az,ax+di,az)||edgeBlocked(0,ax,az,ax,az+dj))))continue;
   const nk=idx(ni,nj),ng=G[k]+c;if(ng<G[nk]){G[nk]=ng;P[nk]=k;push(ng+hh(ni,nj),nk);}}}
 if(P[t]<0&&t!==s)return null;
 const cells=[];for(let k=t;k>=0&&k!==s;k=P[k]){const i=k%w;cells.unshift([b.x0+i+.5,b.z0+(k-i)/w+.5]);}
 cells.push([tx,tz]);
 // vyhlazení: z aktuálního bodu nejdál viditelný bod
 const out=[];let cx=sx,cz=sz,a=0;while(a<cells.length){let bj=a;for(let q=cells.length-1;q>a;q--)if(navClear(cx,cz,cells[q][0],cells[q][1])){bj=q;break;}out.push(cells[bj]);cx=cells[bj][0];cz=cells[bj][1];a=bj+1;}
 return out;}
const navLen=(sx,sz,p)=>{let L=0,x=sx,z=sz;for(const q of p){L+=Math.hypot(q[0]-x,q[1]-z);x=q[0];z=q[1];}return L;};

function route(from,to,links,walk,cache){
 const N=[{lv:from.lv,x:from.x,z:from.z},{lv:to.lv,x:to.x,z:to.z}];
 for(const l of links){N.push({lv:l.a.lv,x:l.a.x,z:l.a.z,l,up:true});N.push({lv:l.b.lv,x:l.b.x,z:l.b.z,l,up:false});}
 const leg=(u,v)=>{if(u.lv!==v.lv)return null;if(u.lv===0){const k='n'+NAVN+'|'+Math.round(u.x*4)+','+Math.round(u.z*4)+'>'+Math.round(v.x*4)+','+Math.round(v.z*4);let p=cache&&cache.get(k);if(p===undefined){p=navPath(u.x,u.z,v.x,v.z);if(cache)cache.set(k,p);}return p?{c:navLen(u.x,u.z,p)/WSP,pts:p}:null;}
  const p=gridPath(u.lv,u.x,u.z,v.x,v.z,walk,cache);return p?{c:(p.length+.5)/WSP,pts:p}:null;};
 const D=N.map(()=>Infinity),prev=N.map(()=>null),done=N.map(()=>false);D[0]=0;
 for(let it=0;it<N.length;it++){let u=-1;for(let i=0;i<N.length;i++)if(!done[i]&&D[i]<Infinity&&(u<0||D[i]<D[u]))u=i;if(u<0||u===1)break;done[u]=true;
  for(let v=0;v<N.length;v++){if(done[v]||v===u)continue;const L=leg(N[u],N[v]);if(L&&D[u]+L.c<D[v]){D[v]=D[u]+L.c;prev[v]={u,k:'walk',lv:N[u].lv,pts:L.pts};}}
  const n=N[u];if(n.l){const v=N.findIndex(m=>m.l===n.l&&m.up!==n.up),c=n.l.cost?n.l.cost(n.up):6;if(!done[v]&&D[u]+c<D[v]){D[v]=D[u]+c;prev[v]={u,k:'link',l:n.l,up:n.up};}}}
 if(D[1]===Infinity)return null;
 const steps=[];let v=1;while(v!==0){const p=prev[v];steps.unshift(p.k==='walk'?{k:'walk',lv:p.lv,pts:p.pts}:{k:'link',l:p.l,up:p.up});v=p.u;}
 return steps;}

/* ---------- hustota lesa ---------- */
// počet stromů v okruhu 3 m pro každou buňku země; forestAt vrací 0–1 (4 a víc stromů = 1)
const FB={x0:-100,z0:-104,w:126,h:208},FR=3,FN=4;// les: celý západ po řeku (E11)
const FCNT=new Uint8Array(FB.w*FB.h);
function forestTree(x,z,d){const i0=Math.floor(x-FR)-FB.x0,i1=Math.floor(x+FR)-FB.x0,j0=Math.floor(z-FR)-FB.z0,j1=Math.floor(z+FR)-FB.z0;
 for(let j=Math.max(0,j0);j<=Math.min(FB.h-1,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(FB.w-1,i1);i++){
  const cx=i+FB.x0+.5,cz=j+FB.z0+.5;if((cx-x)*(cx-x)+(cz-z)*(cz-z)<=FR*FR){const k=j*FB.w+i;FCNT[k]=Math.max(0,Math.min(255,FCNT[k]+d));}}}
function forestBuild(trees){FCNT.fill(0);for(const t of trees)forestTree(t.x,t.z,1);}
function forestAt(x,z){const i=Math.floor(x)-FB.x0,j=Math.floor(z)-FB.z0;if(i<0||j<0||i>=FB.w||j>=FB.h)return 0;return Math.min(1,FCNT[j*FB.w+i]/FN);}

/* ---------- skupiny scény po patrech ---------- */
function mkLevels(THREE,scene){const LVG={};
 for(let lv=LMIN;lv<=LMAX;lv++){const g=new THREE.Group();g.name='LVG'+lv;g.userData.lv=lv;g.userData.lvg=1;scene.add(g);LVG[lv]=g;}
 return LVG;}
let BOX=null;
function lvOfObj(THREE,o){if(o.userData.lv!=null)return o.userData.lv;
 BOX=BOX||new THREE.Box3();o.updateMatrixWorld(true);BOX.setFromObject(o);
 return lvOfY(BOX.isEmpty()?o.getWorldPosition(new THREE.Vector3()).y:(BOX.min.y+BOX.max.y)/2);}
const isId=o=>o.position.lengthSq()===0&&o.rotation.x===0&&o.rotation.y===0&&o.rotation.z===0&&o.scale.x===1&&o.scale.y===1&&o.scale.z===1;
// Roztřídí přímé potomky scény do LVG[lv]. Přeskočí světla, skupiny pater a pohyblivé věci
// (userData.dyn: postavy, nepřátelé, částice). Skupina v počátku s dílky na různých patrech
// (plošina se žebříkem, chatrč…) se rozdělí po dílcích. onPut(obj,lv) dostane každý zařazený objekt.
function sweep(THREE,scene,LVG,onPut){const put=(o,lv)=>{LVG[lv].add(o);o.userData.lv=lv;if(onPut)onPut(o,lv);};
 for(const o of scene.children.slice()){
  if(o.userData.lvg||o.userData.dyn||o.isLight||o.isCamera)continue;
  if(!(o.isMesh||o.isGroup||o.isLine||o.isPoints||o.isSprite))continue;
  if(o.userData.lv==null&&o.isGroup&&o.children.length>1&&isId(o)){
   const lvs=o.children.map(c=>lvOfObj(THREE,c));
   if(lvs.every(v=>v===lvs[0])){put(o,lvs[0]);continue;}
   o.children.slice().forEach((c,i)=>put(c,lvs[i]));put(o,0);}
  else put(o,lvOfObj(THREE,o));}}

const KW={DY,LMIN,LMAX,F,lvY,lvOfY,GRID,flags,setFlags,setRects,rebuild,walkable,markCircle,WALLE,setWalls,edgeBlocked,
 LINKS,addLink,link,climbPath,route,gridPath,navSet,navPath,navClear,navBlocked,get NAVN(){return NAVN;},FOREST:{bounds:FB,cnt:FCNT,build:forestBuild,tree:forestTree,at:forestAt},
 mkLevels,lvOfObj,sweep};
if(typeof module!=='undefined'&&module.exports)module.exports=KW;else root.KW=KW;
})(typeof window!=='undefined'?window:globalThis);
