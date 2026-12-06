/* Korunáři – světelná mapa (etapa E2 z NAVRH_PATRA_SVETLA_STAVENI.md, kap. 3.1 a 3.2).
   Okno N×N buněk (1 m) kolem hráče; každá buňka nese násobek jasu země:
     jas = okolní světlo × lesní stín,  lesní stín = 1 − k × FOREST,  k = 0.35 ve dne … 0.6 v noci.
   Data jsou RGBA bajty pro THREE.DataTexture: RGB = jas × 128 (128 = 1.0, rezerva nad 1 pro umělá
   světla v E4), A = viditelnost (zatím vždy 255, využije E3). Čistý JS, hra ho používá jako window.KL,
   v Node přes require (testy). Potřebuje KW (world.js). */
(function(root){
'use strict';
const N=64,RE=4;// velikost okna a o kolik metrů se hráč smí vzdálit od středu, než se okno posune
const SH_DAY=.35,SH_NIGHT=.6;
function make(KW){
 const data=new Uint8Array(N*N*4);
 const L={N,data,x0:0,z0:0,dirty:true,night:-1,ver:0,cx:1e9,cz:1e9};
 const shadeK=nn=>SH_DAY+(SH_NIGHT-SH_DAY)*Math.max(0,Math.min(1,nn));
 // jas země v bodě (x,z) při noční složce nn (0 den … 1 noc)
 L.at=(x,z,nn)=>1-shadeK(nn)*KW.FOREST.at(x,z);
 L.compute=nn=>{const k=shadeK(nn);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const v=1-k*KW.FOREST.at(L.x0+i+.5,L.z0+j+.5),o=(j*N+i)*4;
   data[o]=data[o+1]=data[o+2]=Math.min(255,Math.round(Math.max(0,v)*128));data[o+3]=255;}
  L.ver++;};
 // zavolat každý snímek; vrací true, když se data změnila (pak nahrát texturu)
 L.update=(px,pz,nn)=>{let ch=L.dirty;
  if(Math.abs(px-L.cx)>RE||Math.abs(pz-L.cz)>RE){L.cx=Math.round(px);L.cz=Math.round(pz);L.x0=L.cx-N/2;L.z0=L.cz-N/2;ch=true;}
  if(Math.abs(nn-L.night)>.02){ch=true;}
  if(!ch)return false;L.night=nn;L.dirty=false;L.compute(nn);return true;};
 // hodnota buňky z dat (pro testy): jas 0–2
 L.cell=(x,z)=>{const i=Math.floor(x)-L.x0,j=Math.floor(z)-L.z0;if(i<0||j<0||i>=N||j>=N)return null;return data[(j*N+i)*4]/128;};
 return L;}
if(typeof module!=='undefined'&&module.exports)module.exports={make,N};
else root.KL=make(root.KW);
})(typeof window!=='undefined'?window:globalThis);
