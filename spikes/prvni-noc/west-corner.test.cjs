'use strict';
const {test}=require('node:test');const a=require('node:assert/strict');const BL=require('./base-layout.js'),WB=require('./west-build.js'),BW=require('./bridge-walk.js');
test('Západní lávka a rozestavěné lano končí u stejného rohu plošiny, ne uprostřed hrany',()=>{
 const d=BL.decks.west,[l,b,r,f]=d.rect,B=WB.B;
 a.equal(B,d.ladder[1]);a.ok(Math.min(Math.abs(B[0]-l),Math.abs(B[0]-r))<=.45,'x blízko rohu');a.ok(Math.min(Math.abs(B[2]-b),Math.abs(B[2]-f))<=.45,'z blízko rohu');
 a.ok(B[0]>=l+.22&&B[0]<=r-.22&&B[2]>=b+.22&&B[2]<=f-.22,'bezpečný nástup uvnitř');
 a.ok(Math.hypot(B[0]-d.tree[0],B[2]-d.tree[1])>=.62,'mimo kmen');
 const s={day:3,stage2:'d3day',level:1,inv:{prkna:8,hrebiky:0},d2:{bridgeWest:false,westBuild:{rope:true,deck:false}}};a.deepEqual(BW.bridges(s).find(x=>x.id==='deck:west').b.pos,B);
});
test('Starý legálně umístěný nábytek dál neblokuje nový roh a střešní sloupky se nemění',()=>{
 const C=require('./campaign.js'),d={...C.fresh(),bridgeWest:true,bridgeFar:true},s={day:5,stage2:'d5day',d2:d,inv:{prkna:30,klady:30,hrebiky:30}};
 for(const k of Object.keys(C.catalog))d.furnishing.stock[k]=99;
 const pin=BL.decks.west.pinned.find(p=>p.id==='bridge'),now=pin.at;
 try{
  pin.at=[-4.6,.95];const oldRoof=BL.roofPosts('west'),valid=[];
  for(const type of Object.keys(C.catalog))for(let col=0;col<10;col++)for(let row=0;row<10;row++)for(let rot=0;rot<2;rot++){
   const cmd={op:'place',deck:'west',type,col,row,rot};if(C.checkFurniture(s,cmd).ok)valid.push(cmd);
  }
  pin.at=now;a.deepEqual(BL.roofPosts('west'),oldRoof);for(const cmd of valid)a.ok(C.checkFurniture(s,cmd).ok,JSON.stringify(cmd));
 }finally{pin.at=now;}
});
test('Starý save uprostřed západní lávky se bezpečně obnoví na nové trase bez ztráty věcí',()=>{
 const BG=require('./bridge-geometry.js'),oldEnd=[-4.6,3.05,.95],old=BG.create(WB.A,oldEnd,BL.decks.west.sag,.7);
 for(const t of [0,.1,.25,.5,.75,.9,1])for(const side of [-.17,0,.17]){
  const [x,y,z]=old.point(t,side),s={day:5,stage2:'d5day',level:1,x,y,z,inv:{prkna:8,klady:3},d2:{bridgeWest:true},bridgeWalk:{id:'deck:west',t,side}};
  const inv=JSON.stringify(s.inv),d=JSON.stringify(s.d2);BW.restore(s);a.equal(s.bridgeWalk.t,t);a.equal(s.bridgeWalk.side,side);a.equal(JSON.stringify(s.inv),inv);a.equal(JSON.stringify(s.d2),d);
  const q=BG.create(WB.A,WB.B,BL.decks.west.sag,.7).point(t,side);a.ok(Math.hypot(s.x-q[0],s.y-q[1],s.z-q[2])<1e-8,'pozice na skutečné nové lávce');
 }
});
