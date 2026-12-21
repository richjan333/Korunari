// Kůlna je skutečná výprava hluboko v lese: vzdálenost, svět, trasa (koridor), texty, staré savy.
// node --test spikes/prvni-noc/shed-expedition.test.cjs
const {test}=require('node:test');const a=require('node:assert/strict');const C=require('./campaign.js');
const LADDER=[-1.42,0,1.66],dist=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]);
const day5=()=>({day:5,stage2:'d5day',sytost:60,zdravi:100,inv:{klady:0,prkna:4,konzervy:0,brambory:0,osivo:0,hrebiky:0,voda:0},d2:{...C.fresh(),marta:{here:true,level:2},clock:5,tarp:true,stones:true,firePit:true,fuel:1,saw:true,cover:true,beds:true,deck2:true,martaBedMoved:true,barrel:true,bucket:true}});
test('Kůlna stojí hodně daleko od žebříku (≥ 35 m) a uvnitř světa s odstupem od okraje',()=>{
 a.ok(dist(C.sites.shed,LADDER)>=35,'vzdálenost '+dist(C.sites.shed,LADDER).toFixed(1));
 const [l,b,r,f]=C.WORLD;a.ok(C.sites.shed[0]>l+3&&C.sites.shed[0]<r-3&&C.sites.shed[2]>b+3&&C.sites.shed[2]<f-3,'kůlna je ve světě s odstupem');
 for(const k of ['tarp','cans','brook'])a.ok(dist(C.sites.shed,LADDER)>dist(C.sites[k],LADDER)+8,'kůlna je mnohem dál než '+k);
});
test('Trasa výpravy: vede od žebříku ke kůlně, krátké úseky, celá uvnitř světa',()=>{
 const R=C.routes?.shed;a.ok(Array.isArray(R)&&R.length>=5,'trasa existuje');const [l,b,r,f]=C.WORLD;
 a.ok(Math.hypot(R[0][0]-LADDER[0],R[0][1]-LADDER[2])<4,'začíná u žebříku');a.ok(Math.hypot(R[R.length-1][0]-C.sites.shed[0],R[R.length-1][1]-C.sites.shed[2])<1.5,'končí u kůlny');
 for(let i=0;i<R.length;i++){a.ok(R[i][0]>l+1&&R[i][0]<r-1&&R[i][1]>b+1&&R[i][1]<f-1,'bod '+i+' ve světě');if(i)a.ok(Math.hypot(R[i][0]-R[i-1][0],R[i][1]-R[i-1][1])<=12,'úsek '+i+' ≤ 12 m');}
 const len=R.reduce((t,p,i)=>i?t+Math.hypot(p[0]-R[i-1][0],p[1]-R[i-1][1]):0,0);a.ok(len>=38&&len<=75,'délka trasy '+len.toFixed(1));
});
test('Texty průvodce, příležitosti a Marty říkají, že je kůlna daleko (ne „za padlými kmeny“)',()=>{
 const s=day5(),n=C.next(s);a.equal(n.key,'shed');a.match(n.text,/daleko/i);
 const o=C.opportunities(s).find(x=>x.id==='explore');a.match(o.detail,/daleko/i);
});
test('Staré savy: kůlna dál jde prohledat jednou, nález a podmínky beze změny; flag shed zůstane',()=>{
 const s=day5();C.migrate(s);a.equal(C.can(s,'shed'),true);a.ok(C.use(s,'shed'));a.deepEqual([s.inv.osivo,s.inv.hrebiky,s.d2.shed],[4,12,true]);a.equal(C.can(s,'shed'),false);
 const early=day5();early.day=4;early.stage2='d4day';a.equal(C.can(early,'shed'),false,'před 5. dnem ne');
});
