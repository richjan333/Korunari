'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('./campaign.js'),E=require('./tree-expedition.js');
function state(){return {day:5,level:7,x:-10.3,y:3.3,z:1.55,inv:{prkna:8},d2:{...C.fresh(),bridgeWest:true,bridgeFar:true,marta:{here:false,level:0}}};}
test('Stavba lávky z plošiny vyžaduje práci u jejího konce ve správné výšce',()=>{
 const s=state();assert.equal(E.place(s,'st:far:w1','mid:11').ok,true);
 s.bridgeWalk={id:'expedition',t:1,side:0};assert.equal(E.buildDeck(s).ok,true);s.bridgeWalk=null;s.level=E.LEVEL;
 const v=E.view(s);s.x=Math.abs(v.rect[0]-v.to[0])>Math.abs(v.rect[2]-v.to[0])?v.rect[0]+.1:v.rect[2]-.1;s.z=Math.abs(v.rect[1]-v.to[2])>Math.abs(v.rect[3]-v.to[2])?v.rect[1]+.1:v.rect[3]-.1;s.y=v.to[1];
 const before=JSON.stringify(s);assert.equal(E.upgrade(s).ok,false);assert.equal(JSON.stringify(s),before);
 [s.x,s.y,s.z]=v.to;s.y-=1;assert.equal(E.upgrade(s).ok,false);
 s.y=v.to[1];assert.equal(E.upgrade(s).ok,true);assert.equal(s.inv.prkna,0);
});
