'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
test('playable app loads and invokes food work and exposes assignments',()=>{
 const html=fs.readFileSync(__dirname+'/index.html','utf8'),js=fs.readFileSync(__dirname+'/platform.js','utf8');
 a.match(html,/src="food-work\.js/);
 a.match(js,/FoodWork\.step\(s,m,foodWorkContext\(m\),dt\)/);
 a.match(js,/FoodWork\.assign\(s,m\.id/);
});
