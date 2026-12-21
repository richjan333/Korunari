'use strict';
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CameraTurn=factory();})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const quarter=Math.PI/2, full=Math.PI*2;
 function create(){let current=0,target=0,step=0;
  return {turn(dir){if(Math.abs(target-current)>1e-8||!(dir===1||dir===-1))return false;step=(step+dir+4)%4;target=current+dir*quarter;return true;},
   update(dt){const delta=target-current,move=Math.max(0,dt)*Math.PI*2;current+=Math.sign(delta)*Math.min(Math.abs(delta),move);if(Math.abs(target-current)<1e-8){current=((target+Math.PI)%full+full)%full-Math.PI;target=current;}},
   angle:()=>current,step:()=>step};}
 function movement(dx,dz,angle){const x=.786*dx+.618*dz,z=-.618*dx+.786*dz,c=Math.cos(angle),s=Math.sin(angle);return [c*x-s*z,s*x+c*z];}
 return {create,movement};
});
