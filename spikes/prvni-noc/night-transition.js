'use strict';
// Přechod vychází pouze ze skutečné fáze hry; nemění čas, savy ani stav hráče.
(() => {
 const screen=document.createElement('div');screen.id='night-transition';screen.setAttribute('aria-hidden','true');
 const moon=document.createElement('div');moon.className='night-transition-moon';moon.setAttribute('aria-hidden','true');
 const title=document.createElement('p');title.className='night-transition-title';title.textContent='Noc v korunách';
 const subtitle=document.createElement('p');subtitle.className='night-transition-subtitle';subtitle.textContent='Les odpočívá. Přichází nové ráno.';
 screen.append(moon,title,subtitle);document.body.append(screen);
 let shown=false;
 function update(){
  const stage=document.body.dataset.stage||'';
  const active=stage==='settling'||/^d\d+rest$/.test(stage);
  if(active===shown)return;shown=active;screen.classList.toggle('visible',active);screen.setAttribute('aria-hidden',active?'false':'true');
 }
 new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['data-stage']});update();
})();
