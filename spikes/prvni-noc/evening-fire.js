'use strict';
// Večer u ohně: na konci dne (od START dne do setmění) se osada sejde u ohniště – kdo nemá rozdělanou práci, dojde na volné místo
// kolem ohně, sedne si na zem čelem k ohni a povídá si (NpcChat témata „fire“). Kdo u ohně posedí aspoň SIT_FOR s, má ten den lepší náladu
// (+MOOD, jednou za den). Oheň, který nehoří, přiloží první, kdo dojde (1 kláda ze zásob, jednou za večer). Při setmění všichni jdou spát jako dřív.
// Čistá pravidla bez scény: pohyb a ověření volného místa dělá hostitel (ctx.free, ctx.go). Stav v s.d2.community.fire (ukládá se se hrou).
(() => {
 const START = .86, SIT_FOR = 6, MOOD = 6, R0 = .95, R1 = 1.35, SLOTS = 10;
 const fin = Number.isFinite;
 function state(s) { const c = s.d2.community || (s.d2.community = {}); const f = c.fire && typeof c.fire === 'object' ? c.fire : (c.fire = {});
  if (f.day !== s.day) { f.day = s.day; f.lit = false; f.sat = {}; f.announced = false; } if (!f.sat || typeof f.sat !== 'object') f.sat = {}; return f; }
 // Je teď večer u ohně? ctx: {frac: podíl uplynulého dne 0..1, night, fire: {x,y,z,level} | null}
 const active = (s, ctx) => !!ctx && !ctx.night && !ctx.dead && !!ctx.fire && fin(ctx.frac) && ctx.frac >= START && ctx.frac < 1 && (s.day | 0) >= 3;
 // Místa kolem ohně: dva prstence, volná (ctx.free), přidělená stabilně podle pořadí účastníků.
 function seats(ctx) { const f = ctx.fire, out = [];
  for (const R of [R0, R1]) for (let k = 0; k < SLOTS; k++) { const a = (k + (R === R1 ? .5 : 0)) / SLOTS * Math.PI * 2, x = f.x + Math.cos(a) * R, z = f.z + Math.sin(a) * R;
   if (!ctx.free || ctx.free(x, z)) out.push({x, y: f.y, z, level: f.level, heading: Math.atan2(f.x - x, f.z - z)}); }
  return out; }
 function seatFor(ctx, ids, id) { const list = seats(ctx), i = ids.indexOf(id); if (i < 0 || !list.length) return null;
  // rozprostřít účastníky po kruhu, ne všechny vedle sebe
  const step = Math.max(1, Math.floor(list.length / Math.max(1, ids.length))); return list[(i * step) % list.length] || list[i % list.length]; }
 // Jeden krok účastníka. m: postava {id,x,z,level}; ids: pořadí účastníků (stabilní); ctx.go(m, [x,y,z], dt) → true = je na místě.
 // Vrací {sitting, joined, lit} nebo null, když se večera neúčastní.
 function step(s, m, ids, ctx, dt) { if (!active(s, ctx)) return null; const st = state(s), seat = seatFor(ctx, ids, m.id); if (!seat) return null;
  if (!ctx.go(m, [seat.x, seat.y, seat.z], dt)) { m.fireSit = false; return {sitting: false}; }
  m.x = seat.x; m.z = seat.z; m.heading = seat.heading; m.moving = false; m.fireSit = true; let lit = false;
  if (!st.lit && ctx.fuel != null && ctx.fuel() <= 0 && ctx.addLog && ctx.addLog()) { st.lit = true; lit = true; } else if (!st.lit && ctx.fuel && ctx.fuel() > 0) st.lit = true;
  const t = (st.sat[m.id] || 0); let joined = false;
  if (t < SIT_FOR) { st.sat[m.id] = t + dt; if (st.sat[m.id] >= SIT_FOR) { joined = true; if (ctx.mood) ctx.mood(m.id, MOOD); } }
  return {sitting: true, joined, lit}; }
 const attended = (s, id) => { const f = s.d2?.community?.fire; return !!f && f.day === s.day && (f.sat?.[id] || 0) >= SIT_FOR; };
 const api = {START, SIT_FOR, MOOD, state, active, seats, seatFor, step, attended};
 if (typeof module !== 'undefined') module.exports = api; else window.EveningFire = api;
})();
