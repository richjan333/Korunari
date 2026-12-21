'use strict';
// Geometrie visuté lávky: prohnutá osa v souladu se stávajícím vizuálem. Zatím není zapojena do hry.
(() => {
 const p3=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
 function create(a,b,sag,width){
  if(!p3(a)||!p3(b)||!Number.isFinite(sag)||sag<0||!Number.isFinite(width)||width<=0)throw new TypeError('Neplatná geometrie lávky.');
  const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);if(len<1e-8)throw new RangeError('Konce lávky splývají.');
  const ex=dx/len,ez=dz/len,nx=-ez,nz=ex,clamp=t=>Math.max(0,Math.min(1,t));
  const y=t=>a[1]+(b[1]-a[1])*t-sag*(t===0||t===1?0:Math.sin(Math.PI*t));
  const point=(u,v=0)=>{if(!Number.isFinite(u)||!Number.isFinite(v))throw new TypeError('Neplatný bod.');const t=clamp(u);return [a[0]+dx*t+nx*v,y(t),a[2]+dz*t+nz*v];};
  const project=p=>{if(!p3(p))throw new TypeError('Neplatný bod.');const px=p[0]-a[0],pz=p[2]-a[2],t=clamp((px*ex+pz*ez)/len),side=px*nx+pz*nz;return {t,side,height:y(t)};};
  return {point,project,length:len,width};
 }
 const api={create};if(typeof module!=='undefined')module.exports=api;else window.BridgeGeometry=api;
})();
