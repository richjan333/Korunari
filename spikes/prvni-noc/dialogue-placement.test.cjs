'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {place}=require('./dialogue-placement.js');
test('places a bubble above an on-screen speaker without crossing HUD',()=>{
 assert.deepEqual(place({x:300,y:300,depth:0}, {width:200,height:60}, {width:600,height:500}, []),{left:200,top:234});
 assert.equal(place({x:300,y:300,depth:0},{width:200,height:60},{width:600,height:500},[{left:190,right:410,top:200,bottom:300}]),null);
 assert.equal(place({x:300,y:300,depth:2},{width:200,height:60},{width:600,height:500},[]),null);
 assert.equal(place({x:-2,y:300,depth:0},{width:200,height:60},{width:600,height:500},[]),null);
});
