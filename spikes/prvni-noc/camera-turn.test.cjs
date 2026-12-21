'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const camera=require('./camera-turn.js');
test('čtvrtotáčky se normalizují a čtyři vrací původní pohled',()=>{
 const c=camera.create(); for(let i=0;i<4;i++){assert.equal(c.turn(1),true);c.update(1);} assert.equal(c.step(),0); assert.ok(Math.abs(c.angle())<1e-8);
});
test('během otočení další vstup odmítne a směr pohybu sleduje aktuální pohled',()=>{
 const c=camera.create(); assert.equal(c.turn(1),true);assert.equal(c.turn(1),false);c.update(1);
 const [x,z]=camera.movement(0,-1,c.angle()); assert.ok(Math.abs(x-.786)<.002);assert.ok(Math.abs(z+.618)<.002);
});
