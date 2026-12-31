'use strict';
// platform-designer.js – UI designéru plošiny (spodní panel). Bez přístupu ke stavu hry a ke Three.js:
// platforma dodává model a callbacky, tady je jen panel, výběr a vstup.
// window.PlatformDesigner.init({root, onPick(clientX,clientY)→{col,row}|null, onPreview(cmd|null)→{ok,reason}, onApply(cmd)→{ok,reason}, onClose()})
//   → {open(model), update(model), close(), isOpen()}
// model = {deck:{id,name,cols,rows}, stock:[{type,name,count}], items:[{id,type,name,col,row,rot}], catalog:{[type]:{cells:[w,d],...}}}
// cmd = {op:'place',type,deck,col,row,rot} | {op:'move',id,col,row,rot} | {op:'remove',id}
// Zoom kamery: tlačítka +/−/⌖ (a kolečko myši, klávesy + − 0) volají onZoom(dir) a vždy vysílají window událost
// 'korunari-designer-zoom' {detail:{dir:'in'|'out'|'reset'}}, kterou zpracuje forest.js (platform.js nemusí nic zapojovat).
// close() je tichý (nevolá onClose); onClose se volá jen z Hotovo / Esc.
(() => {
 const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
 const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
 // Události, které nesmí z designéru propadnout do hry (tažení postavy apod.).
 const SWALLOW = ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'wheel', 'contextmenu'];
 const INTERACTIVE = 'button,a,input,select,textarea,summary,label,[role=button]';
 const PlatformDesigner = {
  init({root, onPick, onPreview, onApply, onClose, onZoom, onSelect} = {}) {
   root = root || document.body;
   const old = document.getElementById('designer'); if (old) old.remove();
   const panel = el('section', 'designer-panel', `<div class="designer-head"><div><div class="eyebrow">DESIGNÉR PLOŠINY</div><h2 class="designer-title"></h2></div><div class="designer-zoom" role="group" aria-label="Kamera"><button type="button" data-a="zoom-out" aria-label="Oddálit" title="Oddálit">−</button><button type="button" data-a="zoom-in" aria-label="Přiblížit" title="Přiblížit">+</button><button type="button" data-a="zoom-reset" aria-label="Obnovit kameru" title="Obnovit kameru">⌖</button></div></div>
<div class="designer-stock" role="listbox" aria-label="Sklad nábytku"></div>
<div class="designer-order" role="group" aria-label="Objednat u Marty"><b class="designer-order-title">Objednat u Marty</b><div class="designer-orderable" role="listbox" aria-label="Druhy nábytku k objednání"></div><div class="designer-orders" aria-label="Rozpracované objednávky"></div></div>
<div class="designer-roof" role="group" aria-label="Střecha plošiny"><div class="designer-roof-text"><b>Střecha</b><span class="designer-roof-state"></span></div><button type="button" data-a="roof"></button></div>
<p class="designer-legend" aria-label="Legenda mřížky"><span class="lg lg-free">zelená: sem kus jde</span><span class="lg lg-blocked">červená: pevné vybavení, kmen, průchod</span><span class="lg lg-busy">žlutá: stojí tu nábytek</span></p>
<p class="designer-help">1) Vyber kus ze skladu. 2) Klepni na plošinu. 3) Umístit. Kus na plošině (i ohniště, kozlík a regál) klepnutím přesuneš. Kamera: + / − nebo kolečko.</p><p class="designer-info"></p><p class="designer-msg" role="status" aria-live="polite"></p>
<div class="designer-actions"><button type="button" data-a="place">Umístit</button><button type="button" data-a="rotate">Otočit</button><button type="button" data-a="remove">Uklidit</button><button type="button" data-a="done" class="designer-done">Hotovo</button></div>`);
   panel.id = 'designer'; panel.hidden = true; panel.setAttribute('aria-label', 'Designér plošiny');
   root.append(panel);
   const $ = s => panel.querySelector(s), btn = a => panel.querySelector(`[data-a=${a}]`);
   let model = null, opened = false, selType = null, selId = null, cell = null, rot = 0, preview = null, orderSel = false;

   const cat = type => (model && model.catalog && model.catalog[type]) || {};
   const cellsOf = (type, r) => { const [w, d] = cat(type).cells || [1, 1]; return r % 2 ? [d, w] : [w, d]; };
   const itemById = id => model && model.items.find(i => i.id === id);
   // Pevné vybavení (fixed) má skutečný obdélník aabb [l,b,r,f] ve světě a trefuje se přesným bodem (px,pz); ostatní kusy buňkami.
   const itemAt = (col, row, pt) => model.items.find(i => { if (i.fixed && i.aabb && pt && Number.isFinite(pt.px)) return pt.px >= i.aabb[0] - .03 && pt.px <= i.aabb[2] + .03 && pt.pz >= i.aabb[1] - .03 && pt.pz <= i.aabb[3] + .03;
    if (i.fixed && i.aabb) return false; const [w, d] = cellsOf(i.type, i.rot | 0); return col >= i.col && col < i.col + w && row >= i.row && row < i.row + d; });
   const stockOf = type => model.stock.find(s => s.type === type);
   const curType = () => selId != null ? (itemById(selId) || {}).type : selType;
   const cmdFor = () => {
    if (!cell || !model) return null;
    if (selId != null) { const c = {op: 'move', id: selId, col: cell.col, row: cell.row, rot}; const it = itemById(selId); if (it && it.fixed && Number.isFinite(cell.x) && Number.isFinite(cell.z)) { c.x = cell.x; c.z = cell.z; } return c; }
    if (selType && orderSel) return {op: 'order', type: selType, deck: model.deck.id, col: cell.col, row: cell.row, rot};
    if (selType) return {op: 'place', type: selType, deck: model.deck.id, col: cell.col, row: cell.row, rot};
    return null;
   };
   const zoom = dir => { if (onZoom) onZoom(dir); window.dispatchEvent(new CustomEvent('korunari-designer-zoom', {detail: {dir}})); };
   const say = (text, kind) => { const m = $('.designer-msg'); m.textContent = text || ''; m.dataset.kind = kind || ''; };
   const runPreview = () => {
    const cmd = cmdFor();
    preview = null;
    if (!cmd) { if (onPreview) onPreview(null); return; }
    preview = (onPreview && onPreview(cmd)) || {ok: true};
    say(preview.ok ? (orderSel && selId == null ? 'Tady to jde. Stiskni Objednat u Marty: kus nejdřív vyrobí, pak sem dojde a nainstaluje ho.' : 'Tady to jde. Stiskni Umístit.') : (preview.reason || 'Sem to nejde.'), preview.ok ? 'ok' : 'bad');
   };
   const clearSel = () => { selType = null; selId = null; orderSel = false; cell = null; rot = 0; preview = null; if (onPreview) onPreview(null); };

   const render = () => {
    if (!model) return;
    $('.designer-title').textContent = model.deck.name || '';
    // sklad: karty s počtem; prázdné druhy zůstávají vidět, ale nejdou vybrat
    const box = $('.designer-stock'); box.textContent = '';
    for (const s of model.stock) {
     const [w, d] = (cat(s.type).cells || [1, 1]);
     const b = el('button', 'designer-card', `<b>${esc(s.name || s.type)}</b><span>${w}×${d}</span><i class="designer-count">×${s.count | 0}</i>`);
     b.type = 'button'; b.dataset.type = s.type; b.setAttribute('role', 'option');
     const on = selId == null && selType === s.type; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.classList.toggle('on', on);
     b.disabled = !(s.count > 0); box.append(b);
    }
    if (!model.stock.some(s => s.count > 0)) box.append(el('small', 'designer-empty', 'Sklad je prázdný. Marta může nábytek vyrobit.'));
    // objednávky u Marty: výběr druhu (karty) + rozpracované objednávky se stavem a tlačítkem Zrušit
    const ob = $('.designer-orderable'), ol = $('.designer-orders'), oBox = $('.designer-order'); ob.textContent = ''; ol.textContent = '';
    const orderable = model.orderable || [], orders = model.orders || []; oBox.hidden = !orderable.length && !orders.length && !model.orderNote;
    if (model.orderNote && !orderable.length) ob.append(el('small', 'designer-empty', esc(model.orderNote)));
    $('.designer-order-title').textContent = model.makers ? 'Objednat výrobu' : 'Objednat u Marty'; let mk = $('.designer-makers');
    if (!mk) { mk = el('div', 'designer-makers', ''); mk.setAttribute('role', 'group'); mk.setAttribute('aria-label', 'Kdo kus vyrobí'); $('.designer-order-title').after(mk); }
    mk.hidden = !model.makers; mk.innerHTML = model.makers ? '<span>Vyrobí:</span>' + model.makers.map(w => `<button type="button" data-a="maker" data-who="${esc(w.id)}" aria-pressed="${model.maker === w.id}">${esc(w.name)}</button>`).join('') : '';
    for (const o of orderable) {
     const b = el('button', 'designer-card order', `<b>${esc(o.name || o.type)}</b><span>${(cat(o.type).cells || [1, 1]).join('×')} · ${esc(o.costText || '')}</span>`);
     b.type = 'button'; b.dataset.order = o.type; b.setAttribute('role', 'option'); const on = selId == null && orderSel && selType === o.type; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.classList.toggle('on', on); ob.append(b);
    }
    for (const o of orders) { const row = el('div', 'designer-order-row', `<span>${esc(o.name || o.type)} · ${o.col + 1}, ${o.row + 1}: <i>${esc(o.status || '')}</i></span>`); const c = el('button', null, 'Zrušit'); c.type = 'button'; c.dataset.a = 'cancel-order'; c.dataset.id = o.id; row.append(c); ol.append(row); }
    const it = selId != null ? itemById(selId) : null, type = curType(), tn = it ? (it.name || it.type) : ((orderSel ? (model.orderable || []).find(o => o.type === selType) : stockOf(selType)) || {}).name || selType;
    let info;
    const empty = !model.items.length && !model.stock.some(s => s.count > 0);
    if(!type&&model.bunkOnly)info=empty?'Zadej Martě výrobu palandy (5 prken). Hotovou ji sem umístíš ze skladu.':'Vyber nebo přesuň palandu. Po zavření designéru u ní přiděl dolní a horní lůžko.';
    else if (!type) info = empty ? 'Plošina je prázdná a sklad také. Marta ti může nábytek vyrobit (Co umíš vyrobit?), pak ho tu rozmístíš.' : 'Vyber kus ze skladu, nebo klepni na položený kus. Pak klepni na plošinu.';
    else { const [w, d] = cellsOf(type, rot); info = `${it ? 'Položeno' : 'Vybráno'}: ${tn} · ${w}×${d} · otočení ${(rot % 4) * 90}°${cell ? ` · buňka ${cell.col + 1}, ${cell.row + 1}` : ' · klepni na plošinu'}${cat(type).hugsTrunk ? ' · objímá kmen: kmen musí stát v oblouku, kus se přichytí k nejbližší platné poloze' : ''}`; }
    if (onSelect) onSelect({type: it ? (it.fixed ? null : it.type) : selType, id: selId, rot, fixed: !!(it && it.fixed), order: orderSel && selId == null});
    $('.designer-info').textContent = info; $('.designer-help').hidden = !!type || empty;
    btn('place').disabled = !(cell && type && preview && preview.ok); btn('place').textContent = orderSel && selId == null ? (selType !== 'planter' && model.maker === 'jirka' ? 'Objednat u Jirky' : 'Objednat u Marty') : 'Umístit';
    btn('rotate').disabled = !type || !!(it && it.fixed && !it.rotatable);
    btn('remove').disabled = selId == null || !!(it && it.fixed);
    // střecha: stav, důvod a tlačítko (pěstební plošina ji nemá a řekne proč)
    const rf = model.roof, rb = btn('roof'), rbox = $('.designer-roof'); rbox.hidden = !rf; rb.hidden = true;
    if (rf) { $('.designer-roof-state').textContent = !rf.allowed ? rf.reason : rf.built ? (rf.part ? 'Plátěná střecha kryje část, nad kterou není patro; zbytek kryje plošina nad ní.' : 'Plátěná střecha stojí.') : (rf.canBuild ? (rf.part ? 'Bez střechy. Část kryje patro nad ní, plachta dokryje zbytek.' : 'Bez střechy. Plošinu a postel ochrání před deštěm.') : 'Bez střechy. ' + (rf.reason || ''));
     rb.hidden = !rf.allowed || rf.built; rb.textContent = rf.label || 'Postavit střechu'; rb.disabled = !rf.canBuild; rbox.dataset.state = !rf.allowed ? 'no' : rf.built ? 'built' : 'free'; }
   };

   const selectType = (type, order) => { selId = null; selType = type; orderSel = !!order; rot = 0; say(''); if (cell) runPreview(); else if (onPreview) onPreview(null); render(); };
   const pointPlatform = e => {
    if (!opened || !model) return;
    const c = onPick && onPick(e.clientX, e.clientY);
    if (!c) { say('Tam plošina nesahá.', 'bad'); return; }
    const it = itemAt(c.col, c.row, c);
    if (it && it.id !== selId) { selId = it.id; selType = null; cell = {col: it.col, row: it.row}; rot = it.rot | 0; say('Položený kus: můžeš ho přesunout, otočit, nebo uklidit.', ''); if (onPreview) onPreview(null); preview = null; render(); return; }
    if (it && !it.fixed) { cell = {col: it.col, row: it.row}; rot = it.rot | 0; preview = null; if (onPreview) onPreview(null); say(''); render(); return; }
    if (selId == null && !selType) { say('Nejdřív vyber kus ze skladu.', 'bad'); render(); return; }
    cell = {col: c.col, row: c.row, x: c.x, z: c.z}; runPreview(); render();
   };

   // --- vstup: panel kryje hru, mimo panel designér sám vybírá buňku a hra nic nedostane ---
   for (const t of SWALLOW) panel.addEventListener(t, e => e.stopPropagation());
   panel.addEventListener('click', e => {
    e.stopPropagation();
    const card = e.target.closest('.designer-card'), b = e.target.closest('[data-a]');
    if (card && !card.disabled) return selectType(card.dataset.order || card.dataset.type, !!card.dataset.order);
    if (!b || b.disabled) return;
    const a = b.dataset.a;
    if (a === 'done') return finish();
    if (a === 'zoom-in') return zoom('in'); if (a === 'zoom-out') return zoom('out'); if (a === 'zoom-reset') return zoom('reset');
    if (a === 'roof') {
     const r = (onApply && onApply({op: 'roof', deck: model.deck.id})) || {ok: true};
     say(r.ok ? 'Střecha stojí. Plátno se ukáže průsvitně, ať vidíš, co je pod ním.' : (r.reason || 'Střechu tu postavit nejde.'), r.ok ? 'ok' : 'bad'); render(); return;
    }
    if (a === 'maker') { const r = (onApply && onApply({op: 'maker', who: b.dataset.who})) || {ok: true}; say(r.maker === 'jirka' ? 'Nové objednávky vyrobí Jirka u kozlíku; nainstaluje je Marta.' : 'Nové objednávky vyrobí Marta.', 'ok'); render(); return; }
    if (a === 'rotate') { const fx = selId != null && (itemById(selId) || {}).fixed; rot = (rot + 1) % (fx ? 2 : 4); if (cell) runPreview(); render(); return; }
    if (a === 'place') {
     const cmd = cmdFor(); if (!cmd) return;
     const r = (onApply && onApply(cmd)) || {ok: true};
     if (!r.ok) { preview = r; say(r.reason || 'Tohle nejde.', 'bad'); render(); return; }
     say(cmd.op === 'order' && cmd.type === 'planter' ? (r.moved ? 'Záhonek je na novém místě.' : 'Místo pro záhonek je vybrané. Marta ho tu postaví, až bude hlína a 2 prkna, nebo ho postav sám.') : cmd.op === 'order' && cmd.maker === 'jirka' ? 'Objednáno. Jirka kus vyrobí u kozlíku, Marta ho sem pak nainstaluje; místo je zatím vyhrazené.' : cmd.op === 'order' ? 'Objednáno. Marta kus vyrobí, dojde sem a nainstaluje ho; místo je zatím vyhrazené.' : 'Hotovo, kus stojí na plošině.', 'ok'); cell = null; preview = null; rot = 0; if (onPreview) onPreview(null);
     render(); return;
    }
    if (a === 'cancel-order') { const r = (onApply && onApply({op: 'cancelOrder', id: b.dataset.id})) || {ok: true}; say(r.ok ? 'Objednávka zrušena.' : (r.reason || 'Zrušit to nejde.'), r.ok ? 'ok' : 'bad'); render(); return; }
    if (a === 'remove') {
     const r = (onApply && onApply({op: 'remove', id: selId})) || {ok: true};
     if (!r.ok) { say(r.reason || 'Tohle nejde uklidit.', 'bad'); render(); return; }
     const nm = (itemById(selId) || {}).name; clearSel(); say(`${nm || 'Kus'} je uklizený ve skladu.`, 'ok'); render();
    }
   });
   const guard = e => {
    if (!opened || panel.contains(e.target)) return;
    if (e.target.closest && e.target.closest(INTERACTIVE)) return;
    e.stopPropagation();
   };
   document.addEventListener('wheel', e => { if (!opened || panel.contains(e.target) || !e.deltaY) return; zoom(e.deltaY < 0 ? 'in' : 'out'); e.preventDefault(); }, {capture: true, passive: false});
   for (const t of SWALLOW) document.addEventListener(t, guard, true);
   document.addEventListener('click', e => {
    if (!opened || panel.contains(e.target)) return;
    if (e.target.closest && e.target.closest(INTERACTIVE)) return;
    e.stopPropagation(); pointPlatform(e);
   }, true);
   document.addEventListener('keydown', e => { if (opened && !e.ctrlKey && !e.metaKey && (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '0')) { e.stopPropagation(); zoom(e.key === '-' ? 'out' : e.key === '0' ? 'reset' : 'in'); return; } if (opened && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); finish(); } }, true);

   const finish = () => { api.close(); if (onClose) onClose(); };
   const api = {
    open(m) {
     model = m; opened = true; selType = selId = cell = null; rot = 0; preview = null; say('');
     panel.hidden = false; document.body.classList.add('designer-open'); render();
    },
    update(m) {
     if (m) model = m; if (!model) return;
     if (selId != null && !itemById(selId)) clearSel();
     if (selId == null && selType && !orderSel && !((stockOf(selType) || {}).count > 0)) clearSel();
     if (selId == null && selType && orderSel && !(model.orderable || []).some(o => o.type === selType)) clearSel();
     render();
    },
    close() {
     if (!opened) return;
     opened = false; panel.hidden = true; document.body.classList.remove('designer-open');
     selType = selId = cell = null; rot = 0; preview = null; if (onPreview) onPreview(null);
    },
    isOpen: () => opened
   };
   return api;
  }
 };
 window.PlatformDesigner = PlatformDesigner;
 if (typeof module !== 'undefined') module.exports = PlatformDesigner;
})();
