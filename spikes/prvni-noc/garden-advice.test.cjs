const test=require('node:test'),a=require('node:assert/strict'),C=require('./campaign.js'),P=require('./platforms.js');
// Plná dílna: rada nesmí poslat hráče stavět záhonek, který se nevejde, ani zakládat další návrhy, když jeden čeká na materiál.
function full(){const s={day:5,stage2:'d5day',sytost:100,level:1,x:-1,z:-1,y:3.2,flags:{},inv:{prkna:8,klady:3,hrebiky:3,konzervy:0},d2:C.fresh(),world:P.fresh()};
 Object.assign(s.d2,{freePlatforms:true,firePit:true,fuel:1,tarp:true,cover:true,saw:true,beds:true,cans:true,soil:true,stones:true,barrel:true,collector:true,dynamo:true,wheel:true,shed:true,shelf1:true,deck2:true});s.d2.marta={here:true,level:1,x:-1.2,y:3.2,z:-1};
 const w=s.world;for(const [i,[type,col,row,rot]] of [['fire',3,0,0],['saw',3,3,0],['martaCot',0,3,0],['playerCot',1,3,0],['shelf',2,4,0],['shelf',5,0,1],['barrel',3,2,0]].entries())w.items.push({id:'i'+i,type,pl:'pl1',col,row,rot});w.rev=9;return s;}
const text=s=>C.next(s)?.text||'';
test('plná dílna: rada vede k další plošině, pak k rozestavěnému návrhu a k chybějícímu materiálu',()=>{
 const s=full();a.match(text(s),/Založ další plošinu/);
 const r=P.found(s,{tree:'mid:1',y:3.2,mode:'center',w:3.5,d:3.5,link:{from:'ground',kind:'ladder'}});a.ok(r.ok,r.reason);
 a.match(text(s),/chybí prkna|Marta řeže prkna/);a.doesNotMatch(text(s),/Založ další/);
 Object.assign(s.inv,{prkna:20,klady:9});a.match(text(s),/v seznamu ji postav/);
 a.ok(P.build(s,r.id).ok);a.match(text(s),/vyber místo pro záhonek/);
});
