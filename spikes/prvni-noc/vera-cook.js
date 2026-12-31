'use strict';
// Věra: práce bez rezervace a bez manipulace s batohem. Do dokončení se žádné zdroje nemění.
(() => {
 const C=typeof module!=='undefined'?require('./campaign.js'):window.Campaign, DURATION=8, RETRY=4, STALL=8;
 const retries=new WeakMap();
 // nový svět (s.world): domovská plošina je první plošina světa, kotlík je kus nábytku světa (deck = id plošiny)
 const homeDeck=s=>s?.world?(s.world.platforms[0]?.id):'workshop',pots=s=>s?.world?(s.world.items||[]).filter(i=>i.type==='cauldron').map(i=>({...i,deck:i.pl,hearth:true})):(s.d2?.furnishing?.items||[]).filter(i=>i.type==='cauldron');
 const list=(s,deck)=>{deck=deck??homeDeck(s);return C.shelves(s).filter(q=>q.deck===deck);};
 const key=q=>JSON.stringify([q.id,q.kind,q.deck,q.at||null,q.col??null,q.row??null,q.rot??null]);
 const amount=(s,id)=>s.d2?.store?.[id]?.brambory;
 const good=n=>Number.isSafeInteger(n)&&n>=0;
 // Starší uložené hry bez zavedeného kotlíku používají původní dílenské ohniště.
 const cauldronReady=s=>!s.d2.cauldronIntroduced||pots(s).some(i=>i.deck===homeDeck(s)&&i.hearth);
 // Po odebrání musí zůstat sadba v batohu nebo na existujícím dostupném regálu.
 function keepsSeed(s){if(!s?.d2?.garden)return true;let total=0;const add=st=>{for(const k of ['brambory','osivo'])if(good(st?.[k]))total=Math.min(2,total+st[k]);};add(s.inv);
  for(const q of C.shelves(s))if(C.reachable(s,q.deck))add(s.d2.store?.[q.id]);
  return total>=2;}
 const stop=(m)=>{if(m.veraWork||m.pose==='work'){m.pose='idle';m.chore=null;m.moving=false;}delete m.veraWork;};
 const postpone=(m,reason)=>{stop(m);m.veraStatus=reason;retries.set(m,RETRY);return false;};
 function find(s,id,identity,deck){return list(s,deck).find(q=>q.id===id&&key(q)===identity)||null;}
 function stationKey(s,station){if(!station)return 'legacy';const i=pots(s).find(x=>x.id===station.id&&x.deck===station.deck);return i?JSON.stringify([i.id,i.deck,i.col,i.row,i.rot,!!i.hearth]):null;}
 function stationReady(s,station){if(!station)return !!s.d2.firePit&&s.d2.fuel>0&&cauldronReady(s);const k=stationKey(s,station),i=pots(s).find(x=>x.id===station.id);return !!k&&C.reachable(s,station.deck)&&(i.hearth?!!s.d2.firePit&&s.d2.fuel>0:s.d2.cauldronFuel>0);}
 function finish(s,id,identity,station){const d=s?.d2,c=d?.community;if(!d||!c||!C.isDay(s)||!Number.isSafeInteger(s.day)||c.veraCookDay===s.day||!stationReady(s,station)||!find(s,id,identity,station?.deck))return false;
  const st=d.store?.[id],raw=st?.brambory,cooked=st?.pecene??0;if(!good(raw)||raw<1||!good(cooked)||!Number.isSafeInteger(cooked+1)||!keepsSeed(s))return false;
  st.brambory=raw-1;st.pecene=cooked+1;c.veraCookDay=s.day;return true;}
 // ctx poskytuje skutečnou navigaci; návrat false uvolní člena pro běžný denní/noční režim.
 function step(s,m,ctx,dt){if(m?.id!=='vera'||!s?.d2?.community)return false;const d=s.d2,c=d.community;
  if(!C.isDay(s)||ctx.blocked||ctx.dead){stop(m);m.veraStatus=!C.isDay(s)?'Čeká na ráno.':'Čeká, až bude moci pracovat.';return false;}
  const R=typeof module!=='undefined'?require('./roles.js'):window.Roles,role=R?.active(s,'vera');
  if(R?.cookedToday(s,'vera')||role&&!['volno','kuchyne'].includes(role)){stop(m);m.veraStatus=role==='kuchyne'?'Dnes už uvařila pro osadu.':'Dnes má jinou práci.';return false;}
  if((typeof module!=='undefined'?require('./depot.js'):window.Depot)?.sick(s,'vera')){stop(m);m.veraStatus='Stůně a odpočívá.';return false;}
  if(c.veraCookDay===s.day){stop(m);m.veraStatus='Dnes už upekla bramboru.';return false;}
  const station=ctx.station;
  if(!stationReady(s,station)){stop(m);m.veraStatus=!station&&!cauldronReady(s)?'Čeká na kotlík na ohništi.':'Čeká na zapálený kotlík a palivo.';return false;}
  if(!station&&!cauldronReady(s)){stop(m);m.veraStatus='Čeká na kotlík na ohništi.';return false;}
  const shelves=list(s,station?.deck),withFood=shelves.filter(q=>good(amount(s,q.id))&&amount(s,q.id)>0);
  if(!withFood.length){stop(m);m.veraStatus='Čeká na syrovou bramboru v regálu na plošině s kotlíkem.';return false;}
  if(!keepsSeed(s)){stop(m);m.veraStatus='Čeká: poslední bramboru je nutné zachovat na sadbu, doplň osivo nebo brambory.';return false;}
  let w=m.veraWork;
  if(w&&(!find(s,w.id,w.key,w.deck)||w.stationKey!==stationKey(s,station)||!good(amount(s,w.id))||amount(s,w.id)<1||w.day!==s.day||w.fireOrigin[0]!==ctx.fire[0]||w.fireOrigin[1]!==ctx.fire[2]||(w.phase==='cook'&&!ctx.stillSafe(m)))){stop(m);w=null;}
  if(!w){let wait=retries.get(m)||0;if(wait>0){retries.set(m,Math.max(0,wait-Math.max(0,Math.min(dt,.25))));return false;}
   const fire=ctx.fireStand(m);if(!fire)return postpone(m,'Čeká na volnou cestu k ohni.');
   for(const shelf of withFood){const stand=ctx.shelfStand(m,shelf,fire);if(!stand)continue;w=m.veraWork={day:s.day,id:shelf.id,key:key(shelf),deck:station?.deck,stationKey:stationKey(s,station),phase:'shelf',t:0,stand,fire,fireOrigin:[ctx.fire[0],ctx.fire[2]],last:[m.x,m.y||0,m.z],progress:0,stalled:0};break;}
   if(!w)return postpone(m,'Čeká na přístupný regál na plošině s kotlíkem.');}
  const target=w.phase==='shelf'?w.stand:w.fire;
  if(w.phase!=='cook'){m.veraStatus=w.phase==='shelf'?'Jde k regálu pro bramboru.':'Jde k ohni připravit bramboru.';const r=ctx.move(m,target,ctx.level??1,dt);
   if(r==='fail')return postpone(m,'Čeká na volnou cestu k regálu a ohni.');
   if(r==='arrived'){m.moving=false;m.pose='idle';w.stalled=0;w.progress=0;w.last=[m.x,m.y||0,m.z];if(w.phase==='shelf')w.phase='fire';else {w.phase='cook';w.t=0;}return true;}
   const now=[m.x,m.y||0,m.z];w.progress+=Math.hypot(now[0]-w.last[0],now[1]-w.last[1],now[2]-w.last[2]);w.last=now;
   if(w.progress>=.12){w.progress=0;w.stalled=0;}else w.stalled+=Math.max(0,Math.min(dt,.25));
   if(w.stalled>=STALL)return postpone(m,'Čeká: cesta je neprůchodná, zkusí to znovu.');return true;}
  m.pose='work';m.moving=false;m.chore='hands';m.chorePhase=(w.t%DURATION)/DURATION;m.heading=Math.atan2(ctx.fire[0]-m.x,ctx.fire[2]-m.z);m.veraStatus='Peče bramboru u ohně.';
  w.t+=Math.max(0,Math.min(dt,.25));if(w.t>=DURATION){const ok=finish(s,w.id,w.key,station);delete m.veraWork;m.pose='idle';m.chore=null;m.veraStatus=ok?'Dnes už upekla bramboru.':'Čeká: zásoby nebo oheň se změnily.';}return true;
 }
 const api={DURATION,keepsSeed,list,key,find,finish,step};if(typeof module!=='undefined')module.exports=api;else window.VeraCook=api;
})();
