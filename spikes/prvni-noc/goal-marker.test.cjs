'use strict';
// Značka cíle na plošině: cíl na stejném patře se nesmí ztratit; na jiné patro vede k začátku prvního přechodu.
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'platform.js'),'utf8'),from=src.indexOf(' function target2(){'),to=src.indexOf(' function nearbyActions(){',from);
const make=(level,goalLevel,plan)=>new Function('s','C','goal2','lvOf','WorldWalk','window','atNight',src.slice(from,to)+';return target2();')({level,x:0,z:0,world:{},d2:{}},{isRest:()=>false},()=>[1,3.2,2],()=>goalLevel,{plan:()=>plan},{},()=>false);
test('Cíl na stejné plošině má značku přímo u sebe',()=>{a.ok(from>0&&to>from);a.deepEqual(make(3,3,[]),[1,3.2,2]);});
test('Cíl na jiném patře vede k začátku prvního přechodu',()=>{a.deepEqual(make(3,1,[{to:[0,0]},{transit:{start:[5,3.2,6]}}]),[5,3.2,6]);a.equal(make(3,1,null),null);});
