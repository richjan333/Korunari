'use strict';
// Jeden rám; hodnoty dostává z herního stavu, žádný vlastní čas ani inventář.
(() => {
 const frame=document.createElement('aside');frame.id='left-hud';frame.setAttribute('aria-label','Herní přehled');
 frame.innerHTML=`<div class="hud-rail"><div class="hud-brand"><span>Korunáři</span></div><div class="hud-scroll"><section id="settlement-status" aria-labelledby="hud-settlement-title"><h2 id="hud-settlement-title">Osada</h2><dl></dl></section></div><div class="hud-tools"></div><section id="top-status" aria-label="Stav postavy"><h2>Postava</h2></section></div>`;
 const rail=frame.querySelector('.hud-rail'),scroll=frame.querySelector('.hud-scroll'),tools=frame.querySelector('.hud-tools');
 const stats=frame.querySelector('#settlement-status dl'),bar=frame.querySelector('#top-status');
 const fields={},statFields={};
 for(const [key,name] of [['phase','Čas'],['health','Zdraví'],['food','Sytost'],['fatigue','Únava'],['pack','Batoh'],['boards','Prkna']]){
  const row=document.createElement('div');row.className='top-status-item';row.dataset.item=key;
  row.innerHTML=`<span class="top-status-label">${name}</span><b data-value="${key}"></b>`;
  fields[key]={row,value:row.lastElementChild};bar.append(row);
 }
 for(const [key,name] of [['people','Obyvatelé'],['wood','Klády'],['boards','Prkna'],['food','Jídlo (ks)'],['safety','Obrana'],['mood','Spokojenost']]){
  const row=document.createElement('div');row.className='settlement-row';row.dataset.stat=key;
  row.innerHTML=`<dt>${name}</dt><dd><b></b></dd>`;statFields[key]={row,value:row.querySelector('b')};stats.append(row);
 }
 const desktop=matchMedia('(min-width: 900px)');
 let last='',sceneLeft=0;
 const percent=n=>Number.isFinite(n)?`${Math.round(Math.max(0,Math.min(n,100)))} %`:null;
 function set({phase,health,food,fatigue,pack,boards,seconds,stock,people}){
  const timer=Number.isFinite(seconds)?` · ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`:'';
  const values={phase:phase+(desktop.matches?timer:''),health:percent(health),food:percent(food),fatigue:percent(fatigue),pack:pack?`${pack.load.toFixed(1).replace('.', ',')}/${pack.cap} kg${pack.load>pack.cap+1e-9?' !':''}`:null,boards};
  const settlement={people,wood:stock?.klady,boards:stock?.prkna,food:stock?.jidlo};
  const sig=JSON.stringify([values,settlement]);if(sig===last)return;last=sig;
  for(const [key,{row,value}] of Object.entries(fields)){
   row.hidden=values[key]==null;value.textContent=values[key]??'';
  }
  for(const [key,{row,value}] of Object.entries(statFields)){
   const v=settlement[key];value.textContent=v??'N/A';row.classList.toggle('unavailable',v==null);
  }
  document.body.classList.add('status-bar-ready');
 }
 function init({mission,nav,need,power,gear,camera}){
  document.body.append(frame);
  new ResizeObserver(()=>{sceneLeft=frame.offsetWidth;}).observe(frame);
  const origins=new Map();
  for(const node of [mission,nav,need,power,gear,camera]){
   const anchor=document.createComment(`Původní umístění: ${node.id||'mise'}`);node.before(anchor);origins.set(node,anchor);
  }
  function layout(){
   if(desktop.matches){
    frame.querySelector('.hud-brand').append(gear);
    scroll.prepend(mission);scroll.append(need,power);tools.append(camera);frame.append(nav);rail.append(bar);
   }else{
    for(const [node,anchor] of origins)anchor.after(node);
    document.body.append(bar);
   }
  }
  layout();desktop.addEventListener('change',layout);
 }
 window.TopStatus={init,set,desktop,get sceneLeft(){return sceneLeft;}};
})();
