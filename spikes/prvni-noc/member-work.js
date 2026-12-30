'use strict';
// Skutečná práce člena komunity v roli Dřevo (roles.js; bez ctx.assigned platí původní pravidlo = Jirka): sejde na zem, nasbírá klády z padlých kmenů (d.piles), donese je a složí k Martině pile (d.stock)
// nebo, když Marta/kozlík nejsou, na hromadu u dílny (s.inv.klady). Čistý modul bez scény: pohyb dělá hostitel přes ctx.move.
// Součet je zachován: kláda se z d.piles odečte ve chvíli, kdy ji člen vezme (m.carry), a připíše se až při složení; m.carry se ukládá se hrou.
// Žádné „virtuální“ ranní klády: Community.morning už pro Jirku nic nepřičítá.
// Roznášení nábytku (zakázky u Marty, campaign.js haul*): když je hotový kus ve skladu a nic jiného nenese, fázemi fetch → carry → (předání) odnese kus
// na plošinu objednávky; Marta ho potom nainstaluje. Kus je v každém okamžiku právě na jednom místě: sklad → m.haul (haul 1) → místo (haul 2) → instalace.
// Při noci/selhání cesty/zrušení jde fáze back: vrátí se k dílně a kus vrátí do skladu. Žádný kus se nevytváří ani neničí.
(() => {
 const node = typeof module !== 'undefined';
 const PHASES = ['idle', 'out', 'cut', 'drop', 'home', 'fetch', 'carry', 'back'], WORKERS = new Set(['jirka']);
 const TRIP = 2, DAY_CAP = 6, CUT = 2.2, CUT_FAST = .6, START_FRAC = .72, STOP_FRAC = .86, RAT_R = 4.2, REST = 1.4;
 const fin = Number.isFinite, int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
 // Rozdělaná práce (náklad, kus nábytku, cesta) se dokončí i po změně role.
 const busy = m => !!m && (carryOf(m) > 0 || !!m.haul || (!!m.work && m.work.ph !== 'idle'));
 const assigned = (m, ctx) => ctx?.assigned ?? isWorker(m);
 const isWorker = m => !!m && WORKERS.has(m.id);
 const validWork = w => w == null || (typeof w === 'object' && !Array.isArray(w) && PHASES.includes(w.ph) && (w.pile == null || int(w.pile, 0, 31)) && int(w.today ?? 0, 0, DAY_CAP) && int(w.day ?? 0, 0, 99) && (w.t == null || (fin(w.t) && w.t >= 0 && w.t <= 30)));
 const carryOf = m => (int(m?.carry, 0, TRIP) ? m.carry : 0);
 function ensure(s, m) { if (!validWork(m.work) || m.work == null) m.work = {ph: 'idle', pile: null, today: 0, day: s.day, t: 0}; const w = m.work;
  if (w.day !== s.day) { w.day = s.day; w.today = 0; w.skip = null; }
  if (!int(m.carry ?? 0, 0, TRIP)) m.carry = 0; if (m.carry == null) m.carry = 0; return w; }
 // Hromady k dispozici: neprázdné, dnes nevyloučené, bez krysy poblíž; nejbližší k patě žebříku.
 function pickPile(s, ctx, from) { const d = s.d2, skip = ctx.skipOf ? ctx.skipOf() : null; let best = null, bd = 1e9;
  ctx.logs.forEach((p, i) => { if (!(d.piles?.[i] > 0) || (skip && skip[i] === s.day) || ctx.ratNear(p[0], p[2], RAT_R)) return; const dd = Math.hypot(p[0] - from[0], p[2] - from[2]); if (dd < bd) { bd = dd; best = i; } });
  return best; }
 function deliver(s, m, ctx) { const d = s.d2, n = carryOf(m); if (!n) return 0;
  if (d.marta?.here && d.saw && Number.isFinite(d.stock)) { d.stock += n; if (ctx.collaborate) ctx.collaborate(s); }
  else { s.inv.klady = (s.inv.klady || 0) + n; }
  m.carry = 0; return n; }
 function abort(w, ph, s, mark) { if (mark != null && w.pile != null) { w.skip = w.skip || {}; w.skip[w.pile] = s.day; } w.ph = ph; w.t = 0; }
 // Vrací true, když člen tento tick řídí práce (pohyb/pose už nastaveny). false = nechat běžné chování (postel, bloumání).
 function step(s, m, ctx, dt) {
  const d = s.d2; if (!d || !(assigned(m, ctx) || busy(m))) return false; const cap = int(ctx.cap, 0, DAY_CAP) ? ctx.cap : DAY_CAP, w = ensure(s, m), N = ctx.night, late = ctx.dayFrac >= STOP_FRAC;
  const day = !N && !late && !ctx.dead && !ctx.blocked, work = day && assigned(m, ctx);
  const skip = () => w.skip || null; ctx.skipOf = skip;
  if (m.haul && ctx.haul && !ctx.haul.holds(s, m.haul.id)) delete m.haul; // objednávka zrušena/předána jinak: ruce jsou prázdné (kus už je ve skladu)
  if (m.level !== 0 && !['drop', 'idle', 'carry', 'back', 'fetch'].includes(w.ph)) w.ph = 'idle'; // po načtení/přesunu na palubě nezůstane „venku“
  // dokončování uprostřed cesty: noc, večer, krysa → vrať se (náklad se nikdy nezahodí)
  if (w.ph === 'out' || w.ph === 'cut') { const p = ctx.logs[w.pile], back = carryOf(m) ? 'drop' : 'home';
   if (!p || !work) abort(w, back, s, null);
   else if (ctx.ratNear(p[0], p[2], RAT_R) || (w.ph === 'out' && !(d.piles?.[w.pile] > 0))) abort(w, back, s, 1); }
  if (w.ph === 'idle') {
   if (carryOf(m) && day) w.ph = 'drop';
   else if (m.haul) w.ph = work ? 'carry' : 'back';
   else if (work && !(w.rest > 0) && ctx.haul && (w.order = ctx.haul.candidate(s)?.id)) w.ph = 'fetch';
   else if (work && ctx.dayFrac < START_FRAC && w.today < cap && !(w.rest > 0)) { const i = m.level === 0 ? pickPile(s, ctx, [m.x, 0, m.z]) : pickPile(s, ctx, ctx.foot); if (i != null) { w.pile = i; w.ph = 'out'; w.t = 0; } }
   if (w.rest > 0) w.rest = Math.max(0, w.rest - dt);
   if (w.ph === 'idle') { if (m.level === 0) w.ph = 'home'; else return false; } }
  if (w.ph === 'home') { if (m.level !== 0) { w.ph = 'idle'; return false; }
   const r = ctx.move(m, [ctx.foot[0], 0, ctx.foot[2]], 0, dt); if (r === 'moving') { m.pose = 'idle'; return true; } w.ph = 'idle'; return false; }
  if (w.ph === 'out') { const p = ctx.logs[w.pile], tg = ctx.approach(w.pile), r = tg ? ctx.move(m, [tg[0], 0, tg[1]], 0, dt) : 'fail';
   if (r === 'fail') { abort(w, carryOf(m) ? 'drop' : 'home', s, 1); return true; }
   if (r === 'arrived') { w.ph = 'cut'; w.t = 0; m.heading = Math.atan2(p[0] - m.x, p[2] - m.z); m.moving = false; } m.pose = 'idle'; return true; }
  if (w.ph === 'cut') { const p = ctx.logs[w.pile]; m.moving = false; m.pose = 'pick'; m.heading = Math.atan2(p[0] - m.x, p[2] - m.z);
   w.t += dt; if (w.t >= (ctx.fast ? CUT_FAST : CUT)) { w.t = 0;
    if (d.piles[w.pile] > 0 && carryOf(m) < TRIP && w.today < cap) { d.piles[w.pile]--; m.carry = carryOf(m) + 1; w.today++; } }
   if (carryOf(m) >= TRIP || w.today >= cap || !(d.piles[w.pile] > 0)) abort(w, carryOf(m) ? 'drop' : 'home', s, null);
   return true; }
  if (w.ph === 'drop') { // zpět nahoru a složit náklad; bez nákladu rovnou domů
   if (!carryOf(m)) { w.ph = 'home'; return step(s, m, ctx, dt); }
   const tg = ctx.dropSite(); if (!tg) { w.ph = 'idle'; return m.level === 0; }
   const r = ctx.move(m, [tg[0], tg[1], tg[2]], ctx.deckLevel, dt);
   if (r === 'arrived' && m.level === ctx.deckLevel) { const n = deliver(s, m, ctx); if (n && ctx.onDeliver) ctx.onDeliver(n); w.ph = 'idle'; w.rest = REST; m.moving = false; m.pose = 'idle'; return true; }
   if (r === 'fail') { w.ph = 'idle'; return m.level === 0; }
   m.pose = 'idle'; return true; }
  // roznášení: do dílny pro hotový kus
  if (w.ph === 'fetch') { const tg = work ? ctx.dropSite() : null; if (!tg) { w.ph = 'idle'; return m.level === 0; }
   const r = ctx.move(m, [tg[0], tg[1], tg[2]], ctx.deckLevel, dt);
   if (r === 'arrived' && m.level === ctx.deckLevel) { const h = ctx.haul.take(s, w.order); w.ph = 'idle'; m.moving = false; m.pose = 'idle'; if (h) { m.haul = h; w.ph = 'carry'; } else w.rest = REST; return true; }
   if (r === 'fail') { if (ctx.haul.refuse) ctx.haul.refuse(s, w.order); w.ph = 'idle'; w.rest = REST; return m.level === 0; }
   m.pose = 'idle'; return true; }
  // s kusem na místo objednávky; předání uloží kus na plošinu (Marta ho pak instaluje)
  if (w.ph === 'carry') { const h = m.haul; if (!h || !ctx.haul.holds(s, h.id)) { delete m.haul; w.ph = 'idle'; return m.level === 0; }
   const site = work ? ctx.haul.site(s, h.id) : null, stand = site ? (ctx.standAt ? ctx.standAt(site) : [site.x, site.y, site.z]) : null;
   if (!work) w.ph = 'back'; else if (!stand) { w.ph = 'back'; w.refuse = 1; }
   else { const r = ctx.move(m, stand, site.level, dt);
    if (r === 'arrived' && m.level === site.level) { if (ctx.haul.deliver(s, h.id)) { delete m.haul; if (ctx.onHaul) ctx.onHaul(site); w.ph = 'idle'; w.rest = REST; } else w.ph = 'back'; m.moving = false; m.pose = 'idle'; return true; }
    if (r === 'fail') { w.ph = 'back'; w.refuse = 1; } else { m.pose = 'idle'; return true; } } }
  // zpět k dílně a kus vrátit do skladu (noc, nedostupná cesta); při selhání i návratu se kus vrátí hned, aby se nikdy neztratil
  if (w.ph === 'back') { const h = m.haul; if (!h || !ctx.haul.holds(s, h.id)) { delete m.haul; w.ph = 'idle'; return m.level === 0; }
   const tg = ctx.dropSite(), r = tg ? ctx.move(m, [tg[0], tg[1], tg[2]], ctx.deckLevel, dt) : 'fail';
   if (r === 'fail' || (r === 'arrived' && m.level === ctx.deckLevel)) { ctx.haul.giveBack(s, h.id, !!w.refuse); delete m.haul; w.refuse = 0; w.ph = 'idle'; w.rest = REST; m.moving = false; m.pose = 'idle'; return true; }
   m.pose = 'idle'; return true; }
  return false; }
 // Může teď Jirka převzít/nést kus? (Marta s instalací počká jen tehdy, když ano.)
 function available(s, m, ctx) { if (!assigned(m, ctx) || !ctx.haul) return false; const w = m.work;
  return !ctx.night && ctx.dayFrac < STOP_FRAC && !ctx.dead && !ctx.blocked && m.pose !== 'sleep' && !Array.isArray(m.idleWake) && !m.carry && !(w && w.ph === 'back'); }
 // Migrace uložené hry: neplatný náklad/stav se zahodí; náklad se NIKDY nepřipisuje (jen se buď ponechá, nebo vrátí do hromady jednou).
 function migrate(s, C) { const members = s?.d2?.community?.members; if (!Array.isArray(members)) { if (C && C.haulReconcile) C.haulReconcile(s); return; }
  const nPiles = Array.isArray(s.d2.piles) ? s.d2.piles.length : 0;
  for (const m of members) { if (!m || typeof m !== 'object') continue;
   if (m.carry != null && !int(m.carry, 0, TRIP)) { const bad = m.carry; delete m.carry; if (Number.isFinite(bad) && Number.isInteger(bad) && bad > TRIP && bad < 1e6) m.carry = TRIP; }
   if (m.work != null && (!validWork(m.work) || (m.work.pile != null && m.work.pile >= nPiles))) delete m.work;
   if (m.work && m.work.ph === 'fetch') m.work.ph = 'idle'; // nic se ještě nevzalo
   if (m.work && m.level !== 0 && !['drop', 'idle', 'carry', 'back'].includes(m.work.ph)) m.work.ph = 'idle'; }
  if (C && C.haulReconcile) C.haulReconcile(s); } // nosič ↔ objednávka: nikdy neosiřelý kus, nikdy dva nosiči
 const api = {busy, PHASES, TRIP, DAY_CAP, CUT, CUT_FAST, START_FRAC, STOP_FRAC, RAT_R, isWorker, validWork, carryOf, ensure, deliver, pickPile, step, available, migrate};
 if (node) module.exports = api; else window.MemberWork = api;
})();
