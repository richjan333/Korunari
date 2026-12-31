'use strict';
// d2ui.js – UI druhého dne: sytost, inventář, bublina s promluvou. Bez herní logiky.
// window.D2UI = { init(rootEl), set({sytost, inv:{klady,prkna,konzervy,brambory}, phase, text, why}), say(kdo, text, ms), hide() }
// Fázi a „proč“ ukazuje stávající panel mise (#objective/#hint) – D2UI je nezdvojuje.
(() => {
 let card = null, bubble = null, timer = 0, last = '', speech = null;
 const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
 // Položky s třetím prvkem true se ukazují jen tehdy, když je hráč má (aby karta na mobilu nerostla).
 const items = [['klady', 'Klády'], ['prkna', 'Prkna'], ['konzervy', 'Konzervy'], ['brambory', 'Brambory'], ['pecene', 'Pečené brambory', true], ['voda', 'Voda', true], ['osivo', 'Osivo', true], ['hrebiky', 'Hřebíky', true], ['srot', 'Šrot', true], ['plachty', 'Plachty', true], ['kabel', 'Kabel (m)', true], ['soucastky', 'Součástky', true], ['dynamo', 'Dynamo', true]];
 // ---------- zásoby základny: stálý souhrn v kartě + rozkliknutelný detail (#stocks); data dodává stocks.js, tady jen vykreslení ----------
 let panel = null, toggle = null;
 const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
 function setOpen(v, focus = false) { if (!panel) return; panel.hidden = !v; if (toggle) toggle.setAttribute('aria-expanded', v ? 'true' : 'false'); document.body.classList.toggle('stocks-open', !!v); if (focus) (v ? panel.querySelector('.d2stocks-x') : toggle)?.focus(); }
 function buildStocks(root) {
  if (panel) panel.remove();
  panel = el('section', 'd2stocks', '<div class="d2stocks-head"><h2>Zásoby základny</h2><button type="button" class="d2stocks-x" aria-label="Zavřít detail zásob">×</button></div><div class="d2stocks-body"></div>');
  panel.id = 'stocks'; panel.hidden = true; panel.setAttribute('aria-label', 'Zásoby základny'); root.append(panel);
  toggle = card.querySelector('.d2stock');
  for (const t of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'wheel']) { panel.addEventListener(t, e => e.stopPropagation()); toggle.addEventListener(t, e => e.stopPropagation()); }
  toggle.addEventListener('click', () => setOpen(panel.hidden, true));
  panel.querySelector('.d2stocks-x').addEventListener('click', () => setOpen(false, true));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && panel?.getClientRects().length) { setOpen(false, true); e.preventDefault(); e.stopPropagation(); } }, true);
 }
 function renderStocks(st) {
  if (!panel || !toggle || !st) return; toggle.hidden = false;
  toggle.querySelector('[data-k=stocksum]').textContent = `${st.summary.klady} klád · ${st.summary.prkna} prken · ${st.summary.jidlo} jídla`;
  const body = panel.querySelector('.d2stocks-body');
  body.innerHTML = `<table><caption class="sr">Zásoby podle místa uložení</caption><thead><tr><th scope="col">Surovina</th><th scope="col">U tebe</th><th scope="col">Regály</th><th scope="col">U Marty</th><th scope="col">Celkem</th></tr></thead><tbody>${st.rows.map(r => `<tr class="${r.total ? '' : 'nula'}"><th scope="row">${esc(r.name)}${r.unit === 'm' ? ' (m)' : ''}</th><td>${r.player}</td><td>${r.shelf}</td><td>${r.key === 'klady' ? r.marta : '–'}</td><td><b>${r.total}</b></td></tr>${r.shelves.length ? `<tr class="regaly"><td colspan="5">${r.shelves.map(x => `${esc(x.name)}${/^f\d+$/.test(x.id) ? ` ${esc(x.id)}` : ''}: ${x.n}${x.reserved ? ` (rezervováno ${x.reserved})` : ''}`).join(' · ')}</td></tr>` : ''}${r.key === 'prkna' ? `<tr class="regaly"><td colspan="5">Prkna: volné ${r.free} · rezervováno ${r.reserved} · nese Jirka ${r.carrying}${r.recovery ? ` · v obnovovacím zásobníku ${r.recovery}` : ''} (ks)</td></tr>` : ''}`).join('')}</tbody></table><p class="d2stocks-note">${esc(st.note)}</p>`;
 }
 const D2UI = {
  init(rootEl) {
   const root = rootEl || document.body;
   if (card) card.remove(); if (bubble) bubble.remove();
   card = el('section', 'd2card', `<div class="eyebrow">ZDRAVÍ <b data-k="hp">100 %</b></div><div class="d2bar hp"><i data-k="hpbar"></i></div><div class="eyebrow">SYTOST <b data-k="pct">100 %</b></div><div class="d2bar"><i data-k="bar"></i></div>
<div class="eyebrow">BATOH <b data-k="pack">0 / 3 kg</b></div><div class="d2bar pack"><i data-k="packbar"></i></div>
<dl>${items.map(([k, n]) => `<div><dt>${n}</dt><dd data-k="${k}">0</dd></div>`).join('')}</dl>
<button type="button" class="d2stock" aria-expanded="false" aria-controls="stocks" hidden><span class="d2stock-t">Zásoby základny</span><span class="d2stock-s" data-k="stocksum"></span></button>`);
   card.id = 'd2ui'; card.hidden = true; card.setAttribute('aria-label', 'Zdraví, sytost a inventář');
   root.append(card); buildStocks(root);
   bubble = el('p', 'd2say'); bubble.id = 'd2say'; bubble.hidden = true;
   bubble.setAttribute('role', 'status'); bubble.setAttribute('aria-live', 'polite');
   document.body.append(bubble);
  },
  set({sytost = 100, zdravi = 100, inv = {}, pack = null, stocks = null} = {}) {
   if (!card) D2UI.init();
   const pct = Math.max(0, Math.min(100, Math.round(sytost)));
   const hp = Math.max(0, Math.min(100, Math.round(zdravi)));
   const key = [hp, pct, pack && pack.load.toFixed(2), ...items.map(([k]) => inv[k] | 0), stocks ? JSON.stringify(stocks.rows) : ''].join('|');
   card.hidden = false; document.body.dataset.day = '2';
   if (key === last) return; last = key;
   card.querySelector('[data-k=pct]').textContent = pct + ' %';
   card.querySelector('[data-k=bar]').style.width = pct + '%';
   card.classList.toggle('hlad', pct <= 25);
   card.querySelector('[data-k=hp]').textContent = hp + ' %'; card.querySelector('[data-k=hpbar]').style.width = hp + '%'; card.classList.toggle('rana', hp <= 35);
  if (pack) { const over = pack.load > pack.cap + 1e-9; card.querySelector('[data-k=pack]').textContent = `${pack.load.toFixed(1).replace('.', ',')}/${pack.cap} kg${over ? ' !' : ''}`;
   card.querySelector('[data-k=packbar]').style.width = Math.min(100, pack.load / pack.cap * 100) + '%'; card.classList.toggle('pretizeny', over); }
   renderStocks(stocks);
   for (const [k, , optional] of items) { const dd = card.querySelector(`[data-k=${k}]`); dd.textContent = inv[k] | 0; if (optional) dd.parentElement.hidden = !(inv[k] | 0); }
  },
  closeStocks() { setOpen(false); },
  say(kdo, text, ms = 4200) {
   if (!bubble) D2UI.init();
   clearTimeout(timer);
   speech = null; bubble.classList.remove('world-visible');
   if (!text) { bubble.hidden = true; return; }
   bubble.replaceChildren(el('b'), document.createTextNode(text));
   bubble.firstChild.textContent = (kdo || 'Marta') + ':';
   speech = {speaker:kdo, text}; bubble.hidden = false;
   timer = setTimeout(() => { speech = null; bubble.hidden = true; bubble.classList.remove('world-visible'); }, Math.max(0, ms));
  },
  speech() { return speech; },
  worldVisible(on) { if (bubble) bubble.classList.toggle('world-visible', !!on);
  },
  hide() {
   clearTimeout(timer); last = ''; speech = null; if (bubble) bubble.classList.remove('world-visible');
   setOpen(false);
   if (card) card.hidden = true; if (bubble) bubble.hidden = true;
   delete document.body.dataset.day;
  }
 };
 window.D2UI = D2UI;
})();
