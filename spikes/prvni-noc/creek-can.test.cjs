'use strict';
// Naplavená konzerva v potoce: od 3. dne jednou denně, i bez záhonku; dá se uložit do regálu. node creek-can.test.cjs
const {test}=require('node:test'),a=require('node:assert/strict'),C=require('./campaign.js');
const mk=(day=3,inv={})=>({day,stage2:`d${day}day`,sytost:80,zdravi:100,inv:{klady:0,prkna:0,konzervy:0,brambory:0,voda:0,osivo:0,hrebiky:0,...inv},d2:{...C.fresh(),clock:30}});
test('konzerva z potoka: jednou denně, od 3. dne, i bez záhonku',()=>{
 a.equal(C.can(mk(2),'creekCan'),false,'2. den ještě ne');
 const s=mk(3);a.ok(C.can(s,'creekCan'));a.ok(C.use(s,'creekCan'));a.equal(s.inv.konzervy,1);
 a.equal(C.can(s,'creekCan'),false,'dnes už ne');a.equal(C.use(s,'creekCan'),false);a.equal(s.inv.konzervy,1);
 s.day=4;s.stage2='d4day';a.ok(C.can(s,'creekCan'),'další den znovu');a.ok(C.use(s,'creekCan'));a.equal(s.inv.konzervy,2);
 a.ok(C.labels.creekCan.includes('1× denně'));a.ok(C.shelfItems.includes('konzervy'),'konzerva jde do regálu');
});
test('plný batoh: konzervu neunese',()=>{const s=mk(3,{konzervy:7});a.equal(C.can(s,'creekCan'),false);});
