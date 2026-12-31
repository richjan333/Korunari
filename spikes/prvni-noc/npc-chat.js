'use strict';
// Nenápadné dialogové bubliny mezi EXISTUJÍCÍMI postavami (Marta + členové komunity), když stojí poblíž sebe a hráč to vidí.
// Čistá pravidla bez DOM a bez ukládání: stav je jen v paměti (savy se nemění, po načtení hry začíná krátký odstup).
// Konverzace nic nezamyká: nehýbe postavami, neřídí jejich práci ani spánek. Jakmile se cokoli z podmínek poruší, hned skončí.
// Texty jsou v tabulce LINES.cs (jazyková vrstva; další jazyk = další klíč). Bez hlášek v minulém čase 1. osoby, aby seděly na muže i ženy.
(() => {
 const fin = Number.isFinite;
 const CFG = {startDelay: 20, globalCool: 55, pairCool: 240, lineTime: 4.4, gap: .7, near: 3.4, keep: 5.2, watch: 9.5, maxLines: 3};
 // Jazyková tabulka: {a} = jméno mluvčího, {b} = jméno druhého. Každé téma = střídání replik (0 = zahajující, 1 = druhý).
 const LINES = {cs: [
  {id: 'sky', when: c => c.day && !c.rainSoon, t: [[0, 'Dneska je nebe docela čisté, {b}.'], [1, 'Ano. Pod korunami je to ale stejně pořád trochu šero.'], [0, 'Aspoň se dá pracovat bez světla.']]},
  {id: 'rain', when: c => c.rainSoon, t: [[0, 'Cítíš to? Večer bude pršet.'], [1, 'Cítím. Doufám, že plachta drží.'], [0, 'Radši dnes nic nenechávat venku.']]},
  {id: 'food', when: c => c.day, t: [[0, 'Máš už dnes něco v žaludku, {b}?'], [1, 'Zatím nic moc. Brambory by byly lepší.'], [0, 'Jak se záhonek zaplní, bude líp.']]},
  {id: 'ladder', when: c => c.day, t: [[0, 'Ten žebřík pořád trochu vrže.'], [1, 'Vrže, ale drží. To je hlavní.'], [0, 'Hlavně ať ho nikdo nepřetíží.']]},
  {id: 'night', when: c => c.day, t: [[0, 'Až se setmí, nechoď sám dolů.'], [1, 'Neboj. V noci zůstávám nahoře.']]},
  {id: 'wood', when: c => c.day, t: [[0, 'Klád není nikdy dost.'], [1, 'Aspoň se nikdo nenudí.'], [0, 'To je pravda. Ruce jsou vždycky k užitku.']]},
  {id: 'tree', when: c => c.day, t: [[0, 'Poslouchej ten les. Skoro jako by dýchal.'], [1, 'Radši poslouchám, jestli se něco neblíží.'], [0, 'I to je rozumné.']]},
  {id: 'beds', when: c => c.members > 0, t: [[0, 'Postele nahoře jsou vlastně pohodlné.'], [1, 'Po tolika nocích venku je to luxus.'], [0, 'Přesně tak. Střecha nad hlavou je k nezaplacení.']]},
  {id: 'work', when: c => c.martaWorking, t: [[0, 'Jak jde práce, {b}?'], [1, 'Pomalu, ale poctivě. Nikam nespěchám.'], [0, 'Hlavně ať to vydrží.']]},
  {id: 'rest', when: c => c.day, t: [[0, 'Chvíli si sednu, jestli to nikomu nevadí.'], [1, 'Jen se posaď. Práce neuteče.']]},
  {id: 'fire1', fire: true, when: c => c.fire, t: [[0, 'Tohle je nejlepší chvíle dne, {b}.'], [1, 'Oheň, ticho a nikdo nikam nespěchá.'], [0, 'Kéž by to tak zůstalo.']]},
  {id: 'fire2', fire: true, when: c => c.fire, t: [[0, 'Pamatuješ, jak to tu vypadalo první den?'], [1, 'Jeden žebřík a hromada strachu.'], [0, 'A podívej se teď.']]},
  {id: 'fire3', fire: true, when: c => c.fire, t: [[0, 'Slyšíš, jak praská? Suché dřevo.'], [1, 'Jirkova práce. Nosí jen to nejlepší.'], [0, 'Tak to mu zítra poděkuju.']]},
  {id: 'fire4', fire: true, when: c => c.fire && c.rainSoon, t: [[0, 'Až začne pršet, zalezu pod plachtu.'], [1, 'Ještě chvíli. Oheň nám to dluží.']]},
  {id: 'fire5', fire: true, when: c => c.fire, t: [[0, 'Co bys dal za horkou polévku, {b}?'], [1, 'Všechno. Skoro všechno.'], [0, 'Věra by možná něco vymyslela.']]},
  {id: 'fire6', fire: true, when: c => c.fire, t: [[0, 'Někdy si říkám, kolik nás tu jednou bude.'], [1, 'Hlavně ať jsou to dobří lidé.'], [0, 'To máš pravdu.']]},
  {id: 'evening', when: c => c.late, t: [[0, 'Za chvíli bude večer.'], [1, 'Pojďme ještě zkontrolovat oheň.'], [0, 'Dobrý nápad, {b}.']]}
 ]};
 // Oslovení v 5. pádě (čeština): {b} v replice = oslovení druhé postavy; jména jsou jen existující postavy hry.
 const VOC = {cs: {marta: 'Marto', jirka: 'Jirko', vera: 'Věro', hruby: 'doktore', bohous: 'Bohouši', ruzena: 'Růženo', ota: 'Oto', lenka: 'Lenko', tomas: 'Tomáši', kaja: 'Kájo'}};
 const lang = 'cs';
 const fresh = () => ({t: 0, cool: CFG.startDelay, pair: {}, hist: {}, seq: 0, cur: null, ended: null});
 const pairKey = (a, b) => [a.id, b.id].sort().join('+');
 const fmt = (txt, a, b) => String(txt).replace(/\{a\}/g, VOC[lang][a.id] || a.name).replace(/\{b\}/g, VOC[lang][b.id] || b.name);
 const dist = (a, b) => Math.hypot(a.x - b.x, (a.y || 0) - (b.y || 0), a.z - b.z);
 // Aktér musí být skutečně přítomný: konečné souřadnice, vzhůru, nevykonává práci/lezení/spánek.
 const awake = a => !!a && fin(a.x) && fin(a.z) && fin(a.y ?? 0) && a.pose !== 'sleep' && !a.sleeping && !a.busy && !a.climbing && !a.link;
 const mayStart = a => awake(a) && !a.moving && (a.pose === 'idle' || a.pose === undefined);
 function blockers(ctx) { // globální důvody, proč se nemluví (a bubliny se skrývají): noc, smrt, dialogy, editory, menu
  if (!ctx || ctx.night || ctx.dead || ctx.dialog || ctx.editor || ctx.paused) return true; return false; }
 const near = (a, b, r) => a.level === b.level && dist(a, b) <= r;
 const playerSees = (ctx, a, b) => ctx.player && [a, b].every(x => (x.level === ctx.player.level && Math.hypot(x.x - ctx.player.x, x.z - ctx.player.z) <= CFG.watch) || dist(x, ctx.player) <= 9);
 function pickTopic(st, a, b, ctx) {
  const key = pairKey(a, b), h = st.hist[key] || (st.hist[key] = []); let all = LINES[lang].filter(x => { try { return x.when(ctx); } catch (e) { return false; } });
  if (ctx.fire && all.some(x => x.fire)) all = all.filter(x => x.fire); // u ohně se mluví o večeru
  if (!all.length) return null;
  let pool = all.filter(x => !h.includes(x.id)); if (!pool.length) { h.length = 0; pool = all.filter(x => x.id !== st.lastTopic); if (!pool.length) pool = all; }
  const topic = pool[(st.seq++ + (ctx.day | 0)) % pool.length]; h.push(topic.id); if (h.length > 6) h.shift(); st.lastTopic = topic.id; return topic; }
 // Jeden tick. Vrací seznam aktuálně zobrazených bublin [{id,name,text,speaker,pos}] (nejvýš jedna).
 function step(st, actors, ctx, dt) {
  if (!st || !(dt >= 0) || !fin(dt)) return [];
  const list = (actors || []).filter(awake);
  if (st.cur) { // běžící konverzace: kontrola, že všechno platí; jinak okamžitý konec
   const c = st.cur, A = actors.find(x => x.id === c.ids[0]), B = actors.find(x => x.id === c.ids[1]);
   if (blockers(ctx) || !awake(A) || !awake(B) || !near(A, B, CFG.keep) || !playerSees(ctx, A, B)) { end(st, c, false); return []; }
   c.t += dt; st.t += dt; // hodiny běží jen při zobrazení
   const slot = CFG.lineTime + CFG.gap, i = Math.floor(c.t / slot);
   if (i >= c.lines.length) { end(st, c, true); return []; }
   if (c.t - i * slot > CFG.lineTime) return [];
   const ln = c.lines[i], sp = ln.who === 0 ? A : B, other = ln.who === 0 ? B : A;
   return [{id: sp.id, name: sp.name, text: fmt(ln.text, sp, other), speaker: sp.id, pos: [sp.x, (sp.y || 0), sp.z], index: i, of: c.lines.length}];
  }
  const pace = ctx && ctx.fire ? 4 : 1; // u ohně si povídají častěji
  st.t += dt; st.cool = Math.max(0, st.cool - dt * pace);
  for (const k of Object.keys(st.pair)) { st.pair[k] -= dt * pace; if (st.pair[k] <= 0) delete st.pair[k]; }
  if (st.cool > 0 || blockers(ctx)) return [];
  let best = null;
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j];
   if (!mayStart(a) || !mayStart(b) || !near(a, b, CFG.near) || !playerSees(ctx, a, b) || st.pair[pairKey(a, b)] > 0) continue;
   const d = dist(a, b); if (!best || d < best.d - 1e-9 || (Math.abs(d - best.d) < 1e-9 && pairKey(a, b) < pairKey(best.a, best.b))) best = {a, b, d}; }
  if (!best) return [];
  const topic = pickTopic(st, best.a, best.b, ctx); if (!topic) return [];
  const first = (st.seq & 1) ? best.b : best.a, second = first === best.a ? best.b : best.a;
  st.cur = {ids: [first.id, second.id], topic: topic.id, t: 0, lines: topic.t.slice(0, CFG.maxLines).map(([who, text]) => ({who, text}))};
  return [];
 }
 function end(st, c, done) { st.cur = null; st.ended = {topic: c.topic, ids: c.ids, done}; st.cool = CFG.globalCool; st.pair[pairKey({id: c.ids[0]}, {id: c.ids[1]})] = done ? CFG.pairCool : CFG.pairCool / 3; }
 const api = {CFG, LINES, VOC, fresh, step, pairKey, awake};
 if (typeof module !== 'undefined') module.exports = api; else window.NpcChat = api;
})();
