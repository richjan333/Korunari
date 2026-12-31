'use strict';
// Přípravek pro *-smoke.cjs: kód vložený do platform.js (vidí s, C). Testy obsahu staví na jednotných plošinách, ne na pevných souřadnicích.
module.exports = `window.__s=()=>s;window.tw={
 home(){const v=Platforms.all(s)[0],a=v.access[0].cell;return {x:v.rect[0]+(a[0]+.5)*.5,y:v.y,z:v.rect[1]+(a[1]+.5)*.5,level:v.n,climbing:0,down:0,wlink:null};},
 bed(){const q=sites.sleep;return {x:q[0],y:q[1],z:q[2],level:WorldWalk.levelAt(s,q),climbing:0,down:0,wlink:null};},
 foot(){return Platforms.all(s)[0].link.a.slice();},
 les(){const o=Platforms.all(s).find(v=>v.name==='Lesní');if(o)return o.id;const r=Platforms.found(s,{name:'Lesní',tree:'mid:1',y:3.2,mode:'center',w:4,d:4,link:{from:Platforms.all(s)[0].id,kind:'bridge'},built:true,free:true});if(!r.ok)throw Error(r.reason);return r.id;},
 place(type){tw.les();s.world.stock[type]=(s.world.stock[type]|0)+1;for(const v of Platforms.all(s))if(v.state==='built')for(let rot=0;rot<4;rot++)for(let col=0;col<v.cols;col++)for(let row=0;row<v.rows;row++)
  if(C.applyFurniture(s,{op:'place',type,deck:v.id,col,row,rot}).ok)return WorldGame.items(s).filter(i=>i.type===type).at(-1).id;throw Error('nejde položit '+type);}
};`;
