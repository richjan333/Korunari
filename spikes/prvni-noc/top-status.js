'use strict';
// Kompaktní přehled z existujícího herního UI: žádný další herní stav ani ukládání.
(() => {
 const bar=document.createElement('section');
 bar.id='top-status';bar.setAttribute('aria-label','Základní informace o hře');
 for(const [key,label] of [['phase','Den'],['health','Zdraví'],['food','Sytost'],['pack','Batoh']]){
  const item=document.createElement('span'), name=document.createElement('span'),value=document.createElement('b');
  item.className='top-status-item';item.dataset.item=key;name.className='top-status-label';name.textContent=label;value.dataset.value=key;
  item.append(name,value);bar.append(item);
 }
 const settlement=document.createElement('section');settlement.id='settlement-status';settlement.setAttribute('aria-label','Statistiky osady');
 const heading=document.createElement('h2');heading.textContent='OSADA';settlement.append(heading);
 for(const [key,name] of [['people','Obyvatelé'],['wood','Klády'],['boards','Prkna'],['food','Jídlo'],['safety','Obrana'],['mood','Spokojenost']]){
  const row=document.createElement('div'),label=document.createElement('span'),number=document.createElement('b');row.className='settlement-row';row.dataset.stat=key;label.textContent=name;number.textContent='N/A';row.classList.add('unavailable');row.append(label,number);settlement.append(row);
 }
 document.body.append(bar,settlement);
 const value=key=>bar.querySelector(`[data-value="${key}"]`);
 const label=key=>bar.querySelector(`[data-item="${key}"] .top-status-label`);
 const text=(selector,fallback='–')=>document.querySelector(selector)?.textContent?.trim()||fallback;
 function refresh(){
  if(document.body.dataset.ready!=='1')return;
  const card=document.querySelector('#d2ui'),day2=!!card&&!card.hidden;
  value('phase').textContent=text('#phase');
  if(day2){
   value('health').textContent=text('#d2ui [data-k="hp"]');
   label('food').textContent='Sytost';value('food').textContent=text('#d2ui [data-k="pct"]');
   bar.querySelector('[data-item="pack"]').hidden=false;value('pack').textContent=text('#d2ui [data-k="pack"]');
  }else{
   const first=typeof window.firstNight==='function'?window.firstNight():null;
   value('health').textContent=first&&Number.isFinite(first.health)?Math.round(first.health)+' %':'–';
   label('food').textContent='Prkna';value('food').textContent=text('#wood');
   bar.querySelector('[data-item="pack"]').hidden=true;
  }
  const setStat=(key,v)=>{const row=settlement.querySelector(`[data-stat="${key}"]`);row.querySelector('b').textContent=v??'N/A';row.classList.toggle('unavailable',v==null);};
  const sum=day2?text('#d2ui [data-k="stocksum"]',''):'';
  const m=/^(\d+) klád · (\d+) prken · (\d+) jídla$/.exec(sum);
  setStat('wood',m?.[1]??null);setStat('boards',m?.[2]??null);setStat('food',m?.[3]??null);
  const people=day2?/Komunita\s+(\d+)\s*\/\s*(\d+)/.exec(text('#community-panel .menu-h','')):null;
  setStat('people',people?`${people[1]} / ${people[2]}`:null);
  document.body.classList.add('status-bar-ready');
 }
 refresh();setInterval(refresh,350);
})();
