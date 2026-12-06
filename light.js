/* Korunáři – světelná mapa a viditelnost (etapy E2 a E3 z NAVRH_PATRA_SVETLA_STAVENI.md, kap. 3).
   Okno N×N buněk (1 m) kolem hráče; každá buňka nese
     RGB = jas země = okolní světlo × lesní stín (1 − k × FOREST, k = 0.35 ve dne … 0.6 v noci),
           bajt 128 = 1.0 (rezerva nad 1 pro umělá světla v E4),
     A   = viditelnost: 255 vidím, 128 prozkoumáno (teď nevidím), 0 neprozkoumáno.
   Viditelnost = symetrický shadowcasting na mřížce GRID[0] (BLOCK_SIGHT blokuje úplně), dosah
   ve dne 22 m, v noci 7 m; hustota lesa (malé smrky) dosah ubírá až na ~14 m. Výhled parťáků na stejném
   patře se sčítá. „Prozkoumáno“ je bitmapa světa po patrech, do savu jde jako RLE + base64.
   Čistý JS, hra ho používá jako window.KL, v Node přes require (testy). Potřebuje KW (world.js). */
(function(root){
'use strict';
const N=96,RE=4;// velikost okna a o kolik metrů se hráč smí vzdálit od středu, než se okno posune
const SH_DAY=.35,SH_NIGHT=.6,R_DAY=22,R_NIGHT=7,R_UP=4,FCOST=.57;// FCOST: v plném lese 22/(1+.57) ≈ 14 m
const R_LIT=24,LIT_VIS=.2,R_UG=6,AMB_UG=.06;// pod zemí: výhled 6 m, okolní světlo skoro nic// osvětlené buňky (jas světel nad LIT_VIS) jsou vidět až do R_LIT, i v noci
const EB={x0:-100,z0:-104,w:280,h:208};// rozsah bitmapy prozkoumání (celý svět, od E11 větší)
const EB_OLD={x0:-64,z0:-64,w:200,h:128};// savy bez _eb mají starý rozsah

/* symetrický shadowcasting (Albert Ford): mark(x,z) pro každou viditelnou buňku do hloubky R */
function fov(ox,oz,R,blocked,mark){mark(ox,oz);
 for(let q=0;q<4;q++){
  const X=(d,c)=>q===0||q===1?ox+c:q===2?ox+d:ox-d,Z=(d,c)=>q===0?oz-d:q===1?oz+d:oz+c;
  const scan=(d,s,e)=>{if(d>R)return;let prev=-1;
   const mn=Math.floor(d*s+.5),mx=Math.ceil(d*e-.5);
   for(let c=mn;c<=mx;c++){const x=X(d,c),z=Z(d,c),w=blocked(x,z)?1:0;
    if(w||(c>=d*s&&c<=d*e))mark(x,z);
    if(prev===1&&!w)s=(2*c-1)/(2*d);
    if(prev===0&&w)scan(d+1,s,(2*c-1)/(2*d));
    prev=w;}
   if(prev===0)scan(d+1,s,e);};
  scan(1,-1,1);}}

/* RLE + base64 bitmapy (běhy střídavě 0 a 1, začíná se nulami; délky jako varint) */
const b64e=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.slice(i,i+8192));return btoa(s);};
const b64d=s=>{const t=atob(s),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a;};
function rleEnc(u8){const out=[];let cur=0,run=0;const put=n=>{while(n>=128){out.push((n&127)|128);n=Math.floor(n/128);}out.push(n);};
 for(let i=0;i<u8.length;i++){const v=u8[i]?1:0;if(v===cur)run++;else{put(run);cur=v;run=1;}}put(run);return b64e(out);}
function rleDec(str,u8){const b=b64d(str);let i=0,p=0,cur=0;
 while(i<b.length&&p<u8.length){let n=0,m=1,c;do{c=b[i++];n+=(c&127)*m;m*=128;}while(c&128&&i<b.length);
  if(cur)u8.fill(1,p,Math.min(u8.length,p+n));p+=n;cur^=1;}
 return u8;}

