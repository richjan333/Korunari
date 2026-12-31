'use strict';
// wires-ui.js – panel editoru kabelů (spodní lišta). Bez přístupu ke stavu hry a ke Three.js: platforma dává svorky, promítání a pravidla.
// WiresUI.init({root, host}) → {open(), close(), isOpen(), refresh(), state()}
// host = {terminals()→[{id,label,pos}], project(pos)→[x,y]|null, check(a,b)→{ok,reason,length,cost,points}, connect(a,b)→{ok,reason}, list()→[{id,text,cost}],
//   disconnect(id)→{ok,reason}, stock()→metry kabelu, status()→text o napájení, markers(m[],preview|null), onOpen(), onClose()}
// Postup: klepni na první svorku (zlatá koule) → na druhou → náhled kabelu (zelený = jde, červený = nejde) s délkou a cenou → „Natáhnout kabel“. „Zrušit výběr“, Esc, „Hotovo“.
(() => {
 const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
 const SWALLOW = ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'wheel', 'contextmenu'];
 const INTERACTIVE = 'button,a,input,select,textarea,summary,label,[role=button]';
 const PICK_PX = 40;
 window.WiresUI = {init({root, host, id = 'wires', ui = {}}) {
  root = root || document.body; const old = document.getElementById(id); if (old) old.remove();
  const panel = document.createElement('section'); panel.id = id; panel.hidden = true; panel.setAttribute('aria-label', ui.aria || 'Editor kabelů');
  panel.innerHTML = `<div class="wires-head"><div><div class="eyebrow">${ui.eyebrow || 'KABELY'}</div><h2 class="wires-title">${ui.title || 'Zapojení světla'}</h2></div><div class="wires-stock" aria-live="polite"></div></div>
<details class="wires-power"><summary class="wires-status"></summary><p class="wires-detail"></p></details><p class="wires-help">${ui.help || 'Vyber dvě místa tlačítky nebo klepnutím na tečky ve scéně a potvrď. Na delší vzdálenost veď kabel přes mezikotvu.'}</p>
<div class="wires-terms" role="group" aria-label="Místa pro připojení kabelu"></div>
<p class="wires-info" role="status" aria-live="polite"></p><div class="wires-list" role="list" aria-label="Natažené kabely"></div>
<div class="wires-actions"><button type="button" data-wa="connect" disabled>${ui.connect || 'Natáhnout kabel'}</button><button type="button" data-wa="clear" disabled>Zrušit výběr</button>${host.frame ? '<button type="button" data-wa="frame" class="wires-frame">Záběr: plošiny</button>' : ''}<button type="button" data-wa="done" class="wires-done">Hotovo</button></div>`;
  root.append(panel);
  const $ = s => panel.querySelector(s); let opened = false, A = null, B = null, hover = null, terms = [], pv = null;
  for (const t of SWALLOW) panel.addEventListener(t, e => e.stopPropagation());
  const labelOf = id => (terms.find(t => t.id === id) || {}).label || id;
  function nearest(cx, cy) { let best = null, bd = PICK_PX; for (const t of terms) { const p = host.project(t.pos); if (!p) continue; const r = document.getElementById('stage')?.getBoundingClientRect?.() || {left: 0, top: 0}; const d = Math.hypot(p[0] + (r.left || 0) - cx, p[1] + (r.top || 0) - cy); if (d < bd) { bd = d; best = t; } } return best; }
  function nearby(cx, cy, radius) { const r = document.getElementById('stage')?.getBoundingClientRect?.() || {left: 0, top: 0}; return terms.filter(t => { const p = host.project(t.pos); return p && Math.hypot(p[0] + (r.left || 0) - cx, p[1] + (r.top || 0) - cy) < radius; }); }
  function pick(id) { if (!A) A = id; else if (id === A) { A = B = null; } else if (B === id) { B = null; } else B = id; render(); }
  function render() {
   terms = host.terminals(); pv = A && B ? host.check(A, B) : null;
   $('.wires-stock').textContent = host.stockLine ? host.stockLine() : `Kabel: ${host.stock()} m`; const st = host.status(); $('.wires-status').textContent = st.line; $('.wires-detail').textContent = st.detail;
   const box = $('.wires-terms'), html = terms.map(t => `<button type="button" data-t="${esc(t.id)}" class="${esc(t.kind)}" aria-pressed="${t.id === A || t.id === B}">${esc(t.label)}</button>`).join('');
   if (box._html !== html) { const f = box.contains(document.activeElement) ? document.activeElement.dataset.t : null; box._html = html; box.innerHTML = html; if (f) [...box.children].find(x => x.dataset.t === f)?.focus(); }
   const info = $('.wires-info');
   info.className = 'wires-info' + (pv ? (pv.ok ? ' ok' : ' bad') : '');
   info.textContent = !A ? (hover ? `Ukazuješ na: ${labelOf(hover)}. Klepnutím ji vybereš.` : (ui.pick || 'Odkud má kabel vést?')) : !B ? `Vybráno: ${labelOf(A)}. Kam má kabel vést?` : pv.ok ? (host.infoOk ? host.infoOk(A, B, pv, labelOf) : `${labelOf(A)} ↔ ${labelOf(B)}: ${pv.length.toFixed(1)} m, spotřebuje ${pv.cost} m kabelu (zbyde ${host.stock() - pv.cost} m).`) : (host.infoBad ? host.infoBad(A, B, pv, labelOf) : pv.reason);
   $('[data-wa=connect]').disabled = !(pv && pv.ok); $('[data-wa=connect]').textContent = pv && pv.ok ? (host.connectLabel ? host.connectLabel(pv) : `Natáhnout kabel (${pv.cost} m)`) : (ui.connect || 'Natáhnout kabel'); $('[data-wa=clear]').disabled = !A;
   const list = $('.wires-list'); const items = host.list();
   list.innerHTML = items.length ? items.map(w => `<div class="wires-row" role="listitem"><span>${esc(w.text)}</span><button type="button" data-w="${esc(w.id)}">${esc(w.btn || `Odpojit (vrátí ${w.cost} m)`)}</button></div>`).join('') : `<div class="wires-row empty">${ui.empty || 'Zatím žádný kabel.'}</div>`;
   host.markers(terms.map(t => ({id: t.id, pos: t.pos, kind: t.kind, sel: t.id === A || t.id === B, hover: t.id === hover})), pv && pv.points ? {points: pv.points, ok: pv.ok, r: ui.previewR} : null);
  }
  panel.addEventListener('click', e => {
   const b = e.target.closest && e.target.closest('button'); if (!b) return;
   if (b.dataset.w) { const r = host.disconnect(b.dataset.w); render(); if (!r.ok) $('.wires-info').textContent = r.reason; else $('.wires-info').textContent = r.text || 'Kabel je odpojený a materiál se vrátil do batohu.'; return; }
   if (b.dataset.t) { pick(b.dataset.t); return; }
   const a = b.dataset.wa;
   if (a === 'clear') { A = B = null; render(); }
   else if (a === 'frame') { const m = host.frame(); b.textContent = m === 'all' ? 'Záběr: vše' : 'Záběr: plošiny'; render(); }
   else if (a === 'connect') { const r = host.connect(A, B); const ok = r && r.ok, cont = ok && (terms.find(t => t.id === B) || {}).kind === 'junction'; const nextA = cont ? B : null; const msg = ok ? (host.builtMsg ? host.builtMsg(r) : `Kabel natažen (${r.cost} m).${cont ? ' Trasa pokračuje z ' + labelOf(B) + ': vyber další svorku.' : ''}`) : (r && r.reason) || 'Nejde to.'; A = nextA; B = null; render(); $('.wires-info').textContent = msg; $('.wires-info').className = 'wires-info ' + (ok ? 'ok' : 'bad'); }
   else if (a === 'done') api.close(true);
  });
  const guard = e => { if (!opened || panel.contains(e.target)) return; if (e.target.closest && e.target.closest(INTERACTIVE)) return; e.stopPropagation(); };
  for (const t of SWALLOW) document.addEventListener(t, guard, true);
  document.addEventListener('pointermove', e => { if (!opened || e.pointerType === 'touch') return; const over = panel.contains(e.target), t = over ? null : nearest(e.clientX, e.clientY), chip = over && e.target.closest('[data-t]'), id = chip ? chip.dataset.t : t ? t.id : null; if (id !== hover) { hover = id; render(); } }, true);
  document.addEventListener('click', e => {
   if (!opened || panel.contains(e.target)) return; if (e.target.closest && e.target.closest(INTERACTIVE)) return; e.stopPropagation();
   const t = nearest(e.clientX, e.clientY);
   if (t && host.disambiguate) { const choices = nearby(e.clientX, e.clientY, 24); if (choices.length > 1) { host.disambiguate(choices); return; } }
   if (!t) { A = B = null; render(); return; }
   pick(t.id);
  }, true);
  document.addEventListener('keydown', e => { if (opened && e.key === 'Escape') { e.stopPropagation(); if (A) { A = B = null; render(); } else api.close(true); } }, true);
  const api = {
   open() { opened = true; A = B = hover = null; panel.hidden = false; document.body.classList.add('wires-open'); const m = host.onOpen && host.onOpen(), fb = panel.querySelector('[data-wa=frame]'); if (fb) fb.textContent = m === 'all' ? 'Záběr: vše' : 'Záběr: plošiny'; render(); },
   close(notify) { if (!opened) return; opened = false; A = B = hover = null; panel.hidden = true; document.body.classList.remove('wires-open'); host.markers([], null); if (notify && host.onClose) host.onClose(); },
   set(a, b) { if (!opened) return; const ok = id => id == null || terms.some(t => t.id === id); if (!ok(a) || !ok(b)) return; A = a || null; B = A && b && b !== A ? b : null; render(); },
   isOpen: () => opened, refresh: render, state: () => ({opened, A, B, hover, preview: pv && {ok: pv.ok, cost: pv.cost, length: pv.length, reason: pv.reason}})
  };
  return api;
 }};
})();
