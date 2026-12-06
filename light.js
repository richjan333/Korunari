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
const EB={x0:-64,z0:-64,w:200,h:128};// rozsah bitmapy prozkoumání (celý svět)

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
 const L={N,data,vis,EXP,EB,x0:0,z0:0,dirty:true,night:-1,ver:0,cx:1e9,cz:1e9,R:0,sig:'',lv:0,fovMs:0};
 const shadeK=nn=>SH_DAY+(SH_NIGHT-SH_DAY)*Math.max(0,Math.min(1,nn));
 const exp=lv=>EXP[lv]||(EXP[lv]=new Uint8Array(EB.w*EB.h));
 const eIdx=(x,z)=>{const i=x-EB.x0,j=z-EB.z0;return i<0||j<0||i>=EB.w||j>=EB.h?-1:j*EB.w+i;};
 L.explored=(lv,x,z)=>{const k=eIdx(Math.floor(x),Math.floor(z));return k>=0&&!!exp(lv)[k];};
 // kolem (x,z) do poloměru r vše prozkoumané (start nové hry a migrace starých savů)
 L.seed=(lv,x,z,r)=>{const e=exp(lv);for(let cz=Math.floor(z-r);cz<=z+r;cz++)for(let cx=Math.floor(x-r);cx<=x+r;cx++)if(Math.hypot(cx+.5-x,cz+.5-z)<=r){const k=eIdx(cx,cz);if(k>=0)e[k]=1;}L.dirty=true;};
 L.saveExp=()=>{const o={};for(const lv in EXP)if(EXP[lv].some(v=>v))o[lv]=rleEnc(EXP[lv]);return o;};
 L.loadExp=o=>{for(const lv in EXP)EXP[lv].fill(0);for(const lv in o||{}){try{rleDec(o[lv],exp(lv));}catch(e){}}L.dirty=true;};
 L.range=(nn,lv)=>R_DAY+(R_NIGHT-R_DAY)*Math.max(0,Math.min(1,nn))+(lv>0?R_UP:0);
 L.at=(x,z,nn)=>1-shadeK(nn)*KW.FOREST.at(x,z);
 const blocked=(x,z)=>!!(KW.flags(0,x,z)&KW.F.BLOCK_SIGHT);
 // výhled z bodů pts=[{x,z}] do vis (okno) a do prozkoumaného patra lv
 L.see=(pts,R,lv)=>{vis.fill(0);const e=exp(lv),F=KW.FOREST.at;
  for(const p of pts){const ox=Math.floor(p.x),oz=Math.floor(p.z),f0=F(p.x,p.z);
   fov(ox,oz,Math.ceil(R),blocked,(x,z)=>{const cx=x+.5,cz=z+.5,d=Math.hypot(cx-p.x,cz-p.z);if(d>R)return;
    if(d>1.5&&d*(1+FCOST*(f0+F((p.x+cx)/2,(p.z+cz)/2)+F(cx,cz))/3)>R)return;
    const i=x-L.x0,j=z-L.z0;if(i>=0&&j>=0&&i<N&&j<N)vis[j*N+i]=1;const k=eIdx(x,z);if(k>=0)e[k]=1;});}};
 L.visible=(x,z)=>{const i=Math.floor(x)-L.x0,j=Math.floor(z)-L.z0;return i>=0&&j>=0&&i<N&&j<N&&!!vis[j*N+i];};
 L.compute=(nn,lv)=>{const k=shadeK(nn),e=exp(lv);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=L.x0+i,z=L.z0+j,v=1-k*KW.FOREST.at(x+.5,z+.5),o=(j*N+i)*4,ek=eIdx(x,z);
   data[o]=data[o+1]=data[o+2]=Math.min(255,Math.round(Math.max(0,v)*128));data[o+3]=vis[j*N+i]?255:(ek>=0&&e[ek]?128:0);}
  L.ver++;};
 // zavolat každý snímek: hráč (px,pz) na patře lv, noční složka nn, parťáci na stejném patře peers=[{x,z}].
 // Přepočítá jen při posunu okna, změně buňky hráče/parťáka, překážky (dirty) nebo dosahu. Vrací true, když se data změnila.
 L.update=(px,pz,nn,lv,peers)=>{let ch=L.dirty;lv=lv||0;
  if(Math.abs(px-L.cx)>RE||Math.abs(pz-L.cz)>RE){L.cx=Math.round(px);L.cz=Math.round(pz);L.x0=L.cx-N/2;L.z0=L.cz-N/2;ch=true;}
  const R=L.range(nn,lv),pts=[{x:px,z:pz}].concat(peers||[]),sig=lv+'|'+pts.map(p=>Math.floor(p.x)+','+Math.floor(p.z)).join(';');
  if(sig!==L.sig||Math.abs(R-L.R)>.5||lv!==L.lv)ch=true;
  if(Math.abs(nn-L.night)>.02)ch=true;
  if(!ch)return false;
  const t0=typeof performance!=='undefined'?performance.now():0;
  L.sig=sig;L.R=R;L.lv=lv;L.night=nn;L.dirty=false;L.see(pts,R,0);L.compute(nn,0);
  if(t0)L.fovMs=performance.now()-t0;return true;};
 // jas buňky z dat (pro testy): 0–2; vid(x,z): 255/128/0
 L.cell=(x,z)=>{const i=Math.floor(x)-L.x0,j=Math.floor(z)-L.z0;if(i<0||j<0||i>=N||j>=N)return null;return data[(j*N+i)*4]/128;};
 L.alpha=(x,z)=>{const i=Math.floor(x)-L.x0,j=Math.floor(z)-L.z0;if(i<0||j<0||i>=N||j>=N)return null;return data[(j*N+i)*4+3];};
 return L;}
const API={make,N,fov,rleEnc,rleDec};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
else{root.KL=make(root.KW);root.KL.fov=fov;}
})(typeof window!=='undefined'?window:globalThis);
