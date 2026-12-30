'use strict';
// Značka cíle na plošině na stromě: cíl na stejném patře se nesmí ztratit (cesta má nula kroků).
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'platform.js'),'utf8'),from=src.indexOf(' function target2(){'),to=src.indexOf(' function nearbyActions(){',from);
const make=(level,goalLevel,steps)=>new Function('s','C','goal2','lvOf','TreeDecks','ConstructionGraph','TreeExpedition','UpperBuild','window','BL','TOP','points','atNight',
 src.slice(from,to)+';return target2();')({level,d2:{}},{isRest:()=>false},()=>[1,3.2,2],()=>goalLevel,{isLevel:l=>l>=13},{route:()=>({ok:true,steps})},{LEVEL:9,SECOND_LEVEL:10},{LEVEL:11},{TreeDecks:{isLevel:l=>l>=13}},{},[0,0,0],{},()=>false);
test('Cíl na stejné plošině na stromě má značku přímo u sebe',()=>{a.ok(from>0&&to>from);a.deepEqual(make(13,13,[]),[1,3.2,2]);});
test('Cíl na jiném patře vede k začátku první spojky',()=>{a.deepEqual(make(13,1,[{from:{pos:[5,3.2,6]}}]),[5,3.2,6]);});