function make(KW){
 const data=new Uint8Array(N*N*4),vis=new Uint8Array(N*N),EXP={};
 // světla: lt0 = patro 0, lt1 = patro 1, lt2 = patro 2; RGB = stálé světlo (128 = 1.0), A = blikající oranžové světlo (oheň, louč)
 const lt0=new Uint8Array(N*N*4),lt1=new Uint8Array(N*N*4),lt2=new Uint8Array(N*N*4),LT={0:lt0,1:lt1,2:lt2};
 const L={N,data,vis,lt0,lt1,lt2,EXP,gl:0,solid:()=>true,EB,x0:0,z0:0,dirty:true,night:-1,ver:0,cx:1e9,cz:1e9,R:0,sig:'',lv:0,fovMs:0,ldirty:false,lcalc:0};
 const shadeK=nn=>SH_DAY+(SH_NIGHT-SH_DAY)*Math.max(0,Math.min(1,nn));
 const exp=lv=>EXP[lv]||(EXP[lv]=new Uint8Array(EB.w*EB.h));
 const eIdx=(x,z)=>{const i=x-EB.x0,j=z-EB.z0;return i<0||j<0||i>=EB.w||j>=EB.h?-1:j*EB.w+i;};
 L.EB=EB;L.rleEnc=rleEnc;L.expArr=lv=>exp(lv);
 L.explored=(lv,x,z)=>{const k=eIdx(Math.floor(x),Math.floor(z));return k>=0&&!!exp(lv)[k];};
 // kolem (x,z) do poloměru r vše prozkoumané (start nové hry a migrace starých savů)
 L.seed=(lv,x,z,r)=>{const e=exp(lv);for(let cz=Math.floor(z-r);cz<=z+r;cz++)for(let cx=Math.floor(x-r);cx<=x+r;cx++)if(Math.hypot(cx+.5-x,cz+.5-z)<=r){const k=eIdx(cx,cz);if(k>=0)e[k]=1;}L.dirty=true;};
 L.saveExp=()=>{const o={_eb:[EB.x0,EB.z0,EB.w,EB.h]};for(const lv in EXP)if(EXP[lv].some(v=>v))o[lv]=rleEnc(EXP[lv]);return o;};
 // starší save s jiným rozsahem: dekódovat do starého tvaru a přepsat buňky na nové místo
 L.loadExp=o=>{for(const lv in EXP)EXP[lv].fill(0);o=o||{};const e0=o._eb?{x0:o._eb[0],z0:o._eb[1],w:o._eb[2],h:o._eb[3]}:EB_OLD,same=e0.x0===EB.x0&&e0.z0===EB.z0&&e0.w===EB.w&&e0.h===EB.h;
  for(const lv in o){if(lv==='_eb')continue;try{if(same){rleDec(o[lv],exp(lv));continue;}const t=new Uint8Array(e0.w*e0.h);rleDec(o[lv],t);const e=exp(lv);
   for(let j=0;j<e0.h;j++)for(let i=0;i<e0.w;i++)if(t[j*e0.w+i]){const k=eIdx(e0.x0+i,e0.z0+j);if(k>=0)e[k]=1;}}catch(err){}}L.dirty=true;};
// relight(lv): světla v patře lv přepočítat (pod zemí po vykopání nebo závalu)
 L.relight=lv=>{for(const l of LIGHTS.values())if(l.lv===lv)l.cells=null;L.ldirty=true;L.dirty=true;};
 L.range=(nn,lv)=>lv<0?R_UG:R_DAY+(R_NIGHT-R_DAY)*Math.max(0,Math.min(1,nn))+(lv>0?R_UP:0);
 L.at=(x,z,nn)=>1-shadeK(nn)*KW.FOREST.at(x,z);
 const blockedS=(x,z)=>!!(KW.flags(0,x,z)&KW.F.BLOCK_SIGHT);

 /* ---------- světla (E4) ---------- */
 // světlo: {x,z,lv,r,col:[r,g,b],I,fl (bliká), dyn (pohyblivé), on; kužel: dir = směr jako atan2(dx,dz), cone = polovina úhlu,
 //  near = poloměr slabé záře kolem zdroje (čelovka)}. Buňky, kam dosvítí, se počítají stejným
 // shadowcastingem (BLOCK_LIGHT dělá stín) a cachují se; přepočet jen při změně buňky, max 2 za snímek.
 const LIGHTS=new Map(),LW={0:new Map(),1:new Map(),2:new Map(),'-1':new Map(),'-2':new Map()},key=(x,z)=>x*1024+z;
 L.lights=LIGHTS;
 L.setLight=(id,o)=>{let l=LIGHTS.get(id);if(!l){l={id,on:false,cells:null,cx:1e9,cz:1e9,I:0};LIGHTS.set(id,l);}
  if(!o.on){if(l.on){l.on=false;L.ldirty=true;}return;}
  const cx=Math.floor(o.x),cz=Math.floor(o.z),I=Math.round(o.I*20)/20,dq=o.cone?Math.round(o.dir/(Math.PI/16)):null;
  if(cx!==l.cx||cz!==l.cz||o.lv!==l.lv||o.r!==l.r||dq!==l.dq){l.cells=null;l.cx=cx;l.cz=cz;l.dq=dq;}
  if(!l.on||I!==l.I||o.col!==l.col||!!o.fl!==!!l.fl)L.ldirty=true;
  l.on=true;l.x=o.x;l.z=o.z;l.lv=o.lv|0;l.r=o.r;l.col=o.col;l.I=I;l.fl=!!o.fl;l.dyn=!!o.dyn;l.cone=o.cone||0;l.near=o.near||0;l.dir=dq===null?0:dq*Math.PI/16;};
 const lightCells=l=>{const out=[],bl=l.lv<0?(x,z)=>L.solid(l.lv,x,z):(x,z)=>!!(KW.flags(l.lv,x,z)&KW.F.BLOCK_LIGHT);
  fov(l.cx,l.cz,Math.ceil(l.r),bl,(x,z)=>{const dx=x+.5-l.x,dz=z+.5-l.z,d=Math.hypot(dx,dz);if(d>=l.r)return;
   if(!l.cone){const a=(1-d/l.r)*(1-d/l.r);out.push(x,z,a);return;}
   // kužel: plně do úhlu cone, pak do +0.4 rad dohasíná; lineární pokles se vzdáleností (dosvítí dál než kruhové světlo)
   let da=Math.abs(Math.atan2(Math.sin(Math.atan2(dx,dz)-l.dir),Math.cos(Math.atan2(dx,dz)-l.dir)));if(d<.75)da=0;
   const k=da<=l.cone?1:Math.max(0,1-(da-l.cone)/.4),a=Math.max(k*(1-d/l.r),d<l.near?.55*(1-d/l.near):0);if(a>.01)out.push(x,z,a);});return out;};
 // součet světel v buňce (0 = tma): stálé + blikající
 L.lightAt=(x,z,lv)=>{const v=LW[lv|0]&&LW[lv|0].get(key(Math.floor(x),Math.floor(z)));return v?Math.max(v[0],v[1],v[2])+v[3]:0;};
 const relight=()=>{let n=0;
  for(const l of LIGHTS.values())if(l.on&&!l.cells&&n<2){l.cells=lightCells(l);n++;L.ldirty=true;}
  L.lcalc=n;if(!L.ldirty)return false;
  for(const k in LW)LW[k].clear();
  for(const l of LIGHTS.values()){if(!l.on||!l.cells||!LW[l.lv])continue;const M=LW[l.lv],c=l.cells;
   for(let i=0;i<c.length;i+=3){const k=key(c[i],c[i+1]),a=c[i+2]*l.I;let v=M.get(k);if(!v)M.set(k,v=[0,0,0,0]);
    if(l.fl)v[3]+=a;else{v[0]+=a*l.col[0];v[1]+=a*l.col[1];v[2]+=a*l.col[2];}}}
  L.ldirty=false;return true;};
 const fillLT=()=>{for(const lv of [0,1,2]){const A=LT[lv];A.fill(0);
  for(const [k,v] of LW[lv===0?L.gl:lv]){const x=Math.round(k/1024),z=k-x*1024,i=x-L.x0,j=z-L.z0;if(i<0||j<0||i>=N||j>=N)continue;const o=(j*N+i)*4;
   A[o]=Math.min(255,Math.round(v[0]*128));A[o+1]=Math.min(255,Math.round(v[1]*128));A[o+2]=Math.min(255,Math.round(v[2]*128));A[o+3]=Math.min(255,Math.round(v[3]*128));}}};

 // výhled z bodů pts=[{x,z}] do vis (okno) a do prozkoumaného patra lv; osvětlené buňky na dohled (do R_LIT) jsou vidět i za tmy
 L.see=(pts,R,lv)=>{vis.fill(0);const e=exp(lv),F=lv<0?()=>0:KW.FOREST.at,lit=LW[lv].size>0,blocked=lv<0?(x,z)=>L.solid(lv,x,z):blockedS;
  const put=(x,z)=>{const i=x-L.x0,j=z-L.z0;if(i>=0&&j>=0&&i<N&&j<N)vis[j*N+i]=1;const k=eIdx(x,z);if(k>=0)e[k]=1;};
  for(const p of pts){const ox=Math.floor(p.x),oz=Math.floor(p.z),f0=F(p.x,p.z);
   fov(ox,oz,Math.ceil(Math.max(R,lit?R_LIT:0)),blocked,(x,z)=>{const cx=x+.5,cz=z+.5,d=Math.hypot(cx-p.x,cz-p.z);
    if(lit&&d<=R_LIT&&L.lightAt(x,z,lv)>LIT_VIS){put(x,z);return;}
    if(d>R)return;
    if(d>1.5&&d*(1+FCOST*(f0+F((p.x+cx)/2,(p.z+cz)/2)+F(cx,cz))/3)>R)return;
    put(x,z);});}};
 L.visible=(x,z)=>{const i=Math.floor(x)-L.x0,j=Math.floor(z)-L.z0;return i>=0&&j>=0&&i<N&&j<N&&!!vis[j*N+i];};
 L.compute=(nn,lv)=>{const k=shadeK(nn),e=exp(lv);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=L.x0+i,z=L.z0+j,v=lv<0?AMB_UG:1-k*KW.FOREST.at(x+.5,z+.5),o=(j*N+i)*4,ek=eIdx(x,z);
   data[o]=data[o+1]=data[o+2]=Math.min(255,Math.round(Math.max(0,v)*128));data[o+3]=vis[j*N+i]?255:(ek>=0&&e[ek]?128:0);}
  fillLT();L.ver++;};
 // zavolat každý snímek: hráč (px,pz) na patře lv, noční složka nn, parťáci na stejném patře peers=[{x,z}].
 // Přepočítá jen při posunu okna, změně buňky hráče/parťáka, překážky (dirty), světel nebo dosahu. Vrací true, když se data změnila.
 L.update=(px,pz,nn,lv,peers)=>{let ch=L.dirty;lv=lv||0;
  if(relight())ch=true;
  if(Math.abs(px-L.cx)>RE||Math.abs(pz-L.cz)>RE){L.cx=Math.round(px);L.cz=Math.round(pz);L.x0=L.cx-N/2;L.z0=L.cz-N/2;ch=true;}
  const R=L.range(nn,lv),pts=[{x:px,z:pz}].concat(peers||[]),sig=lv+'|'+pts.map(p=>Math.floor(p.x)+','+Math.floor(p.z)).join(';');
  if(sig!==L.sig||Math.abs(R-L.R)>.5||lv!==L.lv)ch=true;
  if(Math.abs(nn-L.night)>.02)ch=true;
  if(!ch)return false;
  const t0=typeof performance!=='undefined'?performance.now():0;
  // mapa platí pro zem, nebo pro podzemní patro, ve kterém hráč je
  const gl=lv<0?lv:0;L.sig=sig;L.R=R;L.lv=lv;L.gl=gl;L.night=nn;L.dirty=false;L.see(pts,R,gl);L.compute(nn,gl);
  if(t0)L.fovMs=performance.now()-t0;return true;};
 // jas buňky z dat (pro testy): 0–2; alpha(x,z): 255/128/0; light(x,z,lv): [r,g,b,blikající] 0–2 z textury
 L.cell=(x,z)=>{const i=Math.floor(x)-L.x0,j=Math.floor(z)-L.z0;if(i<0||j<0||i>=N||j>=N)return null;return data[(j*N+i)*4]/128;};
 L.alpha=(x,z)=>{const i=Math.floor(x)-L.x0,j=Math.floor(z)-L.z0;if(i<0||j<0||i>=N||j>=N)return null;return data[(j*N+i)*4+3];};
 L.light=(x,z,lv)=>{const i=Math.floor(x)-L.x0,j=Math.floor(z)-L.z0;if(i<0||j<0||i>=N||j>=N)return null;const A=LT[lv|0],o=(j*N+i)*4;return [A[o]/128,A[o+1]/128,A[o+2]/128,A[o+3]/128];};
 return L;}
const API={make,N,fov,rleEnc,rleDec};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
else{root.KL=make(root.KW);root.KL.fov=fov;}
})(typeof window!=='undefined'?window:globalThis);
