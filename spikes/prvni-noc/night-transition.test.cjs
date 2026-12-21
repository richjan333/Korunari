'use strict';
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js');
test('Běžné dny trvají dvakrát déle bez dvojnásobného hladu; testovací rychlý režim se nemění',()=>{
 a.equal(C.dayLength(2,false),310);a.equal(C.dayLength(3,false),520);a.equal(C.dayLength(2,true),45);a.equal(C.dayLength(3,true),170);
 a.equal(C.HUNGER_RATE,.06);a.equal(C.HUNGER_RATE_FAST,.32);a.ok(Math.abs(C.dayLength(3,false)*C.HUNGER_RATE-260*.12)<1e-8);
});
test('Spánek jednou přejde do dalšího dne a nevytvoří zásoby navíc',()=>{
 const s={day:3,stage2:'d3rest',sytost:80,zdravi:90,inv:{klady:0,prkna:0},d2:{...C.fresh(),rest:0}};const inv=JSON.stringify(s.inv);C.tick(s,2.39,false);a.equal(s.day,3);C.tick(s,.02,false);a.equal(s.day,4);a.equal(s.stage2,'d4day');a.equal(JSON.stringify(s.inv),inv);
});
