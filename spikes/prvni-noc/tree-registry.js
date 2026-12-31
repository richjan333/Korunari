'use strict';
// Pevné stromy u mýtiny. ID i body jsou součástí formátu savů: neměnit ani nepřečíslovat.
// Nejde o všechny procedurálně generované stromy a samo o sobě nepřidává lávky.
(() => {
 const entries=[['mid:0',-4.6,1],['mid:1',4.4,-1],['mid:2',-1.2,-6],['mid:3',2.6,-7.5],['mid:4',-5.2,-4.2],['mid:5',6.4,-4.4],['mid:6',-8.4,-1.6],['mid:7',.8,-11.5],['mid:8',-4.2,-10],['mid:9',5,-11],['mid:10',9.5,-7],['mid:11',-10.5,-6.5],['mid:12',8.2,2.5]];
 function fixed(){return entries.map(([id,l,d])=>({id,l,d,x:-2+.786*l+.618*d,z:-1.85-.618*l+.786*d}));}
 // Herní geometrie používá vlastní RNG, nikdy nesdílený s grafikou ani pořadím načítání GLB.
 function generateForest({world:W,center:C,blocked,nearDeck}){
  let state=173119;const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296),rr=(a,b)=>a+(b-a)*rand();
  const inside=(x,z,m=0)=>x>W[0]-m&&x<W[2]+m&&z>W[1]-m&&z<W[3]+m,out=[];
  for(let i=0;i<190;i++){let l,d;if(i<130){l=rr(-36,36);d=rr(-46,-12);}else{l=rr(10,32)*(rand()<.5?-1:1);d=rr(-12,5);}
   const x=C[0]+.786*l+.618*d,z=C[1]-.618*l+.786*d,scale=rr(.7,1.25);
   if((inside(x,z,1)&&blocked(x,z))||nearDeck(x,z))continue;
   out.push({id:`forest:${i}`,x,z,r:.4*scale,scale,inside:inside(x,z,1)});
  }
  let i=0;for(let gx=W[0]-12;gx<=W[2]+12;gx+=3.1)for(let gz=W[1]-8;gz<=Math.max(44,W[3]+10);gz+=3.1,i++){
   const x=gx+rr(-1.2,1.2),z=gz+rr(-1.2,1.2),inset=inside(x,z,-.5);
   if(.618*(x-C[0])+.786*(z-C[1])< -11||blocked(x,z)||rand()>(inset?.42:.82))continue;
   const scale=rr(.75,1.2);out.push({id:`forest:grid:${i}`,x,z,r:.4*scale,scale,inside:inside(x,z,1)});
  }
  return out;
 }
 let dynamic=[],version=0;
 function setGenerated(list){dynamic=list.map(t=>({...t}));version++;}
 const generated=()=>dynamic.map(t=>({...t})),all=()=>[...fixed(),...generated()];
 const api={fixed,generated,all,setGenerated,generateForest,version:()=>version};if(typeof module!=='undefined')module.exports=api;else window.TreeRegistry=api;
})();
