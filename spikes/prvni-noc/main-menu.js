'use strict';
// Hlavní menu nad živou scénou. Samo nic neukládá ani nemaže: jen čte přes SaveStore a volá předané akce hry.
(() => {
 // Kam se po načtení stránky jde: ?den=N a ?menu=0 rovnou do hry, ?menu=nova rovnou do úvodu, jinak menu.
 const entry = qs => qs.has('den') || qs.get('menu') === '0' ? 'hra' : qs.get('menu') === 'nova' ? 'uvod' : 'menu';
 const newGameUrl = href => { const u = new URL(href); u.searchParams.delete('den'); u.searchParams.delete('noc'); u.searchParams.set('menu', 'nova'); return u.toString(); };
 const cleanUrl = href => { const u = new URL(href); u.searchParams.delete('menu'); return u.toString(); };
 // Pokračuje se z novějšího platného uložení; při shodě nebo bez časů má přednost ruční.
 function pickSave(store) { const m = store.loadManual(), a = store.loadAuto(), t = r => Number.isFinite(r.savedAt) ? r.savedAt : -1;
  const wrap = (r, kind) => ({kind, day: r.payload.state.day, savedAt: r.savedAt ?? null, payload: r.payload, fromBackup: !!r.fromBackup});
  if (m.ok && a.ok) return t(a) > t(m) ? wrap(a, 'auto') : wrap(m, 'manual');
  return m.ok ? wrap(m, 'manual') : a.ok ? wrap(a, 'auto') : null; }
 const api = {entry, newGameUrl, cleanUrl, pickSave};
 if (typeof module !== 'undefined') { module.exports = api; return; }

 let root = null, o = null, opened = false, asking = false;
 const $ = q => root.querySelector(q), settingsOpen = () => !document.getElementById('settings').hidden;
 const buttons = () => [...root.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled);
 function build() {
  root = document.createElement('section'); root.id = 'main-menu'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'mm-title');
  root.innerHTML = `<div class="mm-board"><h1 id="mm-title">Korunáři</h1><p class="mm-sub">Dole už není bezpečno.</p>
<nav class="mm-list" aria-label="Hlavní menu"><button type="button" data-mm="resume">Zpět do hry</button><button type="button" data-mm="continue"><span>Pokračovat</span><small></small></button><button type="button" data-mm="new">Nová hra</button><button type="button" data-mm="settings">Nastavení</button></nav>
<div class="mm-ask" role="alertdialog" aria-labelledby="mm-ask-t" hidden><p id="mm-ask-t"></p><button type="button" data-mm="yes">Začít novou hru</button><button type="button" data-mm="no">Zpět</button></div>
<p class="mm-msg" role="status"></p><p class="mm-help">Šipky a Enter, nebo myš</p></div>`;
  document.body.append(root);
  root.addEventListener('click', e => { const b = e.target.closest('[data-mm]'); if (b) act(b.dataset.mm); });
  addEventListener('keydown', key, true); }
 function key(e) { if (!opened || settingsOpen() || e.defaultPrevented) return; e.stopPropagation(); // hra pod menu klávesy nedostane
  const list = buttons(), at = list.indexOf(document.activeElement), go = n => { e.preventDefault(); list[(n + list.length) % list.length]?.focus(); };
  if (e.code === 'ArrowDown' || (e.code === 'Tab' && !e.shiftKey)) go(at + 1); else if (e.code === 'ArrowUp' || e.code === 'Tab') go(at < 0 ? -1 : at - 1);
  else if (e.code === 'Home') go(0); else if (e.code === 'End') go(-1);
  else if (e.code === 'Escape') { e.preventDefault(); if (asking) ask(false); else if (o.canResume()) close(); } }
 function ask(v) { asking = v; $('.mm-list').hidden = v; $('.mm-ask').hidden = !v; if (v) { const p = o.canResume();
   $('#mm-ask-t').textContent = `Opravdu začít znovu od prvního dne? ${p ? 'Neuložený postup rozehrané hry se ztratí. ' : ''}Uložená hra zůstane, dokud ji nepřepíše další uložení.`; $('[data-mm=no]').focus(); }
  else $('[data-mm=new]').focus(); }
 function refresh() { const save = pickSave(o.store), c = $('[data-mm=continue]'), r = $('[data-mm=resume]'), when = save?.savedAt ? ' · ' + new Date(save.savedAt).toLocaleString('cs-CZ', {day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit'}) : '';
  r.hidden = !o.canResume(); c.hidden = !save; if (save) { c.querySelector('span').textContent = r.hidden ? 'Pokračovat' : 'Načíst uloženou hru'; c.querySelector('small').textContent = `Den ${save.day} · ${save.kind === 'auto' ? 'autosave' : 'ruční uložení'}${when}`; }
  return save; }
 function act(k) { const msg = $('.mm-msg'); msg.textContent = '';
  if (k === 'resume') close();
  else if (k === 'continue') { const s = pickSave(o.store); if (s && o.load(s) !== false) close(); else { refresh(); msg.textContent = 'Uloženou hru nelze načíst. Uložená data zůstala beze změny.'; buttons()[0].focus(); } }
  else if (k === 'new') { if (pickSave(o.store) || o.canResume()) ask(true); else start(); }
  else if (k === 'yes') start(); else if (k === 'no') ask(false);
  else if (k === 'settings') o.openSettings(); }
 function start() { close(); o.newGame(); }
 function open() { if (opened) return; opened = true; asking = false; root.hidden = false; $('.mm-list').hidden = false; $('.mm-ask').hidden = true; $('.mm-msg').textContent = ''; refresh(); document.body.classList.add('menu-open'); buttons()[0].focus(); }
 function close() { opened = false; root.hidden = true; document.body.classList.remove('menu-open'); document.activeElement?.blur?.(); }
 // o = {store, canResume(), load(save), newGame(), openSettings()}
 function init(opts) { o = opts; if (!root) build();
  const b = document.createElement('button'); b.type = 'button'; b.id = 'toMenu'; b.textContent = 'Hlavní menu'; const x = document.getElementById('settingsClose'); x.before(b); b.onclick = () => { x.click(); open(); }; }
 window.MainMenu = {...api, init, open, isOpen: () => opened, focusSettings: () => $('[data-mm=settings]').focus()};
})();
