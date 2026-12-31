'use strict';
// Přehled zásob základny. Čistá pravidla, jen čtení: nic nemění a nic nevymýšlí.
// Počítá jen skutečný majetek: batoh/ruce hráče (s.inv), obsah skutečně stojících regálů (s.d2.store) a klády předané Martě k řezání (s.d2.stock).
// NEpočítá: d2.planks (jen počítadlo vyrobených prken – ta jsou už v inv.prkna), nábytek a dekorace ve skladu, klády na zemi v lese, pozůstatky po zrušených regálech.
// Pro vlastní stavění platí jen zásoby u hráče (usable); Martiny zakázky čerpají i z regálu u Marty (martaUsable).
(() => {
 const isNode=typeof module!=='undefined';const C=isNode?require('./campaign.js'):window.Campaign;
 const n=v=>Number.isInteger(v)&&v>0?v:0;
 const BASE=[['klady','Klády','ks'],['prkna','Prkna','ks'],['konzervy','Konzervy','ks'],['brambory','Brambory','ks']];
 const OTHER=[['pecene','Pečené brambory','ks'],['osivo','Osivo','ks'],['hrebiky','Hřebíky','ks'],['srot','Šrot','ks'],['plachty','Plachty','ks'],['soucastky','Součástky','ks'],['kabel','Kabel','m'],['voda','Voda','vědro']];
 const NOTE='Pro stavění a výrobu, kterou děláš sám, se počítají jen zásoby u tebe. Na zakázky zadané Martě použije Marta prkna, klády, hřebíky a šrot z batohu a ze zásob v Martině regálu (regál u Marty, nejdřív z něj). Regál v dílně a ostatní regály jsou zvlášť: věci z nich musíš nejdřív vzít. Klády u Marty zpracuje na prkna.';
 // Regály se zásobami: pevné regály z příběhu i regály postavené v designéru na kterékoli plošině (svět plošin).
 function shelves(s){const CC=C||globalThis.Campaign;if(!s?.world||!CC?.shelves)return [];const P=isNode?require('./platforms.js'):window.Platforms,fix={shelf1:'Regál v dílně',shelf2:'Regál u Marty'};
  return CC.shelves(s).map(q=>({id:q.id,name:fix[q.id]||`Regál (${P?.get(s,q.deck)?.name||'plošina'})`}));}
 function overview(s){const inv=s?.inv&&typeof s.inv==='object'?s.inv:{},d=s?.d2&&typeof s.d2==='object'?s.d2:{},store=d.store&&typeof d.store==='object'?d.store:{},sh=shelves(s),rows=[];
  const haul=null; // přenášení prken mezi regály (PlankDelivery) patřilo starému světu
  const mk=([key,name,unit])=>{const shelfList=sh.map(x=>({id:x.id,name:x.name,n:n(store[x.id]?.[key])})).filter(x=>x.n>0),shelf=shelfList.reduce((t,x)=>t+x.n,0),player=n(inv[key]),marta=key==='klady'?n(d.stock):0;
   const plank=key==='prkna',carrying=plank?haul?.carrying||0:0,recovery=plank?haul?.recovery||0:0,reserved=plank?haul?.reserved||0:0;
   if(reserved){const source=shelfList.find(x=>x.id===haul.order.sourceId);if(source)source.reserved=reserved;}
   return {key,name,unit,player,shelf,shelves:shelfList,marta,total:player+shelf+marta+carrying+recovery,
    ...(plank&&{reserved,carrying,recovery,free:Math.max(0,player+shelf-reserved)}),usable:player,martaUsable:(isNode?C:window.Campaign)?.martaStock?(isNode?C:window.Campaign).martaStock(s,key).have:player};};
  for(const b of BASE)rows.push(mk(b));for(const o of OTHER){const r=mk(o);if(r.total>0)rows.push(r);}
  const g=k=>rows.find(r=>r.key===k)?.total||0;
  return {rows,shelves:sh,summary:{klady:g('klady'),prkna:g('prkna'),jidlo:g('konzervy')+g('brambory')+g('pecene')},note:NOTE};}
 const api={overview,NOTE};if(isNode)module.exports=api;else window.Stocks=api;
})();
