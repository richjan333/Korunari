'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const Meal=require('./npc-meal.js');
test('collects a real bowl, walks to a table and finishes eating',()=>{
 const actor={id:'vera'}, calls=[];
 const ctx={bowl:()=>({at:[1,2],level:0}),table:()=>({at:[3,4],level:0}),move:(m,at)=>{calls.push(at);return 'arrived'},takeBowl:()=>{calls.push('take');return true},onEaten:(m,standing)=>calls.push(standing)};
 Meal.start(actor);
 for(let i=0;i<30;i++)Meal.step(actor,ctx,1);
 assert.equal(actor.meal.phase,'done');assert.deepEqual(calls,[[1,2],'take',[3,4],false]);
});

test('blocked meal pauses without losing its bowl and survives JSON restore',()=>{
 let m={id:'a'},taken=0,eaten=0;const ctx={bowl:()=>({at:[1,2],level:0}),table:()=>null,move:()=>'arrived',takeBowl:()=>{taken++;return true},onEaten:(a,standing)=>{assert.equal(standing,true);eaten++}};
 Meal.start(m);Meal.step(m,ctx,1);m=JSON.parse(JSON.stringify(m));
 Meal.step(m,{...ctx,blocked:true},100);assert.equal(m.meal.phase,'table');assert.equal(m.meal.carrying,true);
 Meal.start(m);for(let i=0;i<20;i++)Meal.step(m,ctx,1);
 assert.equal(taken,1);assert.equal(eaten,1);assert.equal(m.meal.phase,'done');
});
test('unreachable table causes standing; unavailable serving never consumes',()=>{
 const m={},calls=[];let available=false;
 const ctx={bowl:()=>({at:[0,0],level:0}),table:()=>({at:[1,1],level:0}),move:(m,at)=>at[0]?'fail':'arrived',takeBowl:()=>available,onEaten:(m,standing)=>calls.push(standing)};
 Meal.start(m);Meal.step(m,ctx,1);assert.equal(m.meal.phase,'bowl');assert.equal(m.meal.carrying,false);
 available=true;for(let i=0;i<20;i++)Meal.step(m,ctx,1);assert.deepEqual(calls,[true]);
});
test('unreachable serving point releases actor for other work without taking food',()=>{
 const m={},ctx={bowl:()=>({at:[1,0,1],level:1}),move:()=> 'fail',takeBowl:()=>{throw Error('must not consume');}};
 Meal.start(m);assert.equal(Meal.step(m,ctx,.1),false);assert.equal(m.meal.phase,'bowl');
});
