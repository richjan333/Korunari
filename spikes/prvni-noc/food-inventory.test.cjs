'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),C=require('./campaign.js');
const state=()=>({day:5,stage2:'d5day',sytost:30,inv:{},d2:{...C.fresh(),shelf1:true}});
test('gathered food can be stored, counted and retrieved with backpack limits',()=>{const s=state();s.inv.korinky=2;s.inv.maso=1;a.ok(C.pack.load(s.inv)>0);a.equal(C.stash(s,'shelf1','korinky'),2);a.equal(C.stash(s,'shelf1','maso'),1);a.equal(C.shelfContents(s,'shelf1').total,3);a.equal(C.unstash(s,'shelf1','maso'),1);a.equal(C.unstash(s,'shelf1','korinky'),2);});

test('prepared food restores fullness and cannot be consumed without need or stock',()=>{const s=state();s.inv={korinky:1,maso:1};a.deepEqual(C.eatFood(s,'korinky'),{ok:true});a.equal(s.sytost,55);a.deepEqual(C.eatFood(s,'maso'),{ok:true});a.equal(s.sytost,95);a.equal(C.eatFood(s,'maso').ok,false);a.equal(C.eatFood(s,'unknown').ok,false);});
test('food survives migration and shelf contents prevent removal',()=>{let s=state();s.inv.korinky=2;s.d2.store={shelf1:{maso:3}};s=JSON.parse(JSON.stringify(s));C.migrate(s);C.migrate(s);a.equal(s.inv.korinky,2);a.equal(C.shelfContents(s,'shelf1').maso,3);a.equal(C.shelfContents(s,'shelf1').total,3);});

test('new food is visible on shelves',()=>{a.equal(C.shelfVisual({korinky:1}).crates,1);a.equal(C.shelfVisual({maso:1}).crates,1);});
