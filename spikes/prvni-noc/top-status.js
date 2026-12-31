'use strict';
// Jeden rám; hodnoty dostává z herního stavu, žádný vlastní čas ani inventář.
(() => {
 // Drobné vlastní ikony (čárové SVG), barvu přebírají z textu.
 const ICONS={phase:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18"/>',
  health:'<path d="M12 20s-8-4.6-8-10.5C4 6.5 6 5 8 5s3.3 1.2 4 2.6C12.7 6.2 14 5 16 5s4 1.5 4 4.5C20 15.4 12 20 12 20Z"/>',
  food:'<path d="M4 11h16c0 5-3.5 8-8 8s-8-3-8-8ZM9 8c-1-1.5 1-2 0-4M14 8c-1-1.5 1-2 0-4"/>',
  fatigue:'<path d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5Z"/>',
  pack:'<path d="M7 8h10a2 2 0 0 1 2 2v10H5V10a2 2 0 0 1 2-2ZM9 8V5h6v3M8 14h8"/>',
  people:'<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 2.5-6 6-6s6 2 6 6M16 5.5a3 3 0 0 1 0 5.5M18 14.5c2 .8 3 2.6 3 5.5"/>',
  wood:'<ellipse cx="6" cy="12" rx="3" ry="5"/><path d="M6 7h12c1.7 0 3 2.2 3 5s-1.3 5-3 5H6"/>',
  boards:'<path d="M3 6h18v5H3ZM3 13h18v5H3ZM7 8.5h.01M17 15.5h.01"/>',
  nails:'<path d="M8 4h8M12 4v13l-1 4-1-4M10 8h4"/>',
  scrap:'<path d="M4 17 7 8l6-3 7 5-2 9-7 1ZM7 8l5 5 8-3M12 13l-1 7"/>',
  safety:'<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6Z"/>',
  mood:'<circle cx="12" cy="12" r="9"/><path d="M8 14c1 1.5 2.4 2 4 2s3-.5 4-2M9 9h.01M15 9h.01"/>'};
 const icon=(key,cls)=>`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[key]}</svg>`;
 const METERS=['health','food','fatigue','pack'];
 const frame=document.createElement('aside');frame.id='left-hud';frame.setAttribute('aria-label','Herní přehled');
 frame.innerHTML=`<div class="hud-rail"><div class="hud-brand"><span>Korunáři</span></div><div class="hud-scroll"><section id="settlement-status" aria-labelledby="hud-settlement-title"><h2 id="hud-settlement-title">Osada</h2><dl></dl></section></div><div class="hud-tools"></div><section id="top-status" aria-label="Stav postavy"><h2>Postava</h2></section></div>`;
 const rail=frame.querySelector('.hud-rail'),scroll=frame.querySelector('.hud-scroll'),tools=frame.querySelector('.hud-tools');
 const stats=frame.querySelector('#settlement-status dl'),bar=frame.querySelector('#top-status');
 const fields={},statFields={};
 for(const [key,name] of [['phase','Čas'],['health','Zdraví'],['food','Sytost'],['fatigue','Únava'],['pack','Batoh'],['boards','Prkna']]){
  const row=document.createElement('div');row.className='top-status-item';row.dataset.item=key;
  row.innerHTML=`${icon(key,'top-status-icon')}<span class="top-status-label">${name}</span><b data-value="${key}"></b>`+(METERS.includes(key)?'<small class="top-status-warn"></small><span class="top-status-meter" aria-hidden="true"><i></i></span>':'');
  fields[key]={row,value:row.querySelector('b')};bar.append(row);
 }
 for(const [key,name] of [['people','Obyvatelé'],['wood','Klády'],['boards','Prkna'],['nails','Hřebíky'],['scrap','Šrot'],['food','Jídlo (ks)'],['safety','Obrana'],['mood','Spokojenost']]){
  const row=document.createElement('div');row.className='settlement-row';row.dataset.stat=key;
  row.innerHTML=`<dt>${icon(key,'stat-icon')}${name}</dt><dd><b></b></dd>`;statFields[key]={row,value:row.querySelector('b')};stats.append(row);
 }
 const desktop=matchMedia('(min-width: 900px)');
 let last='',sceneLeft=0;
 const percent=n=>Number.isFinite(n)?`${Math.round(Math.max(0,Math.min(n,100)))} %`:null;
 // Ukazatel jen zrcadlí číslo vedle sebe; slabý stav má i slovo.
 function meter(key,pct,warn){const {row}=fields[key],m=row.querySelector('.top-status-meter');m.hidden=!Number.isFinite(pct);if(!m.hidden)m.firstChild.style.width=Math.max(0,Math.min(100,pct))+'%';row.querySelector('.top-status-warn').textContent=warn;row.classList.toggle('low',!!warn);}
 function set({phase,health,food,fatigue,pack,boards,seconds,stock,people,mood,safety}){
  const timer=Number.isFinite(seconds)?` · ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`:'';
  const values={phase:phase+(desktop.matches?timer:''),health:percent(health),food:percent(food),fatigue:percent(fatigue),pack:pack?`${pack.load.toFixed(1).replace('.', ',')}/${pack.cap} kg${pack.load>pack.cap+1e-9?' !':''}`:null,boards};
  const settlement={people,wood:stock?.klady,boards:stock?.prkna,nails:stock?.hrebiky,scrap:stock?.srot,food:stock?.jidlo,safety,mood:percent(mood)};
  const sig=JSON.stringify([values,settlement]);if(sig===last)return;last=sig;
  for(const [key,{row,value}] of Object.entries(fields)){
   row.hidden=values[key]==null;value.textContent=values[key]??'';
  }
  meter('health',health,health<=35?'slabé':'');meter('food',food,food<=25?'hlad':'');meter('fatigue',fatigue,fatigue>=30?'velká':'');
  meter('pack',pack?pack.load/pack.cap*100:NaN,pack&&pack.load>pack.cap+1e-9?'přetížen':'');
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
