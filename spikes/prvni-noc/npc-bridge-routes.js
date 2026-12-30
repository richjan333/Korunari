'use strict';
// Navigace přijatých členů komunity přes STÁVAJÍCÍ postavené lávky (long-bridge.js + spans.js). Čistý modul bez zápisů do savu a bez závislosti na scéně:
// počítá graf pater (žebříky z base-layout + reálné lávky), cestu, 3D polohu na prověšeném oblouku a bezpečné přerušení při zmizelé lávce.
// ZATÍM NENÍ ZAPOJENO DO HRY (platform.js/day2-scene.js ho nevolají) – lidé po lávkách nechodí, dokud integrace nepoužije API níže. Nepoužívá hráčovo upperClimb.
// Minimální integrace (viz npc-bridge-routes.test.cjs): R.route(s,m.level,cílovéPatro) → kroky {type:'ladder'|'bridge'}; žebříky dál řeší martaGo, lávku vede
// m.bridge=R.start(s,krok) + každý snímek R.step(s,m.bridge,dt,rychlost) (pozici/heading zapisuje do m, po done m.level=výsledek.level, m.bridge=null);
// R.canStart(ctx) před zahájením; R.occupied(s) v kontrole odebrání lávky; R.sanitize(s,m) po načtení hry.
(() => {
 const isNode = typeof module !== 'undefined', req = (n, w) => isNode ? require(n) : window[w];
 const BL = req('./base-layout.js', 'BaseLayout'), BG = req('./bridge-geometry.js', 'BridgeGeometry'), LB = req('./long-bridge.js', 'LongBridge'), SP = req('./spans.js', 'Spans'), FL = req('./floors.js', 'Floors');
 const STEPS = 48, EPS = .06, GATE_LEVEL = 0;
 // Váhy cesty v „metrech chůze“: přestup žebříkem ≈ 1,55 s šplhu × 1,65 m/s + doba dojití po palubě; postavená lávka se záměrně upřednostňuje (BRIDGE_FACTOR < 1),
 // protože jinak by se nová lávka při kratší objížďce žebříky nikdy nepoužila. Je to herní ladění, ne měření.
 const LADDER_COST = 2.6 + 3, BRIDGE_FACTOR = .6;
 const fin = Number.isFinite, p3 = p => Array.isArray(p) && p.length === 3 && p.every(fin);
 const hz = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]);
 const built = (s, d) => (!d.key || !!s.d2[d.key]) && (d.id !== 'marta' || s.day >= 3) && (d.id !== 'player' || !!s.d2.playerDeck);
 function builtLevels(s) { const out = new Set([GATE_LEVEL]); for (const d of BL.list) if (built(s, d)) out.add(d.level); return out; }
 // Tabulka oblouku podle délky (stejná geometrie jako Spans.arc a vizuál lávky): konce přesně na přístavních bodech.
 function table(a, b, sag) {
  const g = BG.create(a, b, sag, .7), pts = Array.from({length: STEPS + 1}, (_, i) => g.point(i / STEPS)); pts[0] = a.slice(); pts[STEPS] = b.slice();
  const cum = [0]; for (let i = 1; i <= STEPS; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  return {pts, cum, length: cum[STEPS]};
 }
 function deckY(s, level) { const d = BL.byLevel[level]; if (d) return d.y; const F = FL && FL.active ? FL.active(s) : null; return F && F.level === level ? F.y : null; }
 // Reálně dokončené a platné lávky; vadné záznamy se tiše vynechají (nikdy se nepřipíše fiktivní trať).
 function bridges(s) {
  const out = []; if (!s?.d2) return out; const lv = builtLevels(s), F = FL && FL.active ? FL.active(s) : null; if (F) lv.add(F.level);
  const L = s.d2.longBridge;
  if (L && L.version === 1 && L.prkna === LB.COST.prkna && s.d2.deck2 && s.d2.bridgeEast && lv.has(2) && lv.has(6)) {
   const t = table(LB.A, LB.B, LB.SAG); out.push({id: 'long', kind: 'long', a: {level: 2, pos: LB.A.slice()}, b: {level: 6, pos: LB.B.slice()}, sag: LB.SAG, length: t.length, table: t});
  }
  let ids = null; if (SP && SP.stations) { try { ids = new Map(SP.stations(s).map(x => [x.id, x])); } catch { ids = null; } }
  for (const v of (SP && SP.view ? SP.view(s) : [])) {
   if (!ids || !ids.has(v.a) || !ids.has(v.b) || !p3(v.from) || !p3(v.to) || !fin(v.sag) || v.sag < 0 || v.parent === v.level || !lv.has(v.parent) || !lv.has(v.level)) continue;
   const ya = deckY(s, v.parent), yb = deckY(s, v.level); if (ya == null || yb == null || Math.abs(v.from[1] - ya) > EPS || Math.abs(v.to[1] - yb) > EPS) continue;
   if (hz(v.from, v.to) < .5) continue; const t = table(v.from, v.to, v.sag); if (SP.MAX_LEN && t.length > SP.MAX_LEN * 1.3) continue;
   out.push({id: v.id, kind: 'span', a: {level: v.parent, pos: v.from.slice()}, b: {level: v.level, pos: v.to.slice()}, sag: v.sag, length: t.length, table: t});
  }
  return out;
 }
 // Dijkstra přes patra: žebříky (rodič↔dítě v base-layout) a lávky. Patro 8 (podlaha mezi stromy) je dosažitelné jen lávkou; její žebřík tu není (neintegrováno).
 function route(s, from, to) {
  if (!s?.d2 || !Number.isInteger(from) || !Number.isInteger(to)) return {ok: false, reason: 'Neplatná patra.'};
  const lv = builtLevels(s), F = FL && FL.active ? FL.active(s) : null; if (F) lv.add(F.level);
  if (!lv.has(from) || !lv.has(to)) return {ok: false, reason: 'Patro nestojí.'}; if (from === to) return {ok: true, steps: [], cost: 0};
  const edges = []; for (const d of BL.list) if (built(s, d) && lv.has(d.parent)) edges.push({a: d.parent, b: d.level, w: LADDER_COST, ladder: d});
  for (const br of bridges(s)) edges.push({a: br.a.level, b: br.b.level, w: br.length * BRIDGE_FACTOR, bridge: br});
  const dist = new Map([[from, 0]]), prev = new Map(), open = new Set([from]);
  while (open.size) { let u = null; for (const n of open) if (u == null || dist.get(n) < dist.get(u)) u = n; open.delete(u); if (u === to) break;
   for (const e of edges) { const v = e.a === u ? e.b : e.b === u ? e.a : null; if (v == null) continue; const nd = dist.get(u) + e.w; if (!dist.has(v) || nd < dist.get(v) - 1e-9) { dist.set(v, nd); prev.set(v, {u, e}); open.add(v); } } }
  if (!prev.has(to)) return {ok: false, reason: 'Žádná dokončená trasa (žebřík ani lávka).'};
  const steps = []; for (let n = to; n !== from;) { const {u, e} = prev.get(n);
   steps.unshift(e.bridge ? {type: 'bridge', id: e.bridge.id, from: e.a === u ? e.bridge.a : e.bridge.b, to: e.a === u ? e.bridge.b : e.bridge.a, length: e.bridge.length}
    : {type: 'ladder', level: e.ladder.level, down: e.ladder.level === u, from: u, to: n}); n = u; }
  return {ok: true, steps, cost: dist.get(to)};
 }
 // Průchod jedním přechodem. Stav je prostý JSON (ukládatelný u člena): {v,id,dir,d,len,a,b}.
 function start(s, step) {
  if (!step || step.type !== 'bridge') return null; const br = bridges(s).find(b => b.id === step.id); if (!br) return null;
  const fwd = step.from.level === br.a.level && hz(step.from.pos, br.a.pos) < .05; if (!fwd && !(step.from.level === br.b.level && hz(step.from.pos, br.b.pos) < .05)) return null;
  return {v: 1, id: br.id, dir: fwd ? 1 : -1, d: 0, len: br.length, a: {level: br.a.level, pos: br.a.pos.slice()}, b: {level: br.b.level, pos: br.b.pos.slice()}};
 }
 const validState = st => !!st && st.v === 1 && typeof st.id === 'string' && (st.dir === 1 || st.dir === -1) && fin(st.d) && st.d >= 0 && fin(st.len) && st.len > 0 && st.a && st.b && Number.isInteger(st.a.level) && Number.isInteger(st.b.level) && p3(st.a.pos) && p3(st.b.pos);
 function at(br, d) { const t = br.table, x = Math.max(0, Math.min(t.length, d)); let i = 1; while (i < STEPS && t.cum[i] < x) i++;
  const seg = t.cum[i] - t.cum[i - 1] || 1, u = (x - t.cum[i - 1]) / seg, p = t.pts[i - 1].map((v, k) => v + (t.pts[i][k] - v) * u), q = t.pts[i].map((v, k) => v - t.pts[i - 1][k]);
  return {pos: p, tangent: q}; }
 const nearestPort = (st, d) => d <= st.len / 2 ? (st.dir === 1 ? st.a : st.b) : (st.dir === 1 ? st.b : st.a);
 // Jeden krok: ok:true → {st,pos,heading,pitch,level,done}; lávka zmizela/změnila se → ok:false, aborted, fallback = nejbližší přístavní bod (jediný „skok“, jen z nutnosti).
 function step(s, st, dt, speed) {
  if (!validState(st)) return {ok: false, aborted: true, reason: 'Poškozený stav přechodu.', fallback: null};
  const br = bridges(s).find(b => b.id === st.id), same = br && Math.abs(br.length - st.len) < .05 && hz(br.a.pos, st.a.pos) < .05 && hz(br.b.pos, st.b.pos) < .05 && br.a.level === st.a.level && br.b.level === st.b.level;
  if (!same) { const p = nearestPort(st, st.d); return {ok: false, aborted: true, reason: 'Lávka už nestojí.', fallback: {level: p.level, pos: p.pos.slice()}}; }
  const sp = fin(speed) && speed > 0 ? speed : 0, d = Math.min(st.len, st.d + (fin(dt) && dt > 0 ? dt : 0) * sp), done = d >= st.len - 1e-9;
  const along = st.dir === 1 ? d : st.len - d, {pos, tangent} = at(br, along), tx = tangent[0] * st.dir, tz = tangent[2] * st.dir, ty = tangent[1] * st.dir;
  const end = st.dir === 1 ? st.b : st.a;
  return {ok: true, aborted: false, done, st: {...st, d}, pos: done ? end.pos.slice() : pos, heading: Math.atan2(tx, tz), pitch: Math.atan2(ty, Math.hypot(tx, tz) || 1), level: done ? end.level : null};
 }
 // Kdy smí člen přechod ZAHÁJIT (rozjetý přechod se vždy dokončí – nikdo nezůstane viset ve vzduchu).
 function canStart(ctx) {
  if (!ctx || typeof ctx !== 'object') return {ok: false, reason: 'Chybí kontext.'};
  if (ctx.dead) return {ok: false, reason: 'Hra skončila.'}; if (ctx.night) return {ok: false, reason: 'Noc – členové spí.'};
  if (ctx.sleeping) return {ok: false, reason: 'Člen spí.'}; if (ctx.dialog) return {ok: false, reason: 'Člen mluví s hráčem.'};
  if (ctx.climbing) return {ok: false, reason: 'Člen už šplhá po žebříku.'}; if (ctx.bridge) return {ok: false, reason: 'Člen už přechází.'};
  return {ok: true};
 }
 // Přijatý člen = záznam v s.d2.community.members (ne návštěvník ani odcházející).
 const eligible = (s, m) => !!m && typeof m.id === 'string' && Array.isArray(s?.d2?.community?.members) && s.d2.community.members.some(x => x === m || x.id === m.id);
 // Lávky obsazené členy (pro kontrolu odebrání lávky v integraci).
 function occupied(s) {
  const out=new Set();
  for(const m of [s?.d2?.marta,...(s?.d2?.community?.members||[])]){
   if(validState(m?.bridge))out.add(m.bridge.id);
   if(typeof m?.link?.bridge==='string')out.add(m.link.bridge);
  }
  return [...out];
 }
 // Po načtení: člen bez m.bridge se nemění (staré savy). Platný přechod se ponechá (d oříznuto), jinak se člen vrátí na nejbližší přístavní bod nebo se stav zahodí.
 function sanitize(s, m) {
  if (!m || m.bridge == null) return {keep: false, place: null, changed: false};
  if (!validState(m.bridge)) { m.bridge = null; return {keep: false, place: null, changed: true, reason: 'Poškozený stav.'}; }
  const r = step(s, m.bridge, 0, 0);
  if (r.ok) { m.bridge.d = Math.min(m.bridge.d, m.bridge.len); return {keep: true, place: null, changed: false}; }
  const place = r.fallback; m.bridge = null; return {keep: false, place, changed: true, reason: r.reason};
 }
 const api = {STEPS, LADDER_COST, BRIDGE_FACTOR, bridges, route, start, step, canStart, eligible, occupied, sanitize, validState};
 if (isNode) module.exports = api; else window.NpcBridgeRoutes = api;
})();
