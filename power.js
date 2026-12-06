/* Korunáři – elektřina (etapa E10).
   Čistá logika bez Three.js, hra ho používá jako window.KP, v Node přes require (testy).
   Režimy (S.elec):
     'basic' – bez drátů: když je někde zdroj (solár), svítí všechny spotřebiče,
     'adv'   – pokročilý: spotřebič jede, jen když k němu vede drát od zdroje.
   Drát (S.pcs): {i, t:'wire', lv, pts:[[x,y,z],…]} = lomená čára. Body se přichytí na stěnu zdi
   (mřížka 0.125 m), na podlahu, na svorku zdroje/spotřebiče nebo na jiný drát (odbočka).
   Úsek mezi dvěma body je rovný kus drátu, nejvýš SPAN m (delší by se prověsil a utrhl).
   Spojení: body dvou drátů ve vzdálenosti do JOIN m, nebo bod ležící na úseku jiného drátu (odbočka T).
   Svorka (terminál) zdroje i spotřebiče je bod; spotřebič je připojený, když na svorce leží bod drátu. */
(function(root){
'use strict';
const SPAN=4,JOIN=.06,GRID=.125,MAXPTS=48,PER_ITEM=3;
const snap=v=>Math.round(v/GRID)*GRID;
const d3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
// vzdálenost bodu od úsečky ve 3D
function segDist3(p,a,b){const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l2=ab[0]*ab[0]+ab[1]*ab[1]+ab[2]*ab[2];
 let t=l2?((p[0]-a[0])*ab[0]+(p[1]-a[1])*ab[1]+(p[2]-a[2])*ab[2])/l2:0;t=Math.max(0,Math.min(1,t));
 return Math.hypot(p[0]-a[0]-ab[0]*t,p[1]-a[1]-ab[1]*t,p[2]-a[2]-ab[2]*t);}
const wireLen=pts=>{let L=0;for(let i=1;i<pts.length;i++)L+=d3(pts[i-1],pts[i]);return L;};
// cena: jedno klubko drátů za každé (začaté) 3 m
const cost=pts=>({wire:Math.max(1,Math.ceil(wireLen(pts)/PER_ITEM-1e-9))});
// kontrola nového drátu (jen geometrie; suroviny a místo řeší hra)
function check(pts){if(!Array.isArray(pts)||pts.length<2)return 'drát potřebuje aspoň dva body';if(pts.length>MAXPTS)return 'moc bodů (max '+MAXPTS+')';
 for(const p of pts)if(!Array.isArray(p)||p.length!==3||p.some(v=>typeof v!=='number'||!isFinite(v)))return 'vadný bod';
 for(let i=1;i<pts.length;i++){const L=d3(pts[i-1],pts[i]);if(L<.05)return 'dva body na stejném místě';if(L>SPAN)return 'moc dlouhý převěs ('+L.toFixed(1)+' m, max '+SPAN+')';}
 return null;}
// očištění bodů ze sítě (host nevěří hostovi): čísla zaokrouhlená na 1 mm
const clean=pts=>Array.isArray(pts)?pts.slice(0,MAXPTS+1).map(p=>Array.isArray(p)?[0,1,2].map(k=>Math.round((+p[k]||0)*1000)/1000):[0,0,0]):[];

/* Výpočet: kdo má proud.
   wires = [{i,pts}], sources = [{id,p:[x,y,z]}], loads = [{id,p:[x,y,z]}]; mode 'basic'|'adv'.
   Vrací {on:Set(id spotřebičů s proudem), live:Set(i drátů pod proudem)}. */
function solve(mode,wires,sources,loads){const on=new Set(),live=new Set();
 if(!sources.length)return {on,live};
 if(mode!=='adv'){for(const l of loads)on.add(l.id);for(const w of wires)live.add(w.i);return {on,live};}
 // uzly: 0..S-1 zdroje, pak dráty (jeden uzel na drát, drát je vodivý celý)
 const n=sources.length+wires.length,par=[...Array(n).keys()],f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x];}return x;},u=(a,b)=>{a=f(a);b=f(b);if(a!==b)par[a]=b;};
 const W0=sources.length,touches=(w,p)=>w.pts.some(q=>d3(q,p)<=JOIN)||w.pts.some((q,k)=>k>0&&segDist3(p,w.pts[k-1],q)<=JOIN/2);
 wires.forEach((w,a)=>{sources.forEach((s,k)=>{if(touches(w,s.p))u(W0+a,k);});
  for(let b=a+1;b<wires.length;b++){const o=wires[b];
   // spoj: koncový nebo lomový bod jednoho drátu leží na druhém
   if(w.pts.some(p=>touches(o,p))||o.pts.some(p=>touches(w,p)))u(W0+a,W0+b);}});
 const srcRoots=new Set(sources.map((s,k)=>f(k)));
 wires.forEach((w,a)=>{if(srcRoots.has(f(W0+a)))live.add(w.i);});
 for(const l of loads){if(wires.some((w,a)=>live.has(w.i)&&touches(w,l.p)))on.add(l.id);}
 return {on,live};}

const KP={SPAN,JOIN,GRID,MAXPTS,PER_ITEM,snap,d3,segDist3,wireLen,cost,check,clean,solve};
if(typeof module!=='undefined'&&module.exports)module.exports=KP;else root.KP=KP;
})(typeof window!=='undefined'?window:globalThis);
