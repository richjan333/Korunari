'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
test('playable platform wires physical meals into both resident update loops',()=>{const h=fs.readFileSync(__dirname+'/index.html','utf8'),p=fs.readFileSync(__dirname+'/platform.js','utf8');a.match(h,/src="npc-meal\.js/);a.match(p,/NpcMeal\.step\(/);a.match(p,/Com\.foodServe\(/);a.match(p,/Com\.foodEndDay\(/);a.match(p,/Com\.foodReturn\(/);});
