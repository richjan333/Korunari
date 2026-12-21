'use strict';
// Pevné stromy u mýtiny. ID i body jsou součástí formátu savů: neměnit ani nepřečíslovat.
// Nejde o všechny procedurálně generované stromy a samo o sobě nepřidává lávky.
(() => {
 const entries=[['mid:0',-4.6,1],['mid:1',4.4,-1],['mid:2',-1.2,-6],['mid:3',2.6,-7.5],['mid:4',-5.2,-4.2],['mid:5',6.4,-4.4],['mid:6',-8.4,-1.6],['mid:7',.8,-11.5],['mid:8',-4.2,-10],['mid:9',5,-11],['mid:10',9.5,-7],['mid:11',-10.5,-6.5],['mid:12',8.2,2.5]];
 function fixed(){return entries.map(([id,l,d])=>({id,l,d,x:-2+.786*l+.618*d,z:-1.85-.618*l+.786*d}));}
 const api={fixed};if(typeof module!=='undefined')module.exports=api;else window.TreeRegistry=api;
})();
